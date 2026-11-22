import {existsSync} from 'node:fs'
import {readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, extname, join} from 'node:path'

import {type Download, type VideoInfo, YtDlp} from 'ytdlp-nodejs'

import {srtToSingleCueVtt} from '../vtt/srt-to-vtt.js'
import {findMissingSubtitleLangs, SubtitleRetryDownloader} from './ensure-subtitles.js'
import {extractAudioToMp3} from './extract-audio.js'
import type {SubtitlePlan} from './select-subtitle.js'

// 从下载结果中定位成品视频文件路径(分流/合并完成后 yt-dlp 回报的最终文件)
function resolveVideoPath(result: any): string | undefined {
  return result.info?.[0]?.filepath || result.filePaths?.[0]
}

// 组装单行进度文案: 下载进度 | 大小 | 速度 | 预计剩余
function buildProgressLine(progress: {eta_str?: string; percentage_str?: string; speed_str?: string; total_bytes_str?: string}): string {
  const parts = [`下载进度: ${progress.percentage_str}`]

  if (progress.total_bytes_str) {
    parts.push(`大小: ${progress.total_bytes_str}`)
  }

  if (progress.speed_str) {
    parts.push(`速度: ${progress.speed_str}`)
  }

  if (progress.eta_str) {
    parts.push(`预计剩余: ${progress.eta_str}`)
  }

  return parts.join(' | ')
}

// 在简介文件首行插入"频道名|视频URL"(便于后期按分隔符解析溯源, 重复下载时首行始终只保留一行, 不累积)
async function prependUrlToDescription(videoPath: string, videoUrl: string, channelName: string | undefined, logger?: {log: (message: string) => void}): Promise<void> {
  const videoName = basename(videoPath, extname(videoPath))
  const descriptionPath = join(dirname(videoPath), `${videoName}.description`)

  try {
    const originalContent = await readFile(descriptionPath, 'utf8')
    // 首行已包含相同链接时先移除, 避免重复下载累积多行 URL
    const contentLines = originalContent.split('\n')
    if (contentLines[0]?.includes(videoUrl)) {
      contentLines.shift()
    }
    // 频道名缺失时首行退化为纯 URL
    const sourceLine = channelName ? `${channelName}|${videoUrl}` : videoUrl
    await writeFile(descriptionPath, `${sourceLine}\n${contentLines.join('\n')}`, 'utf8')
    logger?.log('✓ 简介文件首行已写入视频链接')
  } catch {
    logger?.log('⚠ 未找到简介文件, 跳过写入视频链接')
  }
}

// 把字幕计划中已下载的 srt(如 B 站 ai-zh)转换为单 cue vtt, 与 srt 同目录同名(仅扩展名不同), 保留原 srt
async function convertSrtSubtitlesToVtt(videoPath: string, subtitlePlan: SubtitlePlan, logger?: {log: (message: string) => void}): Promise<void> {
  const videoName = basename(videoPath, extname(videoPath))
  const allLangs = [...subtitlePlan.manualLangs, ...subtitlePlan.autoLangs]

  // 各语言字幕互相独立, 并行转换
  await Promise.all(allLangs.map(async (lang) => {
    const srtPath = join(dirname(videoPath), `${videoName}.${lang}.srt`)
    // 视频没有该语言字幕或已是 vtt 时不存在 srt 文件, 直接跳过
    if (!existsSync(srtPath)) return

    const vttPath = join(dirname(videoPath), `${videoName}.${lang}.vtt`)
    const srtContent = await readFile(srtPath, 'utf8')
    await writeFile(vttPath, srtToSingleCueVtt(srtContent), 'utf8')
    logger?.log(`✓ 字幕已转换为单 cue vtt: ${vttPath}`)
  }))
}

// 抽取音频: 对合并后的成品视频单独抽取一份同名 mp3, 避免 bestvideo/bestaudio 分流中间文件被保留
async function extractAudioFromResult(result: any, logger?: {log: (message: string) => void}): Promise<void> {
  const videoPath = resolveVideoPath(result)
  if (!videoPath) {
    logger?.log('\n⚠ 未能定位下载的视频文件, 跳过音频抽取')
    return
  }

  logger?.log('\n🎵 正在抽取音频...')
  const mp3Path = await extractAudioToMp3(videoPath, logger)
  logger?.log(`✓ 音频已保存: ${mp3Path}`)
}

// 按字幕计划配置 builder: 人工字幕走 --write-subs, 自动字幕走 --write-auto-subs, 两者共用 --sub-langs
// 字幕与视频同目录同名落盘(如 "标题.en-orig.vtt"、"标题.ai-zh.srt"), 格式优先 vtt, 没有 vtt 时取站点最优格式
function applySubtitlePlan(builder: Download, subtitlePlan: SubtitlePlan): void {
  const allLangs = [...subtitlePlan.manualLangs, ...subtitlePlan.autoLangs]
  if (allLangs.length === 0) return

  if (subtitlePlan.manualLangs.length > 0) builder.writeSubs()
  if (subtitlePlan.autoLangs.length > 0) builder.writeAutoSubs()
  builder.subLangs(allLangs).addOption('subFormat', 'vtt/best')
  // 字幕下载失败(如机翻 zh-Hans 遇 HTTP 429)默认会中止整个下载; --ignore-errors 将其降级为 WARNING 继续下载视频
  // 视频本身下载失败时 yt-dlp 仍以非零退出码结束, 不会被吞掉
  builder.addOption('ignoreErrors', true)
}

interface EnsureAutoSubtitlesContext {
  infoJsonPath: string
  logger?: {log: (message: string) => void}
  subtitlePlan: SubtitlePlan
  url: string
  useCookies: boolean
  videoPath: string
}

// 确保自动字幕全部落盘: 缺失的语言(多为 429)单独补下载, 重试用尽仍缺失则抛错
// 只校验 autoLangs: 它们来自元信息中确实存在的 YouTube 自动字幕; B 站 ai-zh 无法预知是否存在, 不校验
async function ensureAutoSubtitles(context: EnsureAutoSubtitlesContext): Promise<void> {
  const {infoJsonPath, logger, subtitlePlan, url, useCookies, videoPath} = context
  const videoName = basename(videoPath, extname(videoPath))
  // 输出模板直接用成品视频的路径, 保证补下的字幕与视频同名; % 在 yt-dlp 模板中需转义为 %%
  const outputTemplate = `${join(dirname(videoPath), videoName).replaceAll('%', '%%')}.%(ext)s`

  const retryDownloader = new SubtitleRetryDownloader({
    async downloadSubtitles(langs) {
      // 等同命令: yt-dlp --load-info-json <元信息文件> --skip-download --write-auto-subs --sub-langs <缺失语言> --sub-format vtt/best --ignore-errors -o "<视频目录>/<视频名>.%(ext)s" -- <url>
      const builder = new YtDlp()
        .download(url)
        .addOption('loadInfoJson', infoJsonPath)
        .setOutputTemplate(outputTemplate)
        .skipDownload()
        .writeAutoSubs()
        .subLangs(langs)
        .addOption('subFormat', 'vtt/best')
        .addOption('ignoreErrors', true)
        .on('stderr', (data: string) => {
          const message = data.trim()
          if (message.startsWith('WARNING: Unable to download video subtitles')) logger?.log(message)
        })
      if (useCookies) builder.cookiesFromBrowser('firefox')
      await builder.run()
    },
    listMissingLangs: (langs) => findMissingSubtitleLangs(videoPath, langs),
    logger,
  })

  await retryDownloader.ensure(subtitlePlan.autoLangs)
}

// 下载开始前输出本次下载计划: 格式、保存位置及附带产物
function logDownloadPlan(options: DownloadVideoOptions, logger?: {log: (message: string) => void}): void {
  if (!logger) return
  const {extractAudio, formatId, outputDir, subtitlePlan, writeDescription, writeThumbnail} = options
  const subtitleLangs = [...subtitlePlan.manualLangs, ...subtitlePlan.autoLangs]

  logger.log(`\n开始下载 (格式ID: ${formatId})...`)
  logger.log(`保存位置: ${outputDir}\n`)
  if (extractAudio) logger.log('🎵 将额外抽取一份音频文件\n')
  if (subtitleLangs.length > 0) logger.log(`📝 将附带下载字幕 (语言: ${subtitleLangs.join(', ')})\n`)
  if (writeDescription) logger.log('📄 将附带下载视频简介\n')
  if (writeThumbnail) logger.log('🖼️ 将附带下载视频封面\n')
}

export interface DownloadVideoOptions {
  // 随视频一起下载的字幕计划, 不需要字幕时两个列表都传空数组
  subtitlePlan: SubtitlePlan
  // 在下载视频的同时额外抽取一份音频文件(用于语音识别等), 需要 ffmpeg
  extractAudio?: boolean
  formatId: string
  outputDir: string
  useCookies: boolean
  // 下载前已获取(并校验过频道名)的元信息, 下载时直接复用, 不再重新提取
  videoInfo: VideoInfo
  // 随视频一起下载简介(.description 文件, 与视频同名), 不需要时省略
  writeDescription?: boolean
  // 随视频一起下载封面图(转为 jpg, 与视频同名), 不需要时省略
  writeThumbnail?: boolean
}

export async function downloadVideo(
  url: string,
  options: DownloadVideoOptions,
  logger?: {log: (message: string) => void}
): Promise<string | undefined> {
  const {extractAudio, formatId, outputDir, subtitlePlan, useCookies, videoInfo, writeDescription, writeThumbnail} = options

  logDownloadPlan(options, logger)

  const ytdlp = new YtDlp()
  
  let lastProgressLength = 0

  // 元信息落盘供 --load-info-json 复用: 下载时不再重新提取, 避免再次被 YouTube 限流而丢失频道名
  const infoJsonPath = join(tmpdir(), `vptool-info-${videoInfo.id}-${Date.now()}.json`)
  await writeFile(infoJsonPath, JSON.stringify(videoInfo), 'utf8')
  
  try {
    // 使用 download builder API
    // 等同命令: yt-dlp --load-info-json <元信息文件> -f <formatId> -o "<outputDir>/<域名>/<频道名>/<标题前15字符>/<标题前120字符>.<扩展名>" --replace-in-metadata title,channel,uploader "<零宽字符正则>" "" --progress --newline [--cookies-from-browser firefox] -- <url>
    // 指定 --load-info-json 后 yt-dlp 忽略 URL(builder 强制要求 URL, 故仍传入)
    // 注意: ytdlp-nodejs 的 .output() 是目录语义(内部自动追加 /%(title)s.%(ext)s), 自定义文件名模板必须用 .setOutputTemplate()
    // 频道名优先取 channel, 缺失时回退 uploader(如 B 站), 避免出现 NA 文件夹
    // 每个视频放在标题缩写文件夹内, 字幕/mp3/简介跟随视频文件名落在其中
    // 文件夹名的标题截断为 15 字符以压缩路径长度(Windows MAX_PATH 为 259 字符), 文件名的标题宽松截断为 120 字符, 频道名不截断
    // 零宽字符(U+200B-U+200F, U+2060, U+FEFF)在生成文件名前从元数据中剔除(替换先于截断); FIELDS 必须用逗号分隔, 用 | 不生效
    const builder = ytdlp
      .download(url)
      .addOption('loadInfoJson', infoJsonPath)
      .addOption('format', formatId)
      .setOutputTemplate(`${outputDir}/%(webpage_url_domain)s/%(channel,uploader)s/%(title).15s/%(title).120s.%(ext)s`)
      .addArgs('--replace-in-metadata', 'title,channel,uploader', String.raw`[\u200b-\u200f\u2060\ufeff]`, '')
      .addArgs('--progress', '--newline')
      .on('progress', (progress: any) => {
        // progress 对象包含: percentage_str, total_bytes_str, speed_str, eta_str 等属性
        if (progress.percentage_str) {
          const progressLine = buildProgressLine(progress)

          if (lastProgressLength > 0) {
            process.stdout.write('\r' + ' '.repeat(lastProgressLength) + '\r')
          }
          process.stdout.write(progressLine)
          lastProgressLength = progressLine.length
        }
      })
      .on('stdout', (data: string) => {
        const output = data.trim()
        if (output.includes('[download]') && !output.includes('%')) {
          if (lastProgressLength > 0) {
            process.stdout.write('\n')
            lastProgressLength = 0
          }
          logger?.log(output)
        }
      })
      .on('stderr', (data: string) => {
        const error = data.trim()
        // 使用 --load-info-json 时 URL 被忽略是预期行为, 不输出该警告
        if (error.includes('URLs are ignored due to --load-info-json')) return
        if (error.length > 0) {
          if (lastProgressLength > 0) {
            process.stdout.write('\n')
            lastProgressLength = 0
          }
          logger?.log(error)
        }
      })
    
    applySubtitlePlan(builder, subtitlePlan)

    // 视频简介与视频同目录同名落盘(如 "标题.description")
    if (writeDescription) {
      builder.addOption('writeDescription', true)
    }

    // 封面与视频同目录同名落盘, YouTube 原始为 webp, 借助 ffmpeg 统一转为 jpg 提高兼容性
    if (writeThumbnail) {
      builder.writeThumbnail().addOption('convertThumbnails', 'jpg')
    }

    if (useCookies) {
      builder.cookiesFromBrowser('firefox')
    }

    // 下载并合并视频, 合并完成后 yt-dlp 会自动清理 bestvideo/bestaudio 的分流中间文件
    const result = await builder.run()

    if (lastProgressLength > 0) {
      process.stdout.write('\n')
    }

    // 定位成品视频文件路径(分流/合并完成后 yt-dlp 回报的最终文件)
    const videoPath = resolveVideoPath(result)

    if (extractAudio) {
      await extractAudioFromResult(result, logger)
    }

    // 下载到 srt 字幕(如 B 站 ai-zh)时顺手转换为单 cue vtt
    if (videoPath) {
      await convertSrtSubtitlesToVtt(videoPath, subtitlePlan, logger)
    }

    // 简介文件首行插入"频道名|视频链接", 便于溯源
    if (writeDescription && videoPath) {
      // 频道名优先取 channel, 缺失时回退 uploader(如 B 站), 与输出模板的回退逻辑一致
      const channelName: string | undefined = result.info?.[0]?.channel || result.info?.[0]?.uploader
      await prependUrlToDescription(videoPath, url, channelName, logger)
    }

    // 放在其他后处理之后: 补字幕失败会抛错, 不影响音频/简介等产物
    if (videoPath) {
      await ensureAutoSubtitles({infoJsonPath, logger, subtitlePlan, url, useCookies, videoPath})
    }

    // 返回视频所在目录(即 <标题前15字符> 文件夹, 字幕/mp3/简介等附带产物都在其中)
    return videoPath ? dirname(videoPath) : undefined
  } catch (error) {
    if (lastProgressLength > 0) {
      process.stdout.write('\n')
    }
    throw error
  } finally {
    await rm(infoJsonPath, {force: true})
  }
}

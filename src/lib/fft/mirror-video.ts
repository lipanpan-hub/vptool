import {spawn} from 'node:child_process'
import {helpers} from 'ytdlp-nodejs'

import {
  detectNvencAvailability,
  parseFfmpegProgress,
  ProgressLine,
  renderProgressLine,
  resolveEncodingStrategy,
} from './burn-subtitle.js'
import {readAudioCodec, readDuration} from './probe.js'

// #region 常量与类型
// webm 源改存 mkv: WebM 只接受 VP8/VP9/AV1, 走 NVENC 硬件编码需要换容器
const MIRRORED_EXTENSION_OVERRIDES: Readonly<Record<string, string>> = {'.webm': '.mkv'}

export interface MirrorVideoOptions {
  crf?: number
  outputPath?: string
  // 进度行写入的流, 默认 stdout; 传 null 显式禁用进度(--json 模式不需要进度)
  progressStream?: NodeJS.WriteStream | null
}
// #endregion

// #region 输出路径(纯函数)
// 输出到源文件旁: input.mp4 -> input.mirrored.mp4, input.webm -> input.mirrored.mkv, 不覆盖源视频
export function buildMirroredPath(videoPath: string): string {
  return videoPath.replace(/(\.[^.]+)$/, (extension) => `.mirrored${MIRRORED_EXTENSION_OVERRIDES[extension.toLowerCase()] ?? extension}`)
}
// #endregion

// #region 左右镜像
// hflip 改变每个像素的水平位置, 视频流必须重编码; 编码策略与字幕烧写共用(NVENC 优先, 音频尽量复制)
export async function mirrorVideo(
  videoPath: string,
  options: MirrorVideoOptions = {},
  logger?: {log: (message: string) => void},
): Promise<string> {
  const ffmpegPath = helpers.findFFmpegBinary()
  if (!ffmpegPath) {
    throw new Error('未找到 ffmpeg, 无法生成镜像视频')
  }

  const outputPath = options.outputPath ?? buildMirroredPath(videoPath)
  const isNvencUsable = await detectNvencAvailability(ffmpegPath)
  const strategy = resolveEncodingStrategy(outputPath, isNvencUsable)
  const crf = options.crf ?? strategy.defaultCrf
  const sourceAudioCodec = await readAudioCodec(videoPath)
  const totalSeconds = await readTotalSecondsSafely(videoPath)
  // null 表示禁用进度行, 未传时默认 stdout
  const progressLine = new ProgressLine(options.progressStream === null ? null : (options.progressStream ?? process.stdout))

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, [
      // -v error 屏蔽编码过程中的进度输出, 只保留真正的错误
      '-v', 'error',
      '-y',
      '-i', videoPath,
      // 只保留首条视频与首条音轨; ? 表示源无音轨时跳过
      '-map', '0:v:0',
      '-map', '0:a:0?',
      // hflip 左右镜像, 因此视频必须重编码
      '-vf', 'hflip',
      ...strategy.buildVideoArgs(crf),
      ...strategy.buildAudioArgs(sourceAudioCodec),
      // 把结构化进度写到 stdout, 由进度行就地刷新; -nostats 关闭 stderr 的统计输出
      '-progress', 'pipe:1',
      '-nostats',
      outputPath,
    ])

    let stderr = ''
    proc.stderr.on('data', (chunk) => {
      stderr += chunk
    })

    // #region 进度刷新
    proc.stdout.on('data', (chunk: Buffer) => {
      const sample = parseFfmpegProgress(chunk.toString())
      if (!sample) return

      progressLine.update(renderProgressLine(sample, totalSeconds, '镜像进度'))
    })
    // #endregion

    proc.on('error', reject)
    proc.on('close', (code) => {
      progressLine.clear()
      if (code === 0) {
        logger?.log(`已生成: ${outputPath}`)
        resolve(outputPath)
      } else {
        reject(new Error(`ffmpeg 镜像视频失败 (退出码 ${code}): ${stderr.trim()}`))
      }
    })
  })
}

// 读取视频总时长, 失败时返回 0 让进度退化为只显示已处理时间
async function readTotalSecondsSafely(videoPath: string): Promise<number> {
  try {
    return await readDuration(videoPath)
  } catch {
    return 0
  }
}
// #endregion

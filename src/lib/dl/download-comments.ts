import {mkdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname, join} from 'node:path'

import {type VideoInfo, YtDlp} from 'ytdlp-nodejs'

import {buildOutputTemplate, ZERO_WIDTH_REPLACE_ARGS} from './output-template.js'

// #region 类型定义
export type CommentSortOrder = 'top' | 'new'

export interface DownloadCommentsOptions {
  // 最多抓取的评论条数, 0 表示不限制
  maxComments: number
  sort: CommentSortOrder
  useCookies: boolean
}

export interface CommentsDownloadResult {
  commentCount: number
  commentsPath?: string
  title: string
  videoId: string
}

interface CommentsFetchResult {
  comments: unknown[]
  // yt-dlp 按与视频相同的目录模板算出的 comments.json 路径
  commentsPath: string
  videoInfo: VideoInfo
}
// #endregion

// #region 评论抓取与落盘
// yt-dlp 的 --write-comments 只对特定提取器有效(YouTube), 其他站点通常拿不到评论
export class VideoCommentsDownloader {
  async fetch(url: string, outputDir: string, options: DownloadCommentsOptions): Promise<CommentsFetchResult> {
    const ytDlp = new YtDlp()
    // 路径由 yt-dlp 的 --print-to-file filename 算出, 与视频下载使用同一模板, 空格/非法字符的处理自然一致
    const filenameTempPath = join(tmpdir(), `vptool-comments-path-${Date.now()}.txt`)
    // 等同命令: yt-dlp --dump-single-json --skip-download --write-comments \
    //   --extractor-args "youtube:max_comments=<n>;comment_sort=<top|new>" \
    //   -o "<outputDir>/<域名>/<频道名>/<标题前35字符>/<标题前120字符>.comments.json" --print-to-file filename <临时文件> \
    //   --replace-in-metadata title,channel,uploader "<零宽字符正则>" "" [--sleep-requests 1(仅 YouTube)] \
    //   [--cookies-from-browser firefox] -- <url>
    try {
      const result = await ytDlp.execAsync(url, {
        dumpSingleJson: true,
        skipDownload: true,
        writeComments: true,
        extractorArgs: {youtube: buildYoutubeExtractorArgs(options)},
        rawArgs: [
          '-o', buildOutputTemplate(outputDir, 'comments.json'),
          '--print-to-file', 'filename', filenameTempPath,
          ...ZERO_WIDTH_REPLACE_ARGS,
          ...buildThrottleArgs(url),
        ],
        ...(options.useCookies ? {cookiesFromBrowser: 'firefox'} : {}),
      })

      let videoInfo: VideoInfo & {comments?: unknown[]}
      try {
        videoInfo = JSON.parse(result.output) as VideoInfo & {comments?: unknown[]}
      } catch {
        throw new Error('无法解析 yt-dlp 返回的评论数据')
      }

      const commentsPath = (await readFile(filenameTempPath, 'utf8')).trim()
      return {comments: videoInfo.comments ?? [], commentsPath, videoInfo}
    } finally {
      await rm(filenameTempPath, {force: true})
    }
  }

  async download(
    url: string,
    outputDir: string,
    options: DownloadCommentsOptions,
    logger?: {log: (message: string) => void},
  ): Promise<CommentsDownloadResult> {
    const maxCommentsText = options.maxComments > 0 ? String(options.maxComments) : '全部'
    const sortText = options.sort === 'top' ? '热门' : '最新'
    logger?.log(`正在抓取评论 (最多 ${maxCommentsText} 条, 排序: ${sortText})...`)

    const {comments, commentsPath, videoInfo} = await this.fetch(url, outputDir, options)
    logger?.log(`✓ 视频标题: ${videoInfo.title}`)

    if (comments.length === 0) {
      logger?.log('⚠ 未获取到评论 (可能关闭了评论区, 或该站点不支持评论抓取)')
      return {commentCount: 0, title: videoInfo.title, videoId: videoInfo.id}
    }

    await mkdir(dirname(commentsPath), {recursive: true})
    const savedComments = limitComments(comments, videoInfo, options.maxComments, logger)
    await writeFile(commentsPath, JSON.stringify(savedComments, null, 2), 'utf8')
    logger?.log(`✓ 已保存: ${commentsPath}`)

    return {commentCount: savedComments.length, commentsPath, title: videoInfo.title, videoId: videoInfo.id}
  }
}

// B 站评论由 yt-dlp 固定排序全量抓取, 抓取阶段不受数量限制, 只能在落盘前按 --max-comments 截断
// YouTube 已由 extractor 参数在抓取阶段限制, 不在此处理
function limitComments(
  comments: unknown[],
  videoInfo: VideoInfo,
  maxComments: number,
  logger?: {log: (message: string) => void},
): unknown[] {
  if (videoInfo.extractor_key !== 'BiliBili' || maxComments <= 0 || comments.length <= maxComments) {
    return comments
  }

  logger?.log(`⚠ B 站评论抓取阶段无数量上限, 已按 --max-comments 截断为 ${maxComments} 条 (共抓取 ${comments.length} 条)`)
  return comments.slice(0, maxComments)
}

// YouTube 评论翻页与拉取回复线程时请求过密会被限流, 表现为中途 HTTP 403 且 yt-dlp 放弃整个抓取
// 实测同一视频: 间隔 0.2 秒必 403, 0.5 秒与 1 秒各成功 2 次, 这里取 1 秒留余量
const YOUTUBE_COMMENT_REQUEST_INTERVAL_SECONDS = 1

function buildThrottleArgs(url: string): string[] {
  const isYoutubeUrl = /(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(url).hostname)
  return isYoutubeUrl ? ['--sleep-requests', String(YOUTUBE_COMMENT_REQUEST_INTERVAL_SECONDS)] : []
}

// max_comments 不传时 yt-dlp 默认抓取全部评论, 因此 0 显式映射为 all
// ytdlp-nodejs 会用空格拼接数组元素, 而 yt-dlp 要求键值对之间用分号, 所以必须合并成单个元素, 否则 max_comments 失效而抓取全部评论
function buildYoutubeExtractorArgs(options: DownloadCommentsOptions): string[] {
  const maxCommentsValue = options.maxComments > 0 ? String(options.maxComments) : 'all'
  return [`max_comments=${maxCommentsValue};comment_sort=${options.sort}`]
}
// #endregion

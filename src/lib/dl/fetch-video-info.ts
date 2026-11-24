import {setTimeout as sleepMs} from 'node:timers/promises'

import {type VideoInfo, YtDlp} from 'ytdlp-nodejs'

export async function fetchVideoInfo(url: string, useCookies: boolean): Promise<VideoInfo> {
  const ytDlp = new YtDlp()
  // 等同 getInfoAsync(-J --flat-playlist), 但其 InfoOptions 不支持 writeSubs, 故直接用 execAsync
  // B 站只有请求写字幕时才提取字幕列表(否则 subtitles 为空, 下载时 --load-info-json 复用后下不到字幕); 配合 -J 不会落盘字幕文件
  const result = await ytDlp.execAsync(url, {
    dumpSingleJson: true,
    flatPlaylist: true,
    writeSubs: true,
    ...(useCookies ? {cookiesFromBrowser: 'firefox'} : {}),
  })
  const videoInfo = JSON.parse(result.output) as VideoInfo
  if (!videoInfo) {
    throw new Error('无法获取视频信息')
  }

  return videoInfo
}

// 频道名优先取 channel, 缺失时回退 uploader(如 B 站), 与下载输出模板的回退逻辑一致
export function hasChannelName(videoInfo: VideoInfo): boolean {
  return Boolean(videoInfo.channel || videoInfo.uploader)
}

const DEFAULT_MAX_RETRIES = 3
const DEFAULT_RETRY_DELAY_MS = 30_000

export interface ChannelInfoRetryOptions {
  fetcher?: (url: string, useCookies: boolean) => Promise<VideoInfo>
  maxRetries?: number
  retryDelayMs?: number
  sleep?: (delayMs: number) => Promise<void>
}

// YouTube 限流(429/403)时 yt-dlp 拿不到网页数据, 元信息会丢失 channel/uploader
// 此时等待后重新获取, 重试用尽仍缺失则报错, 避免产出 NA 目录与缺频道名的简介文件
export class ChannelInfoRetryFetcher {
  private readonly fetcher: (url: string, useCookies: boolean) => Promise<VideoInfo>
  private readonly maxRetries: number
  private readonly retryDelayMs: number
  private readonly sleep: (delayMs: number) => Promise<void>

  constructor(options: ChannelInfoRetryOptions = {}) {
    this.fetcher = options.fetcher ?? fetchVideoInfo
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES
    this.retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS
    this.sleep = options.sleep ?? (async (delayMs) => {
      await sleepMs(delayMs)
    })
  }

  async fetch(url: string, useCookies: boolean, logger?: {log: (message: string) => void}): Promise<VideoInfo> {
    let videoInfo = await this.fetcher(url, useCookies)

    for (let retryIndex = 1; this.isMissingChannel(videoInfo); retryIndex++) {
      if (retryIndex > this.maxRetries) {
        throw new Error(`视频元信息缺少频道名(YouTube 可能正在限流), 已重试 ${this.maxRetries} 次, 请稍后再试`)
      }

      logger?.log(`⚠ 视频元信息缺少频道名(YouTube 可能正在限流), ${this.retryDelayMs / 1000} 秒后第 ${retryIndex}/${this.maxRetries} 次重试...`)
      // eslint-disable-next-line no-await-in-loop -- 重试必须串行等待
      await this.sleep(this.retryDelayMs)
      // eslint-disable-next-line no-await-in-loop -- 重试必须串行等待
      videoInfo = await this.fetcher(url, useCookies)
    }

    return videoInfo
  }

  // 只校验 YouTube, 其他站点可能本来就没有频道字段
  private isMissingChannel(videoInfo: VideoInfo): boolean {
    return (videoInfo.extractor_key === 'Youtube') && !hasChannelName(videoInfo)
  }
}

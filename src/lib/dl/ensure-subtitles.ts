import {readdirSync} from 'node:fs'
import {setTimeout as sleepMs} from 'node:timers/promises'
import {basename, dirname, extname} from 'node:path'

// 按 yt-dlp 字幕命名规则 "<视频名>.<语言>.<扩展名>" 找出视频目录中还没有的字幕语言
export function findMissingSubtitleLangs(videoPath: string, langs: string[]): string[] {
  const videoName = basename(videoPath, extname(videoPath))
  const fileNames = readdirSync(dirname(videoPath))
  // 前缀带上语言后的点号, 避免 en 被 en-orig 误判为已存在
  return langs.filter((lang) => !fileNames.some((fileName) => fileName.startsWith(`${videoName}.${lang}.`)))
}

const DEFAULT_MAX_RETRIES = 3
const DEFAULT_RETRY_DELAY_MS = 20_000

export interface SubtitleRetryOptions {
  // 下载指定语言的字幕(单次失败不抛错, 由调用方根据落盘结果判断)
  downloadSubtitles: (langs: string[]) => Promise<void>
  // 返回指定语言中尚未落盘的语言
  listMissingLangs: (langs: string[]) => string[]
  logger?: {log: (message: string) => void}
  maxRetries?: number
  retryDelayMs?: number
  sleep?: (delayMs: number) => Promise<void>
}

// 字幕不随视频主下载: 字幕地址返回空内容(Did not get any data blocks)或 429 时, yt-dlp 会放弃整个视频
// 视频下载完成后立即下载字幕, 仍缺失的语言等待后只补下缺失部分, 重试用尽仍缺失则报错
export class SubtitleRetryDownloader {
  private readonly downloadSubtitles: (langs: string[]) => Promise<void>
  private readonly listMissingLangs: (langs: string[]) => string[]
  private readonly logger?: {log: (message: string) => void}
  private readonly maxRetries: number
  private readonly retryDelayMs: number
  private readonly sleep: (delayMs: number) => Promise<void>

  constructor(options: SubtitleRetryOptions) {
    this.downloadSubtitles = options.downloadSubtitles
    this.listMissingLangs = options.listMissingLangs
    this.logger = options.logger
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES
    this.retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS
    this.sleep = options.sleep ?? (async (delayMs) => {
      await sleepMs(delayMs)
    })
  }

  async ensure(langs: string[]): Promise<void> {
    let missingLangs = this.listMissingLangs(langs)
    if (missingLangs.length === 0) return

    // 首次下载不等待
    await this.downloadSubtitles(missingLangs)
    missingLangs = this.listMissingLangs(missingLangs)

    for (let retryIndex = 1; missingLangs.length > 0; retryIndex++) {
      if (retryIndex > this.maxRetries) {
        throw new Error(`字幕下载失败(YouTube 可能正在限流, 或该视频的字幕暂无数据), 已重试 ${this.maxRetries} 次仍缺少: ${missingLangs.join(', ')}; 视频已保存, 请稍后重新执行同一命令补齐字幕`)
      }

      this.logger?.log(`⚠ 缺少字幕 ${missingLangs.join(', ')}, ${this.retryDelayMs / 1000} 秒后第 ${retryIndex}/${this.maxRetries} 次补下载...`)
      // eslint-disable-next-line no-await-in-loop -- 重试必须串行等待
      await this.sleep(this.retryDelayMs)
      // eslint-disable-next-line no-await-in-loop -- 重试必须串行等待
      await this.downloadSubtitles(missingLangs)
      missingLangs = this.listMissingLangs(missingLangs)
    }
  }
}

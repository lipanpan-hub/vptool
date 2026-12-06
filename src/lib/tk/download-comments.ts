import {mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import type {CommentsProvider, ResolvedInput} from './provider.js'

export interface DownloadCommentsOptions {
  // 最多保留的评论条数, 0 表示不限制
  maxComments: number
  // prefix 之后的输出根目录
  outputDir: string
  token: string
}

export interface DownloadCommentsResult {
  commentCount: number
  commentsPath: string
  videoId: string
}

interface Logger {
  log: (message: string) => void
}

// 评论下载器: 依赖注入的 provider 负责逐页拉取, 本类负责翻页编排与落盘
export class TiktokCommentsDownloader {
  constructor(
    private readonly provider: CommentsProvider,
    private readonly input: ResolvedInput,
    private readonly options: DownloadCommentsOptions,
    private readonly logger?: Logger,
  ) {}

  async download(): Promise<DownloadCommentsResult> {
    // #region 逐页抓取评论
    this.logger?.log(`\n正在使用接口 [${this.provider.id}] 抓取视频 [${this.input.awemeId}] 的评论...`)
    const comments = await this.fetchAll()
    this.logger?.log(`✓ 共抓取 ${comments.length} 条评论`)
    // #endregion

    // #region 落盘到 <outputDir>/tiktok.com/<awemeId>/<awemeId>.comments.json
    const dir = join(this.options.outputDir, 'tiktok.com', this.input.awemeId)
    mkdirSync(dir, {recursive: true})
    const commentsPath = join(dir, `${this.input.awemeId}.comments.json`)
    writeFileSync(commentsPath, JSON.stringify(comments, null, 2), 'utf8')
    this.logger?.log(`✓ 已保存: ${commentsPath}`)
    // #endregion

    return {commentCount: comments.length, commentsPath, videoId: this.input.awemeId}
  }

  private async fetchAll(): Promise<unknown[]> {
    const allComments: unknown[] = []
    let cursor = '0'

    // 逐页请求, 直到没有下一页、评论为空、达到上限或游标不再推进(防止死循环)
    for (;;) {
      // eslint-disable-next-line no-await-in-loop
      const page = await this.provider.fetchPage(this.input, cursor, this.options.token)
      allComments.push(...page.comments)
      this.logger?.log(`  · 已抓取 ${allComments.length} 条`)

      const hasReachedLimit = (this.options.maxComments > 0) && (allComments.length >= this.options.maxComments)
      if (hasReachedLimit) {
        return allComments.slice(0, this.options.maxComments)
      }

      const canContinue = page.hasMore && (page.comments.length > 0) && (page.cursor !== '') && (page.cursor !== cursor)
      if (!canContinue) return allComments

      cursor = page.cursor
    }
  }
}

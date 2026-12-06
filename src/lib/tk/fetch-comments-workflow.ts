import {join} from 'node:path'

import type {CommentsProvider, ResolvedInput} from './provider.js'

import {ToolConfigManager} from '../config/index.js'
import {selectPrefix} from '../dl/select-prefix.js'
import {ensureTikhubToken} from '../dyd/ensure-token.js'
import {type DownloadCommentsResult, TiktokCommentsDownloader} from './download-comments.js'
import {resolveInput} from './resolve-input.js'
import {selectProvider} from './select-provider.js'
import {findProvider} from './tikhub-providers.js'

interface Logger {
  log: (message: string) => void
}

export interface FetchCommentsOptions {
  maxComments: number
  output?: string
  outputDir?: string
  provider?: string
}

export type FetchCommentsResult = DownloadCommentsResult

// 门面模式(Facade): 将 token 获取、输入解析、接口选择、翻页下载等子系统
// 统一封装到 execute() 之后, 命令层只与本门面交互, 无需了解内部编排细节
export class FetchCommentsWorkflow {
  constructor(
    private readonly rawInput: string,
    private readonly options: FetchCommentsOptions,
    private readonly configDir: string,
    private readonly logger: Logger,
  ) {}

  async execute(): Promise<FetchCommentsResult> {
    const token = await ensureTikhubToken(this.configDir)
    const input = await this.resolveInput()
    const provider = await this.chooseProvider()
    const outputDir = await this.resolveOutputDir()

    const downloader = new TiktokCommentsDownloader(
      provider,
      input,
      {maxComments: this.options.maxComments, outputDir, token},
      this.logger,
    )
    const result = await downloader.download()
    this.logger.log('\n✅ 评论下载完成!')
    return result
  }

  private async chooseProvider(): Promise<CommentsProvider> {
    // 带 --provider 只走指定接口, 失败即报错; 否则进入交互式选择菜单
    return this.options.provider ? findProvider(this.options.provider)! : selectProvider()
  }

  private async resolveInput(): Promise<ResolvedInput> {
    this.logger.log(`正在解析输入: ${this.rawInput}\n`)
    const input = await resolveInput(this.rawInput)
    this.logger.log(`✓ 视频 ID: ${input.awemeId}\n`)
    return input
  }

  private async resolveOutputDir(): Promise<string> {
    // 显式指定最终目录时跳过交互; 否则取基目录(--output 或配置 documentsPath) + 交互选择的 prefix
    if (this.options.outputDir) return this.options.outputDir
    const baseOutputDir = this.options.output || ToolConfigManager.fromConfigDir(this.configDir).getDocumentsPath()
    const prefix = await selectPrefix(this.configDir)
    return join(baseOutputDir, prefix)
  }
}

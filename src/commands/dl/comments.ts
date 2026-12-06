import {Args, Flags} from '@oclif/core'
import {dirname, join} from 'node:path'

import {BaseCommand} from '../../lib/base-command.js'
import {ToolConfigManager} from '../../lib/config/index.js'
import {type CommentSortOrder, type CommentsDownloadResult, VideoCommentsDownloader} from '../../lib/dl/download-comments.js'
import {formatVideoError} from '../../lib/dl/handle-fetch-error.js'
import {selectPrefix} from '../../lib/dl/select-prefix.js'
import {spawnShellAt} from '../../lib/dl/spawn-shell.js'

export default class DlComments extends BaseCommand {
  static aliases = ['dl:cm', 'dl:comment']

  static args = {
    url: Args.string({description: '视频链接', required: true}),
  }

  static description = '下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）'

  static examples = [
    '<%= config.bin %> <%= command.id %> https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    '<%= config.bin %> <%= command.id %> https://www.youtube.com/watch?v=dQw4w9WgXcQ --max-comments 0',
    '<%= config.bin %> <%= command.id %> https://www.youtube.com/watch?v=dQw4w9WgXcQ --sort new -o ~/Downloads',
    '<%= config.bin %> <%= command.id %> https://www.bilibili.com/video/BV1xx411c7mu',
  ]

  static flags = {
    'max-comments': Flags.integer({
      char: 'n',
      default: 1000,
      description: '最多保留的评论条数（0 表示不限制；YouTube 在抓取阶段限制，B 站抓取后截断）',
    }),
    sort: Flags.string({
      char: 's',
      default: 'top',
      description: '评论排序: top（热门）/ new（最新）；仅 YouTube 生效，B 站排序由 yt-dlp 固定',
      options: ['top', 'new'],
    }),
    // 注意与 --output 区分: --output 是基目录(还会追加交互选择的 prefix), --output-dir 是最终目录
    'output-dir': Flags.string({
      description: '最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）',
    }),
    output: Flags.string({
      char: 'o',
      description: '输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）',
    }),
    'use-cookies': Flags.boolean({
      allowNo: true,
      char: 'c',
      default: true,
      description: '从 Firefox 浏览器获取 cookies（--no-use-cookies 跳过）',
    }),
  }

  public async run(): Promise<CommentsDownloadResult> {
    const {args, flags} = await this.parse(DlComments)

    const videoUrl = args.url
    const useCookies = flags['use-cookies']
    const maxComments = flags['max-comments']
    const sort = flags.sort as CommentSortOrder

    // 最终输出目录: 显式指定 --output-dir 时跳过交互; 否则取基目录(--output 或配置 documentsDir) + 交互选择的 prefix
    const finalOutputDir = flags['output-dir']
    if (!finalOutputDir) {
      this.rejectInteractionInJsonMode('--output-dir <最终输出目录>')
    }
    if (maxComments < 0) {
      this.error('--max-comments 不能为负数（0 表示不限制）')
    }
    const baseOutputDir = flags.output || ToolConfigManager.fromConfigDir(this.config.configDir).getDocumentsPath()

    this.log(`正在准备下载评论: ${videoUrl}\n`)
    if (useCookies) {
      this.log('🍪 将使用 Firefox 浏览器的 cookies\n')
    }

    try {
      let outputDir: string
      if (finalOutputDir) {
        outputDir = finalOutputDir
      } else {
        const prefix = await selectPrefix(this.config.configDir)
        outputDir = join(baseOutputDir, prefix)
      }

      const result = await new VideoCommentsDownloader().download(
        videoUrl,
        outputDir,
        {maxComments, sort, useCookies},
        this,
      )

      this.log(`\n✅ 评论下载完成, 共 ${result.commentCount} 条`)

      // 沿用 vp dl video 的机制: 在评论文件所在目录直接 spawn 交互式 shell, exit 退出后返回
      // JSON 模式面向程序调用, 跳过交互式子 shell
      if (result.commentsPath && !this.jsonEnabled()) {
        const commentsDir = dirname(result.commentsPath)
        this.log(`\n进入目录: ${commentsDir} (输入 exit 退出并返回)`)
        await spawnShellAt(commentsDir)
      }

      return result
    } catch (error) {
      this.error(formatVideoError(error, useCookies, 'download'))
    }
  }
}

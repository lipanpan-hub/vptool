import {Args, Flags} from '@oclif/core'
import {dirname} from 'node:path'

import {BaseCommand} from '../../lib/base-command.js'
import {ToolConfigManager} from '../../lib/config/index.js'
import {spawnShellAt} from '../../lib/dl/spawn-shell.js'
import {type FetchCommentsResult, FetchCommentsWorkflow} from '../../lib/tk/fetch-comments-workflow.js'
import {providers} from '../../lib/tk/tikhub-providers.js'

export default class TkGetVideoComments extends BaseCommand {
  static aliases = ['tk:cm', 'tk:comment']
  static args = {
    input: Args.string({description: 'TikTok 视频链接或分享文案', required: true}),
  }
  static description = '下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON'
  static examples = [
    '<%= config.bin %> <%= command.id %> https://www.tiktok.com/@user/video/7326156045968067873',
    '<%= config.bin %> <%= command.id %> "7.43 复制打开TikTok https://vt.tiktok.com/xxxxxxx/ ..."',
    '<%= config.bin %> <%= command.id %> https://www.tiktok.com/@user/video/7326156045968067873 --provider web',
  ]
  static flags = {
    'max-comments': Flags.integer({
      char: 'n',
      default: 0,
      description: '最多保留的评论条数(0 表示不限制)',
    }),
    // 注意与 --output 区分: --output 是基目录(还会追加交互选择的 prefix), --output-dir 是最终目录
    'output-dir': Flags.string({
      description: '最终输出目录(指定后跳过交互式 prefix 选择, --json 模式必须使用此项)',
    }),
    output: Flags.string({
      char: 'o',
      description: '输出基目录(在其下追加交互选择的 prefix, 默认为配置文件中的 documentsPath)',
    }),
    provider: Flags.string({
      char: 'p',
      description: '指定评论接口(不指定则进入交互式选择菜单)',
      options: providers.map((p) => p.id),
    }),
  }

  public async run(): Promise<FetchCommentsResult> {
    const {args, flags} = await this.parse(TkGetVideoComments)

    // #region JSON 模式下拒绝可能弹出的交互: 缺 token 的输入提示、final 目录、多接口选择
    if (!ToolConfigManager.fromConfigDir(this.config.configDir).getTikhubToken()) {
      this.rejectInteractionInJsonMode('先在配置文件中设置 TIKHUB_IO_TOKEN (vp config edit)')
    }

    if (!flags['output-dir']) {
      this.rejectInteractionInJsonMode('--output-dir <最终输出目录>')
    }

    if (!flags.provider) {
      this.rejectInteractionInJsonMode('--provider <接口id>')
    }
    // #endregion

    if (flags['max-comments'] < 0) {
      this.error('--max-comments 不能为负数(0 表示不限制)')
    }

    try {
      // 命令层只负责组装参数并委托给门面, 具体编排见 FetchCommentsWorkflow
      const workflow = new FetchCommentsWorkflow(
        args.input,
        {
          maxComments: flags['max-comments'],
          output: flags.output,
          outputDir: flags['output-dir'],
          provider: flags.provider,
        },
        this.config.configDir,
        this,
      )
      const result = await workflow.execute()

      // 沿用 vp dl video 的机制: 在评论文件所在目录直接 spawn 交互式 shell, exit 退出后返回
      // JSON 模式面向程序调用, 跳过交互式子 shell
      if (result.commentsPath && !this.jsonEnabled()) {
        const commentsDir = dirname(result.commentsPath)
        this.log(`\n进入目录: ${commentsDir} (输入 exit 退出并返回)`)
        await spawnShellAt(commentsDir)
      }

      return result
    } catch (error) {
      this.error(error instanceof Error ? error.message : String(error))
    }
  }
}

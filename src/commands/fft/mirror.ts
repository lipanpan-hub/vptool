// 这个命令的作用是生成视频的左右镜像版本(hflip)
// 镜像改变每个像素位置, 视频必须重编码; 编码走 GPU(与字幕烧写共用 NVENC 策略), 音频尽量复制

import {Args, Flags} from '@oclif/core'
import {existsSync} from 'node:fs'
import prompts from 'prompts'

import {BaseCommand} from '../../lib/base-command.js'
import {isValidCrf, MAX_CRF, MIN_CRF} from '../../lib/fft/burn-subtitle.js'
import {buildMirroredPath, mirrorVideo} from '../../lib/fft/mirror-video.js'
import {selectFile} from '../../lib/vtt/select-file.js'

// 仅扫描这些扩展名用于交互式选择
const VIDEO_EXTENSIONS = ['.mp4', '.mkv', '.mov', '.avi', '.flv', '.webm', '.ts', '.m4v']

export default class FftMirror extends BaseCommand {
  static aliases = ['fft:mi']

  static args = {
    video: Args.string({description: '源视频文件(省略则扫描当前目录交互选择)'}),
  }

  static description = '生成视频的左右镜像版本(hflip): 优先用 NVENC 硬件编码, 音频不重编码; webm 源默认输出 .mirrored.mkv'

  static examples = [
    '<%= config.bin %> <%= command.id %> input.mp4',
    '<%= config.bin %> <%= command.id %> input.mp4 --crf 20',
    '<%= config.bin %> <%= command.id %> input.mp4 -o mirror.mp4 -f',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    crf: Flags.integer({description: `视频质量 CRF(${MIN_CRF}-${MAX_CRF}, 越小越清晰; 默认随编码策略, 通常为 23)`}),
    force: Flags.boolean({char: 'f', description: '输出文件已存在时直接覆盖, 不再询问'}),
    output: Flags.string({char: 'o', description: '输出文件路径(默认在源文件旁生成带 .mirrored 后缀的新文件, webm 源改为 .mirrored.mkv)'}),
  }

  public async run(): Promise<{outputPath: null | string; videoPath: string}> {
    const {args, flags} = await this.parse(FftMirror)

    // #region 校验编码参数
    if ((flags.crf !== undefined) && !isValidCrf(flags.crf)) {
      this.error(`CRF 必须在 ${MIN_CRF}-${MAX_CRF} 之间: ${flags.crf}`)
    }
    // #endregion

    // #region 选择源视频
    if (!args.video) this.rejectInteractionInJsonMode('<video> 参数')
    const videoPath = args.video ?? (await selectFile(VIDEO_EXTENSIONS, '请选择要镜像翻转的视频文件:'))
    if (!existsSync(videoPath)) this.error(`文件不存在: ${videoPath}`)
    // #endregion

    // #region 输出已存在时按 --force 决定是否覆盖
    const outputPath = flags.output ?? buildMirroredPath(videoPath)
    if (existsSync(outputPath) && !flags.force) {
      this.rejectInteractionInJsonMode(`-f/--force 参数(输出文件 ${outputPath} 已存在, 需确认覆盖)`)
      const {overwrite} = await prompts({
        message: `${outputPath} 已存在, 是否覆盖?`,
        name: 'overwrite',
        type: 'confirm',
      })
      if (!overwrite) {
        this.log('已取消')
        return {outputPath: null, videoPath}
      }
    }
    // #endregion

    // #region 执行镜像
    this.log(`正在生成 ${videoPath} 的左右镜像...`)
    // JSON 模式下不显示编码进度, 保证输出只有结果 JSON
    const progressStream = this.jsonEnabled() ? null : process.stdout
    await mirrorVideo(videoPath, {crf: flags.crf, outputPath, progressStream}, this)
    // #endregion

    return {outputPath, videoPath}
  }
}

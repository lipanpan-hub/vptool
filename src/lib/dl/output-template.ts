// 视频与评论共用的 yt-dlp 输出路径模板, 保证两者落在同一个标题文件夹内
// 路径推导全部交给 yt-dlp(含非法字符替换、结尾空格/点替换为 #), 不在 TS 里重复实现

const TITLE_DIR_MAX_LENGTH = 35
const TITLE_FILE_MAX_LENGTH = 120

// 零宽字符(U+200B-U+200F, U+2060, U+FEFF)在生成文件名前从元数据中剔除(替换先于截断); FIELDS 必须用逗号分隔, 用 | 不生效
export const ZERO_WIDTH_REPLACE_ARGS = ['--replace-in-metadata', 'title,channel,uploader', String.raw`[\u200b-\u200f\u2060\ufeff]`, '']

// 模板形如 <输出目录>/<域名>/<频道>/<标题前35字符>/<标题前120字符>.<fileSuffix>
// 频道名优先取 channel, 缺失时回退 uploader(如 B 站), 避免出现 NA 文件夹
export function buildOutputTemplate(outputDir: string, fileSuffix: string): string {
  const folderPart = `%(webpage_url_domain)s/%(channel,uploader)s/%(title).${TITLE_DIR_MAX_LENGTH}s`
  const filePart = `%(title).${TITLE_FILE_MAX_LENGTH}s.${fileSuffix}`
  return `${outputDir}/${folderPart}/${filePart}`
}

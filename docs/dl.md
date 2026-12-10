`vp dl`
=======

下载视频并管理本地依赖环境（基于 yt-dlp 与 ffmpeg）

* [`vp dl URL`](#vp-dl-url)
* [`vp dl best URL`](#vp-dl-best-url)
* [`vp dl bestvideo URL`](#vp-dl-bestvideo-url)
* [`vp dl bv URL`](#vp-dl-bv-url)
* [`vp dl cd [DIR]`](#vp-dl-cd-dir)
* [`vp dl check`](#vp-dl-check)
* [`vp dl cm URL`](#vp-dl-cm-url)
* [`vp dl comment URL`](#vp-dl-comment-url)
* [`vp dl comments URL`](#vp-dl-comments-url)
* [`vp dl list`](#vp-dl-list)
* [`vp dl open`](#vp-dl-open)
* [`vp dl sub URL`](#vp-dl-sub-url)
* [`vp dl updatebin`](#vp-dl-updatebin)
* [`vp dl video URL`](#vp-dl-video-url)
* [`vp dl vmeta URL`](#vp-dl-vmeta-url)

## `vp dl URL`

下载视频（支持交互式选择格式）

```
USAGE
  $ vp dl URL [--json] [-b] [-f <value>] [-k] [--output-dir <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -b, --best                直接下载最优视频+最优音频并合并（跳过交互式选择，需要 ffmpeg；YouTube
                            视频自动附带英文字幕（优先 en-orig，缺失回退 en）与 zh-Hans 简体中文字幕；B 站视频自动附带
                            ai-zh AI 中文字幕（srt 会自动转换为单 cue vtt）；YouTube 视频自动附带下载视频简介与封面）
  -c, --use-cookies         从 Firefox 浏览器获取 cookies
  -f, --format-id=<value>   指定格式ID（跳过交互式选择）
  -k, --keep-audio          在下载视频的同时额外抽取一份 mp3 音频文件（用于语音识别等，需要 ffmpeg）
  -o, --output=<value>      输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
      --output-dir=<value>  最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频（支持交互式选择格式）

EXAMPLES
  $ vp dl https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl https://www.bilibili.com/video/BV1xx411c7mu -o ~/Downloads

  $ vp dl https://www.youtube.com/watch?v=dQw4w9WgXcQ --format-id 22

  $ vp dl https://www.youtube.com/watch?v=dQw4w9WgXcQ --best

  $ vp dl https://www.youtube.com/watch?v=dQw4w9WgXcQ --best --keep-audio
```

_See code: [src/commands/dl/index.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/index.ts)_

## `vp dl best URL`

直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans 开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI 中文字幕；YouTube 视频自动附带下载视频简介与封面）

```
USAGE
  $ vp dl best URL [--json] [-k] [--output-dir <value>] [-o <value>] [-c] [--zh-hans]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --use-cookies         从 Firefox 浏览器获取 cookies
  -k, --keep-audio          在下载视频的同时额外抽取一份 mp3 音频文件（用于语音识别等，需要 ffmpeg）
  -o, --output=<value>      输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
      --output-dir=<value>  最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）
      --zh-hans             附带下载 zh-Hans 简体中文字幕（YouTube 机翻字幕，默认不下载）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans
  开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI
  中文字幕；YouTube 视频自动附带下载视频简介与封面）

ALIASES
  $ vp dl bv
  $ vp dl best

EXAMPLES
  $ vp dl best https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl best https://www.bilibili.com/video/BV1xx411c7mu -o ~/Downloads

  $ vp dl best https://www.youtube.com/watch?v=dQw4w9WgXcQ --output-dir ~/Downloads/video

  $ vp dl best https://www.youtube.com/watch?v=dQw4w9WgXcQ --zh-hans
```

## `vp dl bestvideo URL`

直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans 开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI 中文字幕；YouTube 视频自动附带下载视频简介与封面）

```
USAGE
  $ vp dl bestvideo URL [--json] [-k] [--output-dir <value>] [-o <value>] [-c] [--zh-hans]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --use-cookies         从 Firefox 浏览器获取 cookies
  -k, --keep-audio          在下载视频的同时额外抽取一份 mp3 音频文件（用于语音识别等，需要 ffmpeg）
  -o, --output=<value>      输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
      --output-dir=<value>  最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）
      --zh-hans             附带下载 zh-Hans 简体中文字幕（YouTube 机翻字幕，默认不下载）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans
  开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI
  中文字幕；YouTube 视频自动附带下载视频简介与封面）

ALIASES
  $ vp dl bv
  $ vp dl best

EXAMPLES
  $ vp dl bestvideo https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl bestvideo https://www.bilibili.com/video/BV1xx411c7mu -o ~/Downloads

  $ vp dl bestvideo https://www.youtube.com/watch?v=dQw4w9WgXcQ --output-dir ~/Downloads/video

  $ vp dl bestvideo https://www.youtube.com/watch?v=dQw4w9WgXcQ --zh-hans
```

_See code: [src/commands/dl/bestvideo.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/bestvideo.ts)_

## `vp dl bv URL`

直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans 开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI 中文字幕；YouTube 视频自动附带下载视频简介与封面）

```
USAGE
  $ vp dl bv URL [--json] [-k] [--output-dir <value>] [-o <value>] [-c] [--zh-hans]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --use-cookies         从 Firefox 浏览器获取 cookies
  -k, --keep-audio          在下载视频的同时额外抽取一份 mp3 音频文件（用于语音识别等，需要 ffmpeg）
  -o, --output=<value>      输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
      --output-dir=<value>  最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）
      --zh-hans             附带下载 zh-Hans 简体中文字幕（YouTube 机翻字幕，默认不下载）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  直接下载最优视频+最优音频并合并（等同于 vp dl video --best；默认不附带 zh-Hans 简体中文机翻字幕，需 --zh-hans
  开启；需要 ffmpeg；YouTube 视频自动附带英文字幕（优先 en-orig，缺失回退 en）；B 站视频自动附带 ai-zh AI
  中文字幕；YouTube 视频自动附带下载视频简介与封面）

ALIASES
  $ vp dl bv
  $ vp dl best

EXAMPLES
  $ vp dl bv https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl bv https://www.bilibili.com/video/BV1xx411c7mu -o ~/Downloads

  $ vp dl bv https://www.youtube.com/watch?v=dQw4w9WgXcQ --output-dir ~/Downloads/video

  $ vp dl bv https://www.youtube.com/watch?v=dQw4w9WgXcQ --zh-hans
```

## `vp dl cd [DIR]`

在 documentsPath 下用双栏浏览器选择目录并进入（左栏兄弟目录、右栏子目录，输入可全树搜索）

```
USAGE
  $ vp dl cd [DIR] [--json]

ARGUMENTS
  [DIR]  要进入的目录名称（支持中文/拼音/首字母模糊匹配，唯一匹配时直接进入）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  在 documentsPath 下用双栏浏览器选择目录并进入（左栏兄弟目录、右栏子目录，输入可全树搜索）

EXAMPLES
  $ vp dl cd

  $ vp dl cd mydir
```

_See code: [src/commands/dl/cd.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/cd.ts)_

## `vp dl check`

检查基础环境是否就绪（打印 yt-dlp 与 ffmpeg 的路径和版本）

```
USAGE
  $ vp dl check [--json] [-u]

FLAGS
  -u, --update  下载并更新所需的二进制 (yt-dlp 与 ffmpeg)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  检查基础环境是否就绪（打印 yt-dlp 与 ffmpeg 的路径和版本）

EXAMPLES
  $ vp dl check

  $ vp dl check --update
```

_See code: [src/commands/dl/check.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/check.ts)_

## `vp dl cm URL`

下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

```
USAGE
  $ vp dl cm URL [--json] [-n <value>] [-s top|new] [--output-dir <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --[no-]use-cookies      从 Firefox 浏览器获取 cookies（--no-use-cookies 跳过）
  -n, --max-comments=<value>  [default: 1000] 最多保留的评论条数（0 表示不限制；YouTube 在抓取阶段限制，B 站抓取后截断）
  -o, --output=<value>        输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
  -s, --sort=<option>         [default: top] 评论排序: top（热门）/ new（最新）；仅 YouTube 生效，B 站排序由 yt-dlp 固定
                              <options: top|new>
      --output-dir=<value>    最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

ALIASES
  $ vp dl cm
  $ vp dl comment

EXAMPLES
  $ vp dl cm https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl cm https://www.youtube.com/watch?v=dQw4w9WgXcQ --max-comments 0

  $ vp dl cm https://www.youtube.com/watch?v=dQw4w9WgXcQ --sort new -o ~/Downloads

  $ vp dl cm https://www.bilibili.com/video/BV1xx411c7mu
```

## `vp dl comment URL`

下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

```
USAGE
  $ vp dl comment URL [--json] [-n <value>] [-s top|new] [--output-dir <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --[no-]use-cookies      从 Firefox 浏览器获取 cookies（--no-use-cookies 跳过）
  -n, --max-comments=<value>  [default: 1000] 最多保留的评论条数（0 表示不限制；YouTube 在抓取阶段限制，B 站抓取后截断）
  -o, --output=<value>        输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
  -s, --sort=<option>         [default: top] 评论排序: top（热门）/ new（最新）；仅 YouTube 生效，B 站排序由 yt-dlp 固定
                              <options: top|new>
      --output-dir=<value>    最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

ALIASES
  $ vp dl cm
  $ vp dl comment

EXAMPLES
  $ vp dl comment https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl comment https://www.youtube.com/watch?v=dQw4w9WgXcQ --max-comments 0

  $ vp dl comment https://www.youtube.com/watch?v=dQw4w9WgXcQ --sort new -o ~/Downloads

  $ vp dl comment https://www.bilibili.com/video/BV1xx411c7mu
```

## `vp dl comments URL`

下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

```
USAGE
  $ vp dl comments URL [--json] [-n <value>] [-s top|new] [--output-dir <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --[no-]use-cookies      从 Firefox 浏览器获取 cookies（--no-use-cookies 跳过）
  -n, --max-comments=<value>  [default: 1000] 最多保留的评论条数（0 表示不限制；YouTube 在抓取阶段限制，B 站抓取后截断）
  -o, --output=<value>        输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
  -s, --sort=<option>         [default: top] 评论排序: top（热门）/ new（最新）；仅 YouTube 生效，B 站排序由 yt-dlp 固定
                              <options: top|new>
      --output-dir=<value>    最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频评论（保存为 JSON，YouTube 与 B 站由 yt-dlp 抓取评论）

ALIASES
  $ vp dl cm
  $ vp dl comment

EXAMPLES
  $ vp dl comments https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl comments https://www.youtube.com/watch?v=dQw4w9WgXcQ --max-comments 0

  $ vp dl comments https://www.youtube.com/watch?v=dQw4w9WgXcQ --sort new -o ~/Downloads

  $ vp dl comments https://www.bilibili.com/video/BV1xx411c7mu
```

_See code: [src/commands/dl/comments.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/comments.ts)_

## `vp dl list`

递归列出配置文件中 documentsPath 指定目录下的所有文件和文件夹

```
USAGE
  $ vp dl list [--json] [-p]

FLAGS
  -p, --path  显示文件和文件夹的完整路径

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  递归列出配置文件中 documentsPath 指定目录下的所有文件和文件夹

EXAMPLES
  $ vp dl list

  $ vp dl list --path
```

_See code: [src/commands/dl/list.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/list.ts)_

## `vp dl open`

打开配置文件中 documentsPath 指定的目录

```
USAGE
  $ vp dl open [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  打开配置文件中 documentsPath 指定的目录

EXAMPLES
  $ vp dl open
```

_See code: [src/commands/dl/open.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/open.ts)_

## `vp dl sub URL`

下载视频字幕（包含自动生成字幕，默认 vtt 格式）

```
USAGE
  $ vp dl sub URL [--json] [--auto] [-l <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --use-cookies     从 Firefox 浏览器获取 cookies
  -l, --lang=<value>    字幕语言代码, 多个用逗号分隔, 如 en,zh-Hans（跳过交互式选择）
  -o, --output=<value>  输出目录（默认为执行命令时的当前目录）
      --[no-]auto       包含自动生成字幕（--no-auto 只下载人工字幕）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频字幕（包含自动生成字幕，默认 vtt 格式）

EXAMPLES
  $ vp dl sub https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl sub https://www.youtube.com/watch?v=dQw4w9WgXcQ -l en,zh-Hans -o ~/Downloads

  $ vp dl sub https://www.youtube.com/watch?v=dQw4w9WgXcQ -l en --no-auto
```

_See code: [src/commands/dl/sub.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/sub.ts)_

## `vp dl updatebin`

将本地 yt-dlp 二进制更新到最新版本

```
USAGE
  $ vp dl updatebin [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  将本地 yt-dlp 二进制更新到最新版本

EXAMPLES
  $ vp dl updatebin
```

_See code: [src/commands/dl/updatebin.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/updatebin.ts)_

## `vp dl video URL`

下载视频（支持交互式选择格式）

```
USAGE
  $ vp dl video URL [--json] [-b] [-f <value>] [-k] [--output-dir <value>] [-o <value>] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -b, --best                直接下载最优视频+最优音频并合并（跳过交互式选择，需要 ffmpeg；YouTube
                            视频自动附带英文字幕（优先 en-orig，缺失回退 en）与 zh-Hans 简体中文字幕；B 站视频自动附带
                            ai-zh AI 中文字幕（srt 会自动转换为单 cue vtt）；YouTube 视频自动附带下载视频简介与封面）
  -c, --use-cookies         从 Firefox 浏览器获取 cookies
  -f, --format-id=<value>   指定格式ID（跳过交互式选择）
  -k, --keep-audio          在下载视频的同时额外抽取一份 mp3 音频文件（用于语音识别等，需要 ffmpeg）
  -o, --output=<value>      输出基目录（在其下追加交互选择的 prefix，默认为配置文件中的 documentsDir）
      --output-dir=<value>  最终输出目录（指定后跳过交互式 prefix 选择，--json 模式必须使用此项）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载视频（支持交互式选择格式）

EXAMPLES
  $ vp dl video https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl video https://www.bilibili.com/video/BV1xx411c7mu -o ~/Downloads

  $ vp dl video https://www.youtube.com/watch?v=dQw4w9WgXcQ --format-id 22

  $ vp dl video https://www.youtube.com/watch?v=dQw4w9WgXcQ --best

  $ vp dl video https://www.youtube.com/watch?v=dQw4w9WgXcQ --best --keep-audio
```

_See code: [src/commands/dl/video.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/video.ts)_

## `vp dl vmeta URL`

获取视频元信息

```
USAGE
  $ vp dl vmeta URL [--json] [-c]

ARGUMENTS
  URL  视频链接

FLAGS
  -c, --use-cookies  从 Firefox 浏览器获取 cookies（用于访问需要登录的内容）

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  获取视频元信息

EXAMPLES
  $ vp dl vmeta https://www.youtube.com/watch?v=dQw4w9WgXcQ

  $ vp dl vmeta https://www.bilibili.com/video/BV1xx411c7mu

  $ vp dl vmeta https://www.youtube.com/watch?v=dQw4w9WgXcQ --use-cookies
```

_See code: [src/commands/dl/vmeta.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/dl/vmeta.ts)_

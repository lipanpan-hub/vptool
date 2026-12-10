`vp tk`
=======

下载 TikTok 视频评论（通过 TikHub 接口）

* [`vp tk cm INPUT`](#vp-tk-cm-input)
* [`vp tk comment INPUT`](#vp-tk-comment-input)
* [`vp tk get-video-comments INPUT`](#vp-tk-get-video-comments-input)

## `vp tk cm INPUT`

下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

```
USAGE
  $ vp tk cm INPUT [--json] [-n <value>] [--output-dir <value>] [-o <value>] [-p app-v3|web]

ARGUMENTS
  INPUT  TikTok 视频链接或分享文案

FLAGS
  -n, --max-comments=<value>  最多保留的评论条数(0 表示不限制)
  -o, --output=<value>        输出基目录(在其下追加交互选择的 prefix, 默认为配置文件中的 documentsPath)
  -p, --provider=<option>     指定评论接口(不指定则进入交互式选择菜单)
                              <options: app-v3|web>
      --output-dir=<value>    最终输出目录(指定后跳过交互式 prefix 选择, --json 模式必须使用此项)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

ALIASES
  $ vp tk cm
  $ vp tk comment

EXAMPLES
  $ vp tk cm https://www.tiktok.com/@user/video/7326156045968067873

  $ vp tk cm "7.43 复制打开TikTok https://vt.tiktok.com/xxxxxxx/ ..."

  $ vp tk cm https://www.tiktok.com/@user/video/7326156045968067873 --provider web
```

## `vp tk comment INPUT`

下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

```
USAGE
  $ vp tk comment INPUT [--json] [-n <value>] [--output-dir <value>] [-o <value>] [-p app-v3|web]

ARGUMENTS
  INPUT  TikTok 视频链接或分享文案

FLAGS
  -n, --max-comments=<value>  最多保留的评论条数(0 表示不限制)
  -o, --output=<value>        输出基目录(在其下追加交互选择的 prefix, 默认为配置文件中的 documentsPath)
  -p, --provider=<option>     指定评论接口(不指定则进入交互式选择菜单)
                              <options: app-v3|web>
      --output-dir=<value>    最终输出目录(指定后跳过交互式 prefix 选择, --json 模式必须使用此项)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

ALIASES
  $ vp tk cm
  $ vp tk comment

EXAMPLES
  $ vp tk comment https://www.tiktok.com/@user/video/7326156045968067873

  $ vp tk comment "7.43 复制打开TikTok https://vt.tiktok.com/xxxxxxx/ ..."

  $ vp tk comment https://www.tiktok.com/@user/video/7326156045968067873 --provider web
```

## `vp tk get-video-comments INPUT`

下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

```
USAGE
  $ vp tk get-video-comments INPUT [--json] [-n <value>] [--output-dir <value>] [-o <value>] [-p app-v3|web]

ARGUMENTS
  INPUT  TikTok 视频链接或分享文案

FLAGS
  -n, --max-comments=<value>  最多保留的评论条数(0 表示不限制)
  -o, --output=<value>        输出基目录(在其下追加交互选择的 prefix, 默认为配置文件中的 documentsPath)
  -p, --provider=<option>     指定评论接口(不指定则进入交互式选择菜单)
                              <options: app-v3|web>
      --output-dir=<value>    最终输出目录(指定后跳过交互式 prefix 选择, --json 模式必须使用此项)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  下载 TikTok 视频评论(通过 TikHub 接口), 保存为 JSON

ALIASES
  $ vp tk cm
  $ vp tk comment

EXAMPLES
  $ vp tk get-video-comments https://www.tiktok.com/@user/video/7326156045968067873

  $ vp tk get-video-comments "7.43 复制打开TikTok https://vt.tiktok.com/xxxxxxx/ ..."

  $ vp tk get-video-comments https://www.tiktok.com/@user/video/7326156045968067873 --provider web
```

_See code: [src/commands/tk/get-video-comments.ts](https://github.com/lipanpan-hub/vptool/blob/v0.0.6/src/commands/tk/get-video-comments.ts)_

---
name: vp-skill
description: "调用 vp（@lppx/vptool）命令行完成视频下载、抖音视频解析下载、微信公众号文章抓取、ffmpeg 音视频处理（无损抽音频、切割、切静音、probe）与 VTT 字幕整理（单行压缩、导出纯文本、按分段重打时间戳）。当用户要下载 YouTube/Bilibili/抖音视频、抓公众号文章、处理 mp4/mp3/vtt 文件，或提到 vp / vptool 命令时使用。"
---

# vp（@lppx/vptool）

`vp` 把 yt-dlp、ffmpeg、TikHub 接口和 VTT 字幕处理收敛成一组子命令。多数命令带交互式菜单，Agent 调用时必须显式传参跳过交互，否则进程会卡在等待输入。

## 调用前检查

- `vp --version` 确认已安装；未安装时 `npm install -g @lppx/vptool`（需 Node >= 18）。
- 每次运行 `vp` 都会先打印一行配置文件路径（init hook 输出），解析结果时忽略这一行。
- 涉及下载或 ffmpeg 的命令，先跑 `vp dl check`；缺二进制时跑 `vp dl check --update` 自动安装 yt-dlp 与 ffmpeg。
- `vp config show` 查看当前配置：`documentsPath`（所有下载的根目录）、`dlPrefix`、`TIKHUB_IO_TOKEN` 是否已填。

## JSON 模式（推荐 Agent 使用）

所有命令都支持 `--json`。开启后 stdout 只有一个 JSON 对象，不再有人话日志，也不会打印开头的配置文件路径那一行，可以直接 `ConvertFrom-Json` / `JSON.parse`。

成功：退出码 0。

```json
{"ok": true, "command": "dl:check", "durationMs": 1234, "data": {...}}
```

失败：退出码非 0，错误也写在 stdout。

```json
{"ok": false, "command": "bup:status", "durationMs": 56, "error": {"message": "...", "exitCode": 1}}
```

- `durationMs` 是命令本身的执行耗时（毫秒），不含 `vp` 进程启动时间，每次运行都不同，做断言或快照对比时要忽略。

- `data` 的结构因命令而异，字段是产物路径、解析结果、列表等（例如 `vtt zip` 返回 `{inputPath, outputPath}`，`fft probe` 返回 ffprobe 的 `{format, streams}`，`dl vmeta` 返回标题、时长、格式列表）。
- `--json` 下命令不会弹交互。缺少必要参数时直接返回 `ok:false`，message 里写明要补哪个参数，按提示补齐后重跑即可。这样就不用担心进程卡在等待输入。
- 下面几个命令必须交互，`--json` 下会直接报错：`dl` / `dl video`、`douyin fetch-one-video`（保存目录 prefix）、`fft video-split-copy`（起止时间）、`fft reencode-audio`（目标格式）、`dl cd`、`config edit`。
- `config show --json` 返回的 `content` 里 `TIKHUB_IO_TOKEN` 已脱敏成 `***`。
- 目标文件已存在时（`fft add-audio` / `extract-audio` / `trim-silence`），`--json` 下不会询问覆盖，直接报错，需先删除已存在的文件。
- `bup upload --json` 不提问，未传的 `tid`/`copyright`/`limit` 分别取 171 / 1 / 3，转载（`copyright=2`）必须带 `--source`；`--tidV2`（新版分区 id）可选，不传则不提交该字段，交互模式下首项"默认(不设置)"跳过。
- 子进程或下载进度条的输出会改写到 stderr，不影响 stdout 的 JSON。
- 写错命令名时 oclif 会出 "Did you mean" 提示，那不是 JSON，退出码 127。

## 交互式提示与规避方法

（不用 `--json` 时才需要看这一节。）

Agent 的终端不是 TTY，交互提示无法可靠应答。已验证：在 pwsh 里用管道给 prompts 喂输入，会带上 BOM 字符、第二个提示会挂起，所以不要用 `"..." | vp ...` 的方式应答。

会触发交互的场景和规避方法：

- 省略文件参数（`fft *`、`vtt *`）：会扫描当前目录弹出选择菜单。一律传入文件路径。
- `dl` / `dl video` 未传 `--best` 或 `--format-id`：会弹出格式选择。传 `--best` 或先用 `vp dl vmeta` 查到格式 ID 再传 `-f`。
- `douyin fetch-one-video` 未传 `--provider`：会弹出接口菜单。传 `-p <id>`。
- `wechat mp dl` 未传 `--provider`：接口多于一个时弹菜单。传 `-p tikhub-h5`。
- TikHub Token 缺失（`douyin`、`wechat`）：会弹出密码输入。先用 `vp config show` 确认 `TIKHUB_IO_TOKEN` 已配置，缺失时请用户自己执行 `vp config edit` 填写，不要替用户处理 token 明文。
- 输出文件已存在（`fft extract-audio`、`fft trim-silence`）：会询问是否覆盖。执行前先检查目标文件，存在时先征得用户同意再删除。
- 无法规避，必须交给用户在自己的终端执行的命令：
  - `vp dl` / `vp dl video` / `vp douyin fetch-one-video`：下载前一定会弹出保存目录 prefix 选择菜单，目前没有对应的参数。
  - `vp fft video-split-copy`：起止时间只能交互输入。
  - `vp dl cd`（会开子 shell）、`vp config edit`（TUI/外部编辑器）。
  - 把完整命令发给用户，由用户执行后再继续。

## 命令速查

### 视频下载 `vp dl`（yt-dlp）

- `vp dl <URL>` 等同 `vp dl video <URL>`
  - `-b, --best`：最优视频+最优音频合并，跳过格式选择；YouTube 视频还会附带英文自动字幕（en-orig 优先，缺失回退 en）、zh-Hans 简体中文自动字幕、简介与封面；B 站视频会附带 ai-zh AI 中文字幕（srt，视频没有时 yt-dlp 只提示不报错；下载到后自动转换出同名 `.ai-zh.vtt` 单 cue 版本，保留原 srt）；某个字幕下载失败（如机翻 zh-Hans 遇 HTTP 429）不会中断视频下载，之后按下面的规则补下
  - `-f, --format-id <id>`：指定格式 ID
  - `-o, --output <dir>`：覆盖输出根目录（默认 `documentsPath`）
  - `-k, --keep-audio`：额外抽一份 mp3，默认开启
  - `-c, --use-cookies`：从 Firefox 读 cookies，默认开启（没有 `--no-` 形式，无法关闭）
  - YouTube 自动字幕必须下载完整：视频下载完后会检查字幕，缺失的语言（多为字幕请求 429）每 20 秒补下一次，最多 3 次，仍缺失则报错退出（`ok:false`，message 列出缺失语言；视频、mp3、简介、封面已保存），稍后重跑同一命令即可（已存在的视频不会重复下载）
  - YouTube 限流（429/403）时元信息会缺少频道名：命令会每 30 秒重试一次，最多 3 次，仍缺失则报错退出（`ok:false`，message 含"频道名"），不会生成 `NA` 目录；遇到时稍后重跑即可
  - 产物：`<output>/<prefix>/<站点域名>/<视频标题>.<ext>`
- `vp dl sub <URL>`：只下载字幕（含 YouTube 自动生成字幕），vtt 优先
  - `-l, --lang <codes>`：语言代码，逗号分隔（如 `en,zh-Hans`），省略时弹出多选菜单
  - `--no-auto`：只下载人工字幕；默认包含自动字幕，同一语言两种都有时 yt-dlp 优先取人工字幕
  - `-o, --output <dir>`：输出目录，默认是执行命令时的当前目录（不走 `documentsPath`，也不选 prefix）
  - `-c, --use-cookies`：默认开启
  - 产物：`<output>/<视频标题>.<lang>.vtt`，每个文件打印一行 `✓ 已保存: <路径>`；语言不存在时只打印警告，不报错
  - 传了 `-l` 就没有交互，Agent 可以直接执行。不知道有哪些语言时，把不带 `-l` 的命令交给用户执行
- `vp dl vmeta <URL>`：只看标题、时长、可用格式，不下载，无交互，适合 Agent 直接调用。
- `vp dl check [-u]`：检查 yt-dlp/ffmpeg 路径与版本，`-u` 下载缺失的二进制。
- `vp dl updatebin`：升级 yt-dlp。下载报错（站点接口变化）时先跑它再重试。
- `vp dl list [-p]`：递归列出 `documentsPath` 下的文件，`-p` 输出完整路径。找下载产物时用它。
- `vp dl open`：用系统文件管理器打开 `documentsPath`。

### 抖音 `vp douyin`

- `vp douyin fetch-one-video <链接或整段分享文案>`（别名 `vp dy fov`）
  - `-p, --provider`：`app-v1` / `app-v2` / `app-v3` / `app-share` / `web-share` / `web-v2` / `web-v1`
  - `-o, --output <dir>`、`-k, --keep-audio`（默认开启）
  - 产物：`<output>/<prefix>/douyin.com/<视频名>/<视频名>.mp4`
  - 某个 provider 失败时换一个重试；`app-v3` 可绕过版权限制，`web-share` 画质更高。

### 微信公众号 `vp wechat mp`

- `vp wechat mp dl <URL>`（别名 `vp wx mp dl` / `vp mp dl`）
  - `-p, --provider`：`tikhub-h5`（字段最全，推荐）/ `tikhub`（更快）
  - `-o, --output <dir>`：覆盖根目录
  - 产物：`<output>/1111微信公众号/<公众号昵称>/<YYYY-MM-DD 标题>.txt`，路径在输出的 `✅ 文章已保存:` 行
- `vp wechat mp opendir`（别名 `vp mp open`）：打开文章目录。

### ffmpeg 处理 `vp fft`

所有命令都在源文件旁生成产物，不修改源文件。

- `vp fft extract-audio <video.mp4>`（`vp fft ea`）：无损抽出音频流，生成同名 `.m4a`。
- `vp fft probe <media>`（`vp fft pb`）：打印 ffprobe 信息（时长、编码、码率、流信息），无副作用。
- `vp fft trim-silence <audio>`（`vp fft ts`）：切掉静音，只保留说话部分，生成 `<名称>.trimmed.<ext>`。仅支持纯音频（mp3/m4a/aac/wav/flac/ogg/opus/wma）。
  - `--threshold`：静音阈值，默认 `-30dB`（只写数字时自动补 dB）
  - `--min-silence`：最短静音秒数，默认 `0.5`
  - `--padding`：语音首尾保留秒数，默认 `0.1`
  - 负数参数用等号写法：`--threshold=-40dB`
- `vp fft burn-subtitle <video> <sub.vtt>`（`vp fft bs`）：把字幕烧成硬字幕，视频重编码（优先 NVENC），只保留首条音轨。默认产物 `<名称>.burned.<ext>`，webm 源改为 `<名称>.burned.mkv`；`-o` 指定输出，`-f` 跳过覆盖确认（`--json` 下输出已存在必须加 `-f`）。
- `vp fft add-audio <video> <audio>`（`vp fft aa`）：把新音轨合并进视频并设为默认，源视频改名为 `.old` 备份。传 `--subtitle-zh/--subtitle-en` 时合并后再烧录字幕，结果只保留新音轨，webm 源的最终产物是同名 `.mkv`（原 `.webm` 合并结果被替换掉），以 `--json` 返回的 `outputPath` 为准。
- `vp fft video-split-copy <video>`（`vp fft vsc`）：无损切割（`-c copy` 不重编码）。默认交互式逐段录入起止时间，每段切完询问是否继续；产物在同目录按序号命名 `<名称>_01.<ext>`、`_02.<ext>`…。也可用 `--start <起> --end <止>` 直接切单段（`--json` 模式必须用这种写法）。

### VTT 字幕 `vp vtt`

- `vp vtt zip <file.vtt>`：导出纯文本（每条字幕一行），生成 `<名称>.txt`，用于人工重新分段。
- `vp vtt zip <file.vtt> -z`：压成单行 cue，去掉 `<v ...>` 说话人标记并保留逐词时间戳，生成 `<名称>.zip.vtt`。
- `vp vtt restamp <file.zip.vtt> <seg.txt>`：用逐词时间戳 VTT 给重新分段的文本打时间戳，每段一个 cue，生成 `<seg>.restamp.vtt`。
  - 注意：默认会删除输入的 txt，想保留必须加 `-k`。除非用户明确不要原文本，否则一律加 `-k`。
- 两个命令都支持 `-o <path>` 指定输出路径，成功时输出 `已生成: <路径>`。

### 配置 `vp config`

- `vp config show`（`vp cf ls`）：打印配置文件路径和原始 YAML。输出里有 `TIKHUB_IO_TOKEN` 明文，转述给用户时只说明是否已配置，不要复述 token 值。
- `vp config edit`：交互式编辑，交给用户执行。
- 配置文件位置：Windows `%LOCALAPPDATA%\vptool\config.yml`，macOS/Linux `~/.config/vptool/config.yml`。

## 典型流程

字幕整理（全部可由 Agent 执行）：

```bash
vp vtt zip raw.vtt -z                        # 得到 raw.zip.vtt（逐词时间戳）
vp vtt zip raw.vtt                           # 得到 raw.txt，交给人工或 AI 重新分段
vp vtt restamp raw.zip.vtt raw.txt -k        # 得到 raw.restamp.vtt
```

音频预处理（用于语音识别）：

```bash
vp fft probe input.mp4
vp fft extract-audio input.mp4               # 得到 input.m4a
vp fft trim-silence input.m4a --threshold=-35dB
```

视频下载：先由 Agent 跑 `vp dl vmeta <URL>` 确认可解析并挑好格式，再把 `vp dl <URL> --best`（或 `-f <id>`）交给用户执行，用户完成后用 `vp dl list -p` 定位产物。

## 排错

- 调试日志：设置环境变量 `SPIDER_LOG_LEVEL=debug` 后重跑（pwsh：`$env:SPIDER_LOG_LEVEL='debug'; vp ...`）。日志文件在配置目录的 `logs/app.<日期>.log`。
- yt-dlp 下载或解析失败：先 `vp dl updatebin`，登录内容需要 Firefox 已登录对应站点。
- 找不到 ffmpeg/yt-dlp：`vp dl check --update`。
- 命令拼错时 oclif 会给出相近命令提示；查看某个命令完整参数用 `vp <topic> <command> --help`。

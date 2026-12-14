# Agent 通用经验总结

本文档记录跨项目可复用的通用经验（思维方式、环境知识、工具使用），避免重复犯错。

- 事实判断: 不要用单一样本归纳普适结论
- 需求里的"压缩/合并"等模糊动词必须先确认粒度
- Powershell 环境用 & 串联命令会被当成后台 job 要分多次调用工具，或用 ; 分隔，绝不用 & 进行分割 
- execute_pwsh 传多行命令时只执行了第一行；多步逻辑写成 testmp/*.ps1 再调用。`pwsh -File x.ps1 -Only 'a','b'` 不会绑定成数组，要在当前会话用 `.\x.ps1 -Only @('a','b')`。

## 性能测速前先确认机器空闲

- 测速前先查 `Get-Counter '\Process(*)\% Processor Time'` 和 `Get-CimInstance Win32_Process -Filter "Name='ffmpeg.exe'"`。曾因用户后台正跑两个 4K 烧录任务、CPU 已 100%，导致整轮测速作废。
- 用户正在跑的任务不能杀，只能等它结束或和用户约定测速时间。

## 字幕烧录(fft burn-subtitle / add-audio)的编码结论

- 本机 RTX 2070 的 NVENC/NVDEC 不支持 AV1。webm 源默认改存 mkv 走 `hevc_nvenc -preset p4 -cq 23`(用户体积优先)：4K 实测 VMAF 与原 SVT-AV1 crf35 持平或更高，速度约 3 倍；`h264_nvenc p1` 再快约 25%，但体积大 18-42%。
- 判断是否真的用了 NVENC 要看 `ffprobe -show_entries stream_tags=encoder`，回退到软件编码时 codec_name 看不出区别。曾因 NVENC 探测输入 128x128 低于最小尺寸，有显卡也一直回退到 libx264。
- 复现测试：`npm run build` 后运行 `node testmp/nvenc-detect.test.mjs`(依赖本机显卡，所以没放进 test/)。

## 临时文件与产物的清理

- 临时验证脚本(如 testmp/ 下的)和测试产生的下载/输出文件，任务结束后都要清理，不能只发删除命令就认为完成。
- 清理后必须用 list_directory 递归核实，不能只按单一扩展名删(如只删 *.srt 会漏掉 bug 误建的同名目录)。
- 删除文件优先用 delete_file 工具；删目录用 Remove-Item -LiteralPath ... -Recurse，并再次列目录确认。
- `Remove-Item ... -Recurse -Force` 删目录会被 Kiro 安全策略拦截，不能绕过；临时目录无法删除时如实告诉用户手动删。
- 并行派子 Agent 改代码时，不要让它们共用 testmp 目录，也别让它们清理该目录（曾因 `Remove-Item` 误删整个目录）；临时文件由主 Agent 统一清理。


## semanticRename 之后必须手动验证覆盖范围

- `semanticRename` 可能遗漏根目录下的配置文件（如 `*.config.ts`），因为它们不一定在语言服务器的索引范围内。
- 重命名后必须用 `grep_search` 搜索旧符号名，确认无遗漏，再用 `getDiagnostics` 检查受影响文件。

## smartRelocate 不更新文件内部的相对路径

- `smartRelocate` 只更新其他文件的 import 路径，**不会**更新被移动文件内部的 `resolve()`、`join()` 等路径计算。
- 移动文件后必须手动检查文件内部所有 `../` 相对路径，必要时运行 `npm run typecheck` 验证。

## 删除功能时要同步清理 package.json scripts

- 删除某个命令或功能时，除了删源码，还要检查 `package.json` 中有无对应的 npm scripts 需要一并删除。



## 为 CLI 编写 agent skill 时以源码为准

- README/docs 可能落后于代码（如 README 未列出 `fft probe/trim-silence/video-split-copy`），flag 默认值、产物路径、是否弹交互都要读 `src/commands` 与 `src/lib` 确认。
- 重点标出哪些命令会触发交互提示、用什么参数跳过、哪些无法跳过必须交给用户执行；Agent 终端不是 TTY，不能靠管道应答提示。

## 本项目实测 CLI 的方法

- `node bin/dev.js ...` 直接运行会报 `Cannot find module '...base-command.js'` 或 "Did you mean ..." 找不到命令，因为 shebang 里的 `--loader ts-node/esm` 在 `node bin/dev.js` 下不生效。要实测先 `npm run build`，再用 `node bin/run.js <命令> --json`。
- 实测 JSON 模式用 `testmp/json-smoke.ps1 -Cases 'dl check --json','vtt zip x.vtt --json'`（逐个用例输出退出码、stdout 是否合法 JSON、前 400 字符），stderr 被丢弃，stdout 必须是纯 JSON。
- `--json` 模式会屏蔽 `this.log` 的日志，下载类命令排查时看不到 yt-dlp 输出。需要日志就在 testmp 写个 .mjs 直接 import `dist/lib/...` 的函数，传 `{log: console.error}` 作为 logger 运行。
- 新增/改命令后要同步改 `skills/vp-skill/SKILL.md`。所有命令统一继承 `BaseCommand`，`run()` 必须返回对象；交互点先调 `rejectInteractionInJsonMode(hint)`，必须交互的命令调 `rejectInteractiveOnlyInJsonMode(reason)`。

## 解析第三方库输出前先实测一次

- 封装库可能改掉底层 CLI 的输出格式（如 ytdlp-nodejs 注入 `--progress-template`），按原生 CLI 的日志格式写正则会静默失效。先跑一次真实命令确认输出，再决定从哪里取数据。

## YouTube 下载报格式不可用时先升级 yt-dlp

- 报 `Requested format is not available` 时先直接跑 `node_modules\ytdlp-nodejs\bin\yt-dlp.exe -J <url>` 看 stderr。出现 `n challenge solving failed` 时说明 yt-dlp 版本过旧，不是代码 bug。
- 升级用 `node bin/run.js dl updatebin`。`dl check --update` 在文件已存在时直接跳过，不会升级。

## 下载功能改动后要按站点逐个实测

- 曾为解决 YouTube 限流引入 `--load-info-json` 复用元信息，只测了 YouTube，导致 B 站 `--best` 静默丢失 ai-zh 字幕（B 站字幕只在带 `--write-subs` 提取时才进 info）。改下载链路后 YouTube 与 B 站都要跑一次 `node bin/run.js dl <url> --best --output-dir testmp/xxx --json` 并检查产物。

## YouTube 报 "Did not get any data blocks" 先查字幕

- 这是字幕地址(timedtext)返回空内容触发的 DownloadError, 不是视频流问题。`--ignore-errors` 对它无效, yt-dlp 会放弃整个视频, 表现为"没有任何下载进度就失败"。
- 定位: 只跑 `yt-dlp --skip-download --write-auto-subs --sub-langs en-orig <url>`, 换其他视频(如 jNQXAC9IVRw)对比。曾遇到某视频 en/en-orig/zh-Hans 全部为空, 是 YouTube 侧数据问题。
- 对策: 自动字幕不放进主下载, 视频下完后由 `ensureAutoSubtitles` 单独补下, 字幕失败不影响视频/mp3/简介/封面。

## 输出路径让 yt-dlp 自己算, 不要在 TS 里重复实现

- yt-dlp 在 Windows 上会把路径段结尾的空格/点替换为 `#`, 非法字符替换为全角字符(`:`→`：`, `?`→`？`), 在 TS 里模仿容易和视频下载的目录对不上。
- 需要拿到成品路径时用 `--print-to-file filename <临时文件>` 配合 `-o` 模板读回; `--dump-single-json` 的 JSON 里没有 `filename`/`_filename`。模板和零宽字符参数统一放在 `src/lib/dl/output-template.ts`。
- ytdlp-nodejs 的 `extractorArgs: {youtube: [a, b]}` 用空格拼接数组元素(`youtube:a b`), yt-dlp 要求分号, 所以必须合并成单个元素 `['a;b']`。否则 `max_comments` 失效, 会无限抓取评论(表现为进程挂住, stderr 出现 "comments looping")。
- `ytdlp.execAsync` 超时后 yt-dlp 子进程可能残留, 测试后要用 `Get-CimInstance Win32_Process -Filter "Name='yt-dlp.exe'"` 查看并清理, 清理前先确认不是用户自己的下载任务。

## YouTube 评论抓取中途 HTTP 403 要加请求间隔

- 现象: 视频能下载, `dl comments` 报 `Unable to download API page: HTTP Error 403`, 而 `-n 5` 能成功。原因是评论翻页和拉取回复线程的请求过密被限流, yt-dlp 遇到 403 会放弃整个抓取, 已抓到的评论也不保留。
- 定位: 用 `yt-dlp -v --write-comments ...` 看最后一行 `Downloading comment API JSON ...` 停在哪里。注意 403 不代表抓满了 `max_comments`, 视频本身可能只有一百多条。
- 对策: 对 YouTube 加 `--sleep-requests 1`(`buildThrottleArgs`)。同一视频实测 0.2 秒必失败, 0.5 秒与 1 秒各成功 2 次。不抓回复(`max_comments=N,all,0`)也能过, 但评论数会少一半以上。

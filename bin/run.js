#!/usr/bin/env node

// Windows 下 @oclif/core 的 Config.load 会调用 getShell(): 用 execSync 冷启动一个
// PowerShell 去 Get-CimInstance 查父进程名来判断当前 shell, 单次固定开销约 700ms,
// 是本 CLI 启动耗时的大头之一。getShell() 首行优先读 SHELL 环境变量, 非空即短路;
// 这里兜底设为 pwsh.exe, 与探测结果一致, 仅在 SHELL 未设置时生效(git-bash 等环境不受影响)。
if (process.platform === 'win32' && !process.env.SHELL) {
  process.env.SHELL = 'pwsh.exe'
}

import {execute} from '@oclif/core'
import {Exit} from '@oclif/core/handle'

// 规避 Node 24 在 Windows 上的退出崩溃:
// 进程发起过 fetch(undici) 后再调用 process.exit(), 会触发 libuv 断言
// "Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)", 退出码被破坏成
// 0xC0000409(即 3221226505), 使脚本与 CI 无法识别命令失败。
// oclif 的 Exit 本就是为替换 process.exit 而抽象出来的, 这里改为只记录退出码,
// 让进程在事件循环清空后自然退出, 退出码与错误输出均保持原有语义。
Exit.exit = (exitCode = 0) => {
  process.exitCode = exitCode
}

await execute({dir: import.meta.url})

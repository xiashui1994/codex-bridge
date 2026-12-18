# Codex Bridge（Codex Bridge）

在 **Antigravity** 对话中直接派单给本机或远端 **Codex CLI**，在侧边栏「Codex 任务」面板实时查看执行命令、输出、Diff 与依赖进度，并在 **Codex 桌面端** 同步保留原生会话记录（`反重力派出_MM_DD_HH_主题`）。

> 本仓库基于 [CraneBW/codex-relay](https://github.com/CraneBW/codex-relay) 精简与定制，重点适配自定义模型供应商与本地构建工作流。

---

## 本仓库主要改动

1. **放开模型白名单限制**
   - 移除 `src/models.mjs`、`src/tool-specs.mjs`、`src/server.mjs`、`src/templates.mjs` 中的固定模型枚举校验，支持任意自定义模型名直通。
2. **自动跟随本机 Codex 默认模型**
   - 在 `src/supervisor/dispatch.mjs` 中，派单未显式指定 `model`（且非 `persistent` 模式）时，自动读取 `$CODEX_HOME/config.toml`（默认 `~/.codex/config.toml`）中的 `model = "..."` 配置；读取不到时回落到内置默认值。
   - 切换第三方网关或自定义模型后无需重新编译插件即可同步生效。
3. **精简仓库与忽略构建产物**
   - 将 `dist/` 加入 `.gitignore` 且不再提交编译产物；清理了多余的演示截图与内部文档，使用前通过 `npm run build` 生成本地 `dist/`。

---

## 环境要求

- Linux / macOS
- **Node.js >= 22.13.0**
- 已安装并配置好可用的 **Codex CLI**
- **Antigravity** 桌面应用

---

## 构建与安装

### 1. 构建并安装 Antigravity 插件

```sh
npm install
npm run build
node scripts/install.mjs
```

安装器会自动备份 `~/.gemini/config/config.json`，并将插件与侧边栏面板安装到 `~/.gemini/config/plugins/codex-bridge/`。安装完成后**重启 Antigravity** 生效，可在右侧栏 **＋ → 插件 → Codex 任务** 打开面板。

如需卸载回滚：

```sh
node scripts/install.mjs --rollback
```

> 注意：执行安装或回滚时请先完全退出 Antigravity，避免后台 `worker.lock.sqlite` 占用导致失败。

### 2. macOS Codex 桌面端桥接（可选）

如果希望在官方 Codex 桌面端（`/Applications/ChatGPT.app`）中实时接入与唤醒：

```sh
app=/Applications/ChatGPT.app
node scripts/install-codex-desktop.mjs --panel --macos-app "$app" \
  --codex "$app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
```

安装后会生成 `~/Applications/Codex Bridge.app` 启动入口与用户级 LaunchAgent，并自动备份 `~/.codex/config.toml`。

---

## 常用工具与诊断

- **派单执行**：`relay_dispatch`（支持 `mode: 'read' | 'write'`、`worktree: true`、自定义 `model`、SSH `host` 等）
- **查看与审核**：`relay_inspect`（核对命令输出、Diff、完整讨论回复）
- **控制与验收**：`relay_control`（`accept`、`resume`、`steer`、`cancel` 等）
- **只读讨论**：`relay_discuss`
- **环境诊断**：

```sh
npm run doctor
npm run check:dist
```

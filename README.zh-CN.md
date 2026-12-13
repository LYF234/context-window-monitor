[English](README.md) | [简体中文](README.zh-CN.md)

# Context Window Monitor（上下文与缓存监控插件）

一个轻量、只读的 **Antigravity MCP App** 插件，用于在 Antigravity App 内部直接查看当前会话的 **上下文窗口占用**、**Token 消耗构成**、**模型 Prompt Cache 命中率** 以及 **最大上下文消耗条目**。

---

## 核心功能

- **实时上下文水位与健康度评估**
  - 基于最近一轮 `PLANNER_RESPONSE` 的 `cache_read_tokens + input_tokens + output_tokens` 统计当前工作上下文大小，支持切换窗口上限（`Auto`、`128K`、`200K`、`256K`、`1M`）。
  - 自动显示上下文健康标签（`水位充裕` / `水位适中` / `偏高 · 建议 /compact`）、每轮平均增长速率与预计剩余轮数，并提供分段进度条与 100 格占位网格。
- **Prompt Cache 命中率与诊断**
  - 展示本轮缓存命中率、会话累计缓存命中率与累计从缓存读取的 Token 数量。
  - 自动检测会话中的 `cache_miss`（缓存意外重置）与 `model_switch`（中途切换模型）事件。
- **会话活跃度与思考量估算**
  - 统计用户提问次数、总工具调用次数、平均每轮工具数、会话总历时与思考 Token 估算（`~thinkingChars/4`）。
- **五栏明细检查器**
  - **逐轮明细（Per-Turn Telemetry）**：内置上下文总量与缓存命中 SVG 趋势折线图，并按步骤展示时间、模型、Cache Read、Fresh Input、Output、缓存命中率及调用工具。
  - **最大上下文条目（Largest Consumers）**：按字符数与估算 Token（`~chars/4`）排序，快速定位占用上下文最多的用户输入或工具输出片段。
  - **分模型统计（Models）**：按模型汇总调用次数、新输入、缓存读取、输出与命中率。
  - **工具调用统计（Tool Calls）**：统计当前会话各工具的调用频次分布。
  - **全部会话（All Sessions）**：汇总最近本地所有会话的总调用次数与综合缓存命中率，支持一键切换查看任意会话。
- **中英双语切换（`中文` / `EN`）与一键复制**
  - 顶部支持一键切换简体中文/英文界面（首次自动跟随宿主语言，并将偏好持久化保存在本地 `plugin_data`），支持一键复制会话统计摘要。
- **多会话切换与自动刷新**
  - 支持在本地历史会话间下拉切换，并支持手动刷新或开启 3 秒自动刷新（`Auto 3s`）。
- **多入口原生集成**
  - **右侧辅助面板（`aux_pane`）**：点击右侧面板顶部 **`+`** 菜单，选择 **Context Monitor**。
  - **左侧全局边栏（`global`）**：从左侧边栏全屏打开 **Context Monitor**。
  - **对话内触发**：输入 `/context-monitor` 或让 Agent 打开监控面板。

---

## 隐私与数据来源

本插件完全在**本地只读运行**，**不向任何外部服务器发送数据**：

- 读取本地会话记录：`~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`。
- 当运行环境中存在 `ANTIGRAVITY_LS_ADDRESS` 和 `ANTIGRAVITY_CSRF_TOKEN` 时，调用本地语言服务 `ConversationService/ListConversations` 获取会话标题和运行状态。

> **范围说明**：本插件解析本地会话日志 `transcript.jsonl`，重点展示**单会话维度的 Token 用量、上下文占用与模型缓存命中情况**；账号维度的 5 小时 / 周配额余量请继续在 Antigravity App 的 **Settings -> Models** 中查看。

---

## 下载与安装（暂未上架官方插件市场，可直接从 GitHub 安装）

> **提示**：本插件目前尚未提交上架 Antigravity 官方插件市场（Agent Marketplace），你可以通过下面任意一种方式从 GitHub 直接下载安装到本地使用。

仓库中的 `dist/` 目录已包含打包好的单文件产物（`dist/server.cjs` 与 `dist/app.html`），只需本机已安装 **Node.js >= 20** 即可直接运行，**无需执行 `npm install` 或手动编译**。

### 方式一：使用 Git 克隆（推荐）

直接将本仓库克隆到 Antigravity 的全局插件目录：

- **Windows (PowerShell)**：
  ```powershell
  git clone https://github.com/LYF234/context-window-monitor.git "$env:USERPROFILE\.gemini\config\plugins\context-window-monitor"
  ```
- **macOS / Linux**：
  ```bash
  git clone https://github.com/LYF234/context-window-monitor.git "$HOME/.gemini/config/plugins/context-window-monitor"
  ```

### 方式二：网页下载 ZIP 安装（无需安装 Git）

1. 打开仓库页面 [https://github.com/LYF234/context-window-monitor](https://github.com/LYF234/context-window-monitor)，点击右上角 **Code -> Download ZIP** 下载压缩包。
2. 解压后，将文件夹名称从 `context-window-monitor-main` 重命名为 `context-window-monitor`。
3. 将整个文件夹移动到 Antigravity 全局插件目录中：
   - **Windows**：`%USERPROFILE%\.gemini\config\plugins\context-window-monitor`（即 `C:\Users\<你的用户名>\.gemini\config\plugins\context-window-monitor`）
   - **macOS / Linux**：`~/.gemini/config/plugins/context-window-monitor`
4. 确保 `plugin.json` 直接位于 `.../plugins/context-window-monitor/plugin.json`（不要多嵌套一层同名文件夹）。

### 方式三：通过 Antigravity CLI 安装

```bash
agy plugin install https://github.com/LYF234/context-window-monitor
```

放置完成后 Antigravity 会自动发现并加载该插件，无需重启；你也可以在 App 左侧 **Customizations（自定义）** 中确认插件已启用。

---

## 使用方法

1. 在 **Antigravity App** 右侧辅助面板点击 **`+`** -> 选择 **Context Monitor**，或从左侧导航栏直接打开全屏视图。
2. 在对话中输入 `/context-monitor` 或让助手“打开上下文与缓存监控面板”，即可在对话中内嵌渲染面板并输出关键指标摘要。

---

## 二次开发与构建

如果你修改了 `src/server.mjs` 或 `ui/app.ts`，请重新打包 `dist/server.cjs` 和 `dist/app.html`：

```bash
npm install
npm run build
```

目录结构说明：

```text
context-window-monitor/
├── assets/
│   └── logo.svg
├── dist/
│   ├── app.html             # 单文件打包后的 MCP App 前端页面
│   └── server.cjs           # 独立打包后的 Node.js MCP Server（零运行时依赖）
├── skills/
│   └── context-monitor/
│       └── SKILL.md
├── src/
│   └── server.mjs           # MCP Server 源码
├── ui/
│   └── app.ts               # 交互界面源码（@modelcontextprotocol/ext-apps）
├── build.mjs                # esbuild 打包脚本（同时构建 UI 与 Server）
├── mcp_config.json
├── plugin.json
├── package.json
├── README.md
├── README.zh-CN.md
└── LICENSE
```

---

## 发布到插件市场前检查清单

在推送到 GitHub 或提交至 Antigravity Agent Marketplace 前，请完成以下步骤：

1. 如需 Fork 二次发布，请更新 `plugin.json`、`LICENSE`、`README.md` 和 `README.zh-CN.md` 中的仓库地址与作者信息。
2. 运行 `npm run build`，确保 `dist/server.cjs` 与 `dist/app.html` 为最新构建产物。
3. 使用 Antigravity CLI 执行严格校验，确保无报错和警告：
   ```bash
   agy plugin validate --strict .
   ```
4. 前往 [Antigravity 官方文档](https://antigravity.google) 中的插件提交入口（Partner Intake Form）提交仓库审核。

---

## 开源协议

[MIT](LICENSE)

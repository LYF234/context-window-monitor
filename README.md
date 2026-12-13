[English](README.md) | [简体中文](README.zh-CN.md)

# Context Window Monitor

A lightweight, read-only **Antigravity MCP App** plugin for inspecting **context window occupancy**, **token breakdown**, **prompt cache hit rates**, and **top context consumers** directly inside the Antigravity App.

---

## Features

- **Active Working Memory & Health Gauge**
  - Displays the latest turn's `cache_read_tokens + input_tokens + output_tokens` against selectable context ceilings (`Auto`, `128K`, `200K`, `256K`, `1M`).
  - Shows a health badge (`Healthy` / `Moderate` / `High · Consider /compact`), average context growth per turn, estimated remaining turns, a segmented progress bar, and a 100-cell occupancy grid.
- **Prompt Cache Analytics & Diagnostics**
  - Latest-turn cache hit rate and session-wide cumulative cache savings.
  - Detects unexpected `cache_miss` resets and mid-session `model_switch` events.
- **Session Activity & Thinking Estimates**
  - Tracks prompt count, total tool calls, tools-per-prompt ratio, session duration, and estimated thinking tokens (`~thinkingChars/4`).
- **Five-Tab Detailed Inspector**
  - **Per-Turn Telemetry**: Inline SVG trend chart (`Prompt Context` vs `Cache Read`) plus step index, timestamp, model, cache read, fresh input, output, cache hit %, and tool calls.
  - **Largest Consumers**: Ranks the largest `USER_INPUT` and `TOOL_OUTPUT` entries by character count and estimated tokens (`~chars/4`).
  - **Models**: Per-model call count, fresh input, cache read, output, and cache hit rate.
  - **Tool Calls**: Summarizes tool invocation frequency across the conversation.
  - **All Sessions**: Cross-session summary across recent local conversations with one-click switching.
- **Bilingual UI (`中文` / `EN`) & One-Click Copy**
  - Switch between Simplified Chinese and English right in the toolbar (auto-detects host locale and persists preference locally in `plugin_data`), plus one-click **Copy** for sharing a concise text summary.
- **Multi-Session Switcher & Auto-Refresh**
  - Switch between recent local conversations and optionally toggle 3-second auto-refresh.
- **Multiple Antigravity Surfaces**
  - **Side Pane (`aux_pane`)**: Open from the side pane **`+`** menu (`Context Monitor`).
  - **Sidebar (`global`)**: Open full-page from the left sidebar (`Context Monitor`).
  - **Inline Chat**: Invoke `/context-monitor` or ask the agent to open the monitor.

---

## Privacy & Data Sources

This plugin runs **100% locally** and makes **zero external network requests**:

- Reads local session transcripts at `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`.
- Optionally queries the local Antigravity Language Server (`ConversationService/ListConversations`) using `ANTIGRAVITY_LS_ADDRESS` and `ANTIGRAVITY_CSRF_TOKEN` when provided in the process environment to resolve conversation titles and run states.

> **Scope Note**: Because this plugin reads local conversation transcripts rather than account billing APIs, it reports per-conversation token usage, context fill, and prompt cache hit rates. Account-level 5-hour or weekly plan quotas remain visible in **Settings -> Models**.

---

## Installation (Not Yet on Marketplace — Install from GitHub)

> **Note**: This plugin is not yet listed on the official Antigravity Agent Marketplace. You can download and install it directly from GitHub using any of the options below.

The `dist/` directory already includes prebuilt, self-contained artifacts (`dist/server.cjs` and `dist/app.html`), so you only need **Node.js >= 20** — **no `npm install` or build step required**.

### Option 1: Git Clone (Recommended)

Clone this repository directly into your global Antigravity plugins directory:

- **Windows (PowerShell)**:
  ```powershell
  git clone https://github.com/LYF234/context-window-monitor.git "$env:USERPROFILE\.gemini\config\plugins\context-window-monitor"
  ```
- **macOS / Linux**:
  ```bash
  git clone https://github.com/LYF234/context-window-monitor.git "$HOME/.gemini/config/plugins/context-window-monitor"
  ```

### Option 2: Download ZIP (No Git Required)

1. Click **Code -> Download ZIP** on [https://github.com/LYF234/context-window-monitor](https://github.com/LYF234/context-window-monitor).
2. Extract the archive and rename the extracted folder from `context-window-monitor-main` to `context-window-monitor`.
3. Move that folder into your global plugins directory:
   - **Windows**: `%USERPROFILE%\.gemini\config\plugins\context-window-monitor`
   - **macOS / Linux**: `~/.gemini/config/plugins/context-window-monitor`
4. Make sure `plugin.json` sits directly inside `.../plugins/context-window-monitor/plugin.json` (avoid nesting an extra folder).

### Option 3: Install via Antigravity CLI

```bash
agy plugin install https://github.com/LYF234/context-window-monitor
```

Antigravity discovers the plugin automatically without restarting. You can also check or toggle it under **Customizations -> Installed** in the app.

---

## Usage

1. In **Antigravity App**, click **`+`** in the auxiliary (side) pane and choose **Context Monitor**, or open **Context Monitor** from the left sidebar.
2. Or type `/context-monitor` in chat to render the interactive monitor inline and receive a concise text summary.

---

## Development & Building

If you modify `src/server.mjs` or `ui/app.ts`, rebuild `dist/server.cjs` and `dist/app.html`:

```bash
npm install
npm run build
```

Project layout:

```text
context-window-monitor/
├── assets/
│   └── logo.svg
├── dist/
│   ├── app.html             # Single-file MCP App UI bundle
│   └── server.cjs           # Standalone Node.js MCP server bundle
├── skills/
│   └── context-monitor/
│       └── SKILL.md
├── src/
│   └── server.mjs           # MCP server source
├── ui/
│   └── app.ts               # Interactive UI source (@modelcontextprotocol/ext-apps)
├── build.mjs                # esbuild bundler for UI + server
├── mcp_config.json
├── plugin.json
├── package.json
├── README.md
├── README.zh-CN.md
└── LICENSE
```

---

## Publishing Checklist

Before pushing to GitHub or submitting to the Antigravity Agent Marketplace:

1. Update `plugin.json`, `LICENSE`, `README.md`, and `README.zh-CN.md` if you fork this repository.
2. Run `npm run build` to ensure `dist/server.cjs` and `dist/app.html` are up to date.
3. Validate the plugin bundle with the Antigravity CLI:
   ```bash
   agy plugin validate --strict .
   ```
4. Submit the validated repository via the official partner intake form in the [Antigravity Documentation](https://antigravity.google).

---

## License

[MIT](LICENSE)

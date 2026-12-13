---
name: context-monitor
description: Open the interactive Context Window Monitor panel to inspect Antigravity token usage, context window fill, prompt cache hit rates, and largest context consumers.
---

# Context Window Monitor

When the user asks to view, open, or analyze their token usage, context window fill, or model prompt cache hit rate:

1. Call the `open_context_monitor` MCP tool (from `context-window-monitor_monitor`) with `{}` (or a specific `conversationId` if requested).
2. Summarize key numbers concisely from the tool's text response, and let the interactive MCP App panel display the full visual breakdown.

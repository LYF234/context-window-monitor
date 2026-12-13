import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = join(__dirname, 'dist');
mkdirSync(distDir, { recursive: true });

// 1. Bundle UI into single self-contained HTML
const uiBuild = await esbuild.build({
  entryPoints: [join(__dirname, 'ui', 'app.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2022'],
  write: false,
});

const js = uiBuild.outputFiles[0].text;

const css = `
:root {
  color-scheme: light dark;
  --bg-1: var(--color-background-primary, #0f1117);
  --bg-2: var(--color-background-secondary, #161922);
  --bg-3: var(--color-background-tertiary, #1e2330);
  --fg-1: var(--color-text-primary, #e6eaf2);
  --fg-2: var(--color-text-secondary, #9aa4b8);
  --fg-3: var(--color-text-tertiary, #6b7588);
  --bd-1: var(--color-border-primary, rgba(148, 163, 184, 0.22));
  --bd-2: var(--color-border-secondary, rgba(148, 163, 184, 0.12));
  --c-cache: #10b981;
  --c-fresh: #3b82f6;
  --c-out: #8b5cf6;
  --c-warn: #f59e0b;
  --c-free: rgba(148, 163, 184, 0.16);
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 12px;
  background: var(--bg-1);
  color: var(--fg-1);
  font-family: var(--font-sans, system-ui, -apple-system, Segoe UI, Roboto, sans-serif);
  font-size: 13px;
  line-height: 1.45;
}
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.muted { color: var(--fg-2); }
.container { max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.empty-state { padding: 28px; text-align: center; color: var(--fg-2); background: var(--bg-2); border: 1px solid var(--bd-1); border-radius: 10px; }

.topbar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 12px; background: var(--bg-2); border: 1px solid var(--bd-1); border-radius: 10px;
}
.title-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.title-group h1 { margin: 0; font-size: 15px; font-weight: 600; }
.timestamp { font-size: 11px; }
.controls { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.select, .btn {
  background: var(--bg-3); color: var(--fg-1); border: 1px solid var(--bd-1);
  border-radius: 6px; padding: 5px 8px; font-size: 12px; outline: none;
}
.select { max-width: 220px; }
.select-sm { max-width: 82px; }
.btn { cursor: pointer; font-weight: 500; }
.btn:hover:not(:disabled) { border-color: var(--c-fresh); }
.btn:disabled { opacity: 0.55; cursor: default; }
.toggle { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--fg-2); cursor: pointer; padding: 0 4px; }

.badge { font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 999px; letter-spacing: 0.03em; }
.badge-running, .badge-ok { background: rgba(16, 185, 129, 0.18); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.35); }
.badge-mid { background: rgba(59, 130, 246, 0.18); color: #3b82f6; border: 1px solid rgba(59, 130, 246, 0.35); }
.badge-warn { background: rgba(245, 158, 11, 0.18); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.35); }
.badge-idle { background: var(--bg-3); color: var(--fg-2); border: 1px solid var(--bd-1); }

.lang-switch { display: inline-flex; border: 1px solid var(--bd-1); border-radius: 6px; overflow: hidden; background: var(--bg-3); }
.lang-btn { border: 0; background: transparent; color: var(--fg-2); padding: 4px 7px; font-size: 11px; cursor: pointer; font-weight: 600; }
.lang-btn.active { background: var(--c-fresh); color: #fff; }
.growth-sub { font-size: 11px; margin-top: 3px; }
.kpi-wide { grid-column: 1 / -1; }

.hero-card, .kpi-card, .panel-card {
  background: var(--bg-2); border: 1px solid var(--bd-1); border-radius: 10px; padding: 12px;
}
.hero-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.section-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--fg-2); margin-bottom: 2px; }
.hero-value { font-size: 20px; font-weight: 700; display: flex; align-items: baseline; gap: 6px; }
.hero-sep { font-size: 14px; font-weight: 500; color: var(--fg-2); }
.hero-pct { font-size: 13px; font-weight: 600; color: var(--c-fresh); }
.model-pill {
  font-size: 11px; padding: 4px 8px; border-radius: 6px; background: var(--bg-3);
  border: 1px solid var(--bd-1); color: var(--fg-2);
}

.stacked-bar {
  height: 12px; width: 100%; border-radius: 999px; background: var(--c-free);
  overflow: hidden; display: flex; margin-bottom: 8px;
}
.seg { height: 100%; transition: width 0.25s ease; }
.seg-cache { background: var(--c-cache); }
.seg-fresh { background: var(--c-fresh); }
.seg-out { background: var(--c-out); }

.legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--fg-2); margin-bottom: 10px; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 5px; }
.dot-cache { background: var(--c-cache); }
.dot-fresh { background: var(--c-fresh); }
.dot-out { background: var(--c-out); }
.dot-free { background: var(--c-free); border: 1px solid var(--bd-1); }

.block-grid {
  display: grid; grid-template-columns: repeat(25, minmax(0, 1fr)); gap: 3px;
}
.grid-cell { height: 9px; border-radius: 2px; }
.cell-cache { background: var(--c-cache); }
.cell-fresh { background: var(--c-fresh); }
.cell-out { background: var(--c-out); }
.cell-free { background: var(--c-free); }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
.kpi-label { font-size: 11px; color: var(--fg-2); margin-bottom: 4px; }
.kpi-value { font-size: 18px; font-weight: 700; }
.kpi-unit { font-size: 11px; font-weight: 400; color: var(--fg-2); }
.kpi-sub { font-size: 11px; color: var(--fg-2); margin-top: 3px; }

.alerts-box { display: flex; flex-direction: column; gap: 4px; font-size: 11px; max-height: 70px; overflow-y: auto; }
.alert-ok { color: var(--c-cache); }
.alert-warn { color: var(--c-warn); }
.alert-info { color: var(--c-fresh); }

.tabs { display: flex; gap: 6px; border-bottom: 1px solid var(--bd-2); padding-bottom: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.tab {
  background: transparent; color: var(--fg-2); border: 1px solid transparent;
  border-radius: 6px; padding: 5px 10px; font-size: 12px; cursor: pointer; font-weight: 500;
}
.tab.active { background: var(--bg-3); color: var(--fg-1); border-color: var(--bd-1); }

.table-wrap { overflow-x: auto; max-height: 360px; overflow-y: auto; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--bd-2); white-space: nowrap; }
th { position: sticky; top: 0; background: var(--bg-2); color: var(--fg-2); font-weight: 600; font-size: 11px; }
th.num, td.num { text-align: right; }
.model-cell { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
.tools-cell { display: flex; gap: 4px; flex-wrap: wrap; max-width: 240px; white-space: normal; }
.chip {
  font-size: 10px; padding: 1px 6px; border-radius: 4px; background: var(--bg-3);
  border: 1px solid var(--bd-1); color: var(--fg-2);
}
.chip-warn { color: var(--c-warn); border-color: rgba(245, 158, 11, 0.4); }
.hit-good { color: var(--c-cache); font-weight: 600; }
.hit-mid { color: var(--c-fresh); }
.hit-zero { color: var(--fg-3); }

.consumer-list { display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto; }
.consumer-card { padding: 8px 10px; border-radius: 8px; background: var(--bg-3); border: 1px solid var(--bd-2); }
.consumer-top { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; margin-bottom: 5px; flex-wrap: wrap; }
.consumer-size { color: var(--c-fresh); font-size: 11px; }
.mini-bar { height: 5px; border-radius: 999px; background: var(--c-free); overflow: hidden; margin-bottom: 5px; }
.mini-bar-fill { height: 100%; background: var(--c-fresh); border-radius: 999px; }
.consumer-preview { font-size: 11px; color: var(--fg-2); word-break: break-word; }

.tool-row { display: grid; grid-template-columns: 160px 1fr 48px; align-items: center; gap: 10px; padding: 4px 0; }
.tool-name { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tool-bar { margin-bottom: 0; }
.tool-count { text-align: right; color: var(--fg-2); font-size: 12px; }

.trend-box { background: var(--bg-3); border: 1px solid var(--bd-2); border-radius: 8px; padding: 8px 10px; margin-bottom: 10px; }
.trend-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.trend-max { font-size: 11px; }
.trend-svg { width: 100%; height: 96px; display: block; }
.global-banner { background: var(--bg-3); border: 1px solid var(--bd-2); border-radius: 8px; padding: 8px 10px; margin-bottom: 10px; font-size: 11px; color: var(--fg-2); }
.session-title-cell { max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.row-active td { background: rgba(59, 130, 246, 0.08); }
.btn-sm { padding: 2px 8px; font-size: 11px; }
`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Context Window Monitor</title>
  <style>${css}</style>
</head>
<body>
  <div id="app"></div>
  <script>${js}</script>
</body>
</html>
`;

const appHtmlPath = join(distDir, 'app.html');
writeFileSync(appHtmlPath, html, 'utf8');

// 2. Bundle MCP server into standalone CJS file (zero runtime node_modules required)
const serverOutPath = join(distDir, 'server.cjs');
await esbuild.build({
  entryPoints: [join(__dirname, 'src', 'server.mjs')],
  bundle: true,
  minify: true,
  platform: 'node',
  format: 'cjs',
  target: ['node20'],
  outfile: serverOutPath,
});

console.log(`Built ${appHtmlPath} (${html.length} bytes)`);
console.log(`Built ${serverOutPath}`);

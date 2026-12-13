import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

type Lang = 'zh' | 'en';

interface TurnMetric {
  stepIndex: number;
  createdAt: string;
  model: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  promptTokens: number;
  cacheHitRate: number;
  toolCalls: string[];
  thinkingChars: number;
}

interface ConsumerItem {
  stepIndex: number;
  type: string;
  label: string;
  chars: number;
  estTokens: number;
  truncated: boolean;
  preview: string;
}

interface CacheAlert {
  stepIndex: number;
  kind: 'model_switch' | 'cache_miss';
  fromModel?: string;
  toModel?: string;
  inputTokens?: number;
}

interface ToolCount {
  name: string;
  count: number;
}

interface ModelStat {
  model: string;
  calls: number;
  freshInput: number;
  cacheRead: number;
  output: number;
  cacheHitRate: number;
}

interface ConversationSummary {
  id: string;
  title: string;
  runState: string;
  updatedAt: string;
}

interface GlobalSessionRow {
  id: string;
  title: string;
  runState: string;
  updatedAt: string;
  model: string;
  turns: number;
  workingSetTokens: number;
  modelLimit: number;
  cacheHitRate: number;
  totalFreshInput: number;
  totalCacheRead: number;
  totalOutput: number;
}

interface Snapshot {
  generatedAt: string;
  preferredLang: Lang | null;
  activeConversation: ConversationSummary | null;
  conversations: ConversationSummary[];
  globalSummary?: {
    sessionCount: number;
    totalCalls: number;
    totalFreshInput: number;
    totalCacheRead: number;
    totalOutput: number;
    overallCacheHitRate: number;
    sessions: GlobalSessionRow[];
  };
  metrics: {
    latestTurn: TurnMetric | null;
    workingSetTokens: number;
    modelLimit: number;
    healthStatus: 'healthy' | 'moderate' | 'high';
    avgPromptGrowthPerTurn: number;
    estimatedTurnsRemaining: number | null;
    sessionTotals: {
      turns: number;
      userPromptCount: number;
      totalToolCalls: number;
      thinkingTurnCount: number;
      estThinkingTokens: number;
      sessionDurationMs: number;
      totalFreshInput: number;
      totalCacheRead: number;
      totalOutput: number;
      totalPromptTokens: number;
      overallCacheHitRate: number;
      totalThinkingChars: number;
    };
    cacheAlerts: CacheAlert[];
    topConsumers: ConsumerItem[];
    toolBreakdown: ToolCount[];
    modelBreakdown: ModelStat[];
    turns: TurnMetric[];
    totalTurnCount: number;
  } | null;
}

const I18N = {
  en: {
    title: 'Context Window Monitor',
    running: 'RUNNING',
    idle: 'IDLE',
    updated: 'Updated',
    switchConv: 'Switch conversation',
    contextLimit: 'Context window limit',
    limitAuto: 'Auto',
    autoRefresh: 'Auto 3s',
    refresh: 'Refresh',
    refreshing: 'Refreshing...',
    copy: 'Copy',
    copied: 'Copied',
    loading: 'Loading Antigravity Context Window Monitor...',
    reading: 'Reading local Antigravity telemetry...',
    noTranscript: 'No transcript data found for local conversations yet.',
    activeMemory: (step: string | number) => `Active Working Memory (Latest Turn #${step})`,
    healthHealthy: 'Healthy',
    healthModerate: 'Moderate',
    healthHigh: 'High · Consider /compact',
    growthInfo: (growth: string, left: number | null) =>
      `+${growth}/turn${left !== null ? ` · ~${left} turns left` : ''}`,
    cacheRead: 'Cache Read',
    freshInput: 'Fresh Input',
    output: 'Output',
    free: 'Free',
    latestCacheHit: 'Latest Turn Cache Hit',
    promptWord: 'prompt',
    sessionCacheHit: 'Session Cache Hit Rate',
    servedFromCache: (tok: string) => `${tok} tokens served from cache`,
    cumulativeUsage: (calls: number) => `Cumulative Usage (${calls} calls)`,
    uncachedOut: 'fresh+out',
    usageSub: (fresh: string, cache: string, out: string, think: string) =>
      `Fresh ${fresh} · Cache ${cache} · Out ${out} · Think ~${think}`,
    sessionActivity: 'Session Activity',
    activityMain: (prompts: number, tools: number) => `${prompts} prompts · ${tools} tools`,
    activitySub: (dur: string, ratio: string, thinkTurns: number) =>
      `Duration ${dur} · ${ratio} tools/prompt · ${thinkTurns} thinking`,
    cacheDiag: 'Cache & Context Diagnostics',
    cacheHealthy: 'Prompt cache is warm and healthy (no unexpected resets).',
    modelSwitchMsg: (step: number, from: string, to: string) =>
      `#${step} Model switched: ${from} -> ${to}`,
    cacheMissMsg: (step: number, tok: string) =>
      `#${step} Cache reset (${tok} uncached input tokens)`,
    tabTurns: (n: number) => `Per-Turn Telemetry (${n})`,
    tabConsumers: (n: number) => `Largest Consumers (${n})`,
    tabModels: (n: number) => `Models (${n})`,
    tabTools: (n: number) => `Tool Calls (${n})`,
    tabSessions: (n: number) => `All Sessions (${n})`,
    trendTitle: 'Prompt Context vs Cache Read Trend',
    globalHeader: (sessions: number, calls: number, hit: string) =>
      `Across ${sessions} recent sessions · ${calls} LLM calls · Overall Cache Hit ${hit}`,
    colSession: 'Session',
    colWorkingSet: 'Context',
    inspectBtn: 'Inspect',
    activeBtn: 'Active',
    colStep: 'Step',
    colTime: 'Time',
    colModel: 'Model',
    colCacheRead: 'Cache Read',
    colFreshIn: 'Fresh In',
    colOutput: 'Output',
    colCachePct: 'Cache %',
    colActions: 'Actions',
    colCalls: 'Calls',
    replyTag: 'reply',
    noTurns: 'No planner steps yet.',
    truncatedTag: 'truncated in log',
    noPayloads: 'No message or tool payloads recorded yet.',
    noTools: 'No tool calls recorded yet.',
    noModels: 'No model usage recorded yet.',
    estTokUnit: 'tok',
    charsUnit: 'chars',
    cellFree: 'Free',
    cellCache: 'Cache Read',
    cellFresh: 'Fresh Input',
    cellOut: 'Output + Thinking',
  },
  zh: {
    title: '上下文与缓存监控',
    running: '运行中',
    idle: '空闲',
    updated: '更新于',
    switchConv: '切换本地会话',
    contextLimit: '上下文窗口上限',
    limitAuto: '自动',
    autoRefresh: '3秒自动刷新',
    refresh: '刷新',
    refreshing: '刷新中...',
    copy: '复制摘要',
    copied: '已复制',
    loading: '正在加载 Antigravity 上下文监控...',
    reading: '正在读取本地 Antigravity 会话日志...',
    noTranscript: '暂未在本地找到可用的会话记录（transcript.jsonl）。',
    activeMemory: (step: string | number) => `当前工作上下文水位（最近轮次 #${step}）`,
    healthHealthy: '水位充裕',
    healthModerate: '水位适中',
    healthHigh: '偏高 · 建议 /compact',
    growthInfo: (growth: string, left: number | null) =>
      `约 +${growth}/轮${left !== null ? ` · 预计还能约 ${left} 轮` : ''}`,
    cacheRead: '缓存命中 (Cache Read)',
    freshInput: '新输入 (Fresh)',
    output: '输出 (Output)',
    free: '剩余可用',
    latestCacheHit: '本轮模型缓存命中率',
    promptWord: '本轮输入',
    sessionCacheHit: '会话累计缓存命中率',
    servedFromCache: (tok: string) => `累计从缓存读取 ${tok} tokens`,
    cumulativeUsage: (calls: number) => `会话累计用量（${calls} 次调用）`,
    uncachedOut: '新输入+输出',
    usageSub: (fresh: string, cache: string, out: string, think: string) =>
      `新输入 ${fresh} · 缓存 ${cache} · 输出 ${out} · 思考估算 ~${think}`,
    sessionActivity: '会话活跃度统计',
    activityMain: (prompts: number, tools: number) => `${prompts} 次提问 · ${tools} 次工具`,
    activitySub: (dur: string, ratio: string, thinkTurns: number) =>
      `历时 ${dur} · 均 ${ratio} 工具/轮 · ${thinkTurns} 轮含思考`,
    cacheDiag: '缓存与上下文诊断',
    cacheHealthy: 'Prompt Cache 状态健康，未检测到异常缓存失效。',
    modelSwitchMsg: (step: number, from: string, to: string) =>
      `#${step} 切换模型：${from} -> ${to}（可能重建缓存）`,
    cacheMissMsg: (step: number, tok: string) =>
      `#${step} 缓存重置（本轮未命中，新输入 ${tok} tokens）`,
    tabTurns: (n: number) => `逐轮明细 (${n})`,
    tabConsumers: (n: number) => `最大上下文条目 (${n})`,
    tabModels: (n: number) => `分模型统计 (${n})`,
    tabTools: (n: number) => `工具调用统计 (${n})`,
    tabSessions: (n: number) => `全部会话 (${n})`,
    trendTitle: '上下文总量与缓存命中趋势',
    globalHeader: (sessions: number, calls: number, hit: string) =>
      `最近 ${sessions} 个会话汇总 · 共 ${calls} 次调用 · 综合缓存命中率 ${hit}`,
    colSession: '会话',
    colWorkingSet: '当前上下文',
    inspectBtn: '查看',
    activeBtn: '当前',
    colStep: '轮次',
    colTime: '时间',
    colModel: '模型',
    colCacheRead: '缓存读取',
    colFreshIn: '新输入',
    colOutput: '输出',
    colCachePct: '命中率',
    colActions: '动作 / 工具',
    colCalls: '调用次数',
    replyTag: '纯回复',
    noTurns: '暂无模型规划步骤。',
    truncatedTag: '日志已截断',
    noPayloads: '暂无用户输入或工具返回记录。',
    noTools: '暂无工具调用记录。',
    noModels: '暂无模型统计记录。',
    estTokUnit: 'tok',
    charsUnit: '字符',
    cellFree: '空闲空间',
    cellCache: '缓存命中',
    cellFresh: '新输入',
    cellOut: '输出与思考',
  },
} as const;

const app = new App({ name: 'Context Window Monitor', version: '1.1.0' }, {});

let currentSnapshot: Snapshot | null = null;
let selectedConvId: string | undefined;
let limitOverride: number | null = null;
let activeTab: 'turns' | 'consumers' | 'models' | 'tools' | 'sessions' = 'turns';
let autoRefreshTimer: number | null = null;
let isRefreshing = false;
let currentLang: Lang = 'zh';
let userPinnedLang = false;
let copyFeedbackTimer: number | null = null;
let showCopied = false;

const root = document.getElementById('app')!;

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtPct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function fmtDuration(ms: number): string {
  if (!ms || ms < 1000) return '<1s';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function fmtTime(iso: string): string {
  if (!iso) return '--:--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function esc(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getEffectiveLimit(snapshot: Snapshot): number {
  if (limitOverride && limitOverride > 0) return limitOverride;
  return snapshot.metrics?.modelLimit || 1_000_000;
}

function applySnapshotLang(snapshot: Snapshot): void {
  if (!userPinnedLang && (snapshot.preferredLang === 'zh' || snapshot.preferredLang === 'en')) {
    currentLang = snapshot.preferredLang;
  }
}

async function refreshData(convId?: string, explicitLang?: Lang): Promise<void> {
  if (isRefreshing) return;
  isRefreshing = true;
  updateRefreshButtonState();
  try {
    const targetId = convId ?? selectedConvId ?? currentSnapshot?.activeConversation?.id;
    const args: Record<string, string> = {};
    if (targetId) args.conversationId = targetId;
    if (explicitLang) args.lang = explicitLang;
    const res = await app.callServerTool({
      name: 'refresh_context_monitor',
      arguments: args,
    });
    if (res?.structuredContent) {
      currentSnapshot = res.structuredContent as unknown as Snapshot;
      if (currentSnapshot.activeConversation?.id) {
        selectedConvId = currentSnapshot.activeConversation.id;
      }
      applySnapshotLang(currentSnapshot);
      render();
    }
  } catch (err) {
    console.error('Refresh failed:', err);
  } finally {
    isRefreshing = false;
    updateRefreshButtonState();
  }
}

function updateRefreshButtonState(): void {
  const btn = document.getElementById('refresh-btn') as HTMLButtonElement | null;
  if (btn) {
    const t = I18N[currentLang];
    btn.disabled = isRefreshing;
    btn.textContent = isRefreshing ? t.refreshing : t.refresh;
  }
}

function toggleAutoRefresh(enabled: boolean): void {
  if (autoRefreshTimer !== null) {
    window.clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  if (enabled) {
    autoRefreshTimer = window.setInterval(() => {
      void refreshData();
    }, 3000);
  }
}

function buildCopySummaryText(): string {
  if (!currentSnapshot?.activeConversation || !currentSnapshot.metrics) return '';
  const { activeConversation, metrics } = currentSnapshot;
  const limit = getEffectiveLimit(currentSnapshot);
  const lt = metrics.latestTurn;
  const st = metrics.sessionTotals;
  const fillPct = ((metrics.workingSetTokens / limit) * 100).toFixed(1);
  return [
    `[Context Window Monitor] ${activeConversation.title} (${activeConversation.id.slice(0, 8)})`,
    `Working Memory: ${metrics.workingSetTokens.toLocaleString()} / ${limit.toLocaleString()} (${fillPct}%)`,
    lt
      ? `Latest (#${lt.stepIndex}, ${lt.model}): CacheRead=${lt.cacheReadTokens.toLocaleString()}, Fresh=${lt.inputTokens.toLocaleString()}, Out=${lt.outputTokens.toLocaleString()} (Cache Hit ${(lt.cacheHitRate * 100).toFixed(1)}%)`
      : 'Latest: N/A',
    `Session (${st.turns} calls, ${st.userPromptCount} prompts, ${st.totalToolCalls} tools): Fresh=${st.totalFreshInput.toLocaleString()}, CacheRead=${st.totalCacheRead.toLocaleString()} (${(st.overallCacheHitRate * 100).toFixed(1)}%), Out=${st.totalOutput.toLocaleString()}`,
  ].join('\n');
}

async function copySummary(): Promise<void> {
  const txt = buildCopySummaryText();
  if (!txt) return;
  try {
    await navigator.clipboard.writeText(txt);
    showCopied = true;
    render();
    if (copyFeedbackTimer !== null) window.clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = window.setTimeout(() => {
      showCopied = false;
      render();
    }, 1500);
  } catch {
    // clipboard may be blocked in sandboxed iframe without gesture
  }
}

function renderTrendChart(turns: TurnMetric[]): string {
  if (turns.length < 2) return '';
  const t = I18N[currentLang];
  const w = 640;
  const h = 110;
  const padX = 8;
  const padY = 10;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const maxY = Math.max(1, ...turns.map((x) => x.promptTokens));

  const ptX = (i: number) => padX + (i / Math.max(1, turns.length - 1)) * innerW;
  const ptY = (val: number) => padY + innerH - (val / maxY) * innerH;

  const promptPts = turns.map((x, i) => `${ptX(i).toFixed(1)},${ptY(x.promptTokens).toFixed(1)}`).join(' ');
  const cachePts = turns.map((x, i) => `${ptX(i).toFixed(1)},${ptY(x.cacheReadTokens).toFixed(1)}`).join(' ');
  const cacheArea = `${padX},${padY + innerH} ${cachePts} ${ptX(turns.length - 1).toFixed(1)},${padY + innerH}`;

  const dots = turns
    .map((x, i) => {
      const cx = ptX(i).toFixed(1);
      const cyP = ptY(x.promptTokens).toFixed(1);
      const cyC = ptY(x.cacheReadTokens).toFixed(1);
      const tip = `#${x.stepIndex} | Prompt ${fmtTokens(x.promptTokens)} | Cache ${fmtTokens(x.cacheReadTokens)} (${(x.cacheHitRate * 100).toFixed(1)}%)`;
      return `
        <circle cx="${cx}" cy="${cyP}" r="2.6" fill="var(--c-fresh)"><title>${esc(tip)}</title></circle>
        <circle cx="${cx}" cy="${cyC}" r="2.4" fill="var(--c-cache)"><title>${esc(tip)}</title></circle>
      `;
    })
    .join('');

  return `
    <div class="trend-box">
      <div class="trend-head">
        <span class="section-label">${esc(t.trendTitle)}</span>
        <span class="muted mono trend-max">Peak ${fmtTokens(maxY)}</span>
      </div>
      <svg class="trend-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <polygon points="${cacheArea}" fill="rgba(16, 185, 129, 0.14)" />
        <polyline fill="none" stroke="var(--c-fresh)" stroke-width="2" points="${promptPts}" />
        <polyline fill="none" stroke="var(--c-cache)" stroke-width="2" points="${cachePts}" />
        ${dots}
      </svg>
    </div>
  `;
}

function renderGridCells(
  cacheTokens: number,
  freshTokens: number,
  outputTokens: number,
  limit: number,
): string {
  const t = I18N[currentLang];
  const totalCells = 100;
  const cacheCells = Math.min(totalCells, Math.round((cacheTokens / limit) * totalCells));
  const freshCells = Math.min(totalCells - cacheCells, Math.round((freshTokens / limit) * totalCells));
  const outCells = Math.min(
    totalCells - cacheCells - freshCells,
    Math.max(outputTokens > 0 ? 1 : 0, Math.round((outputTokens / limit) * totalCells)),
  );

  const cells: string[] = [];
  for (let i = 0; i < totalCells; i++) {
    let cls = 'cell-free';
    let label = t.cellFree;
    if (i < cacheCells) {
      cls = 'cell-cache';
      label = t.cellCache;
    } else if (i < cacheCells + freshCells) {
      cls = 'cell-fresh';
      label = t.cellFresh;
    } else if (i < cacheCells + freshCells + outCells) {
      cls = 'cell-out';
      label = t.cellOut;
    }
    cells.push(`<span class="grid-cell ${cls}" title="${esc(label)} (~1%)"></span>`);
  }
  return cells.join('');
}

function render(): void {
  const t = I18N[currentLang];

  if (!currentSnapshot) {
    root.innerHTML = `<div class="empty-state">${esc(t.loading)}</div>`;
    return;
  }

  const { activeConversation, conversations, metrics, generatedAt } = currentSnapshot;
  const convOptions = conversations
    .map(
      (c) =>
        `<option value="${esc(c.id)}" ${c.id === activeConversation?.id ? 'selected' : ''}>${esc(c.title)} (${esc(c.id.slice(0, 6))})</option>`,
    )
    .join('');

  const limitOptions = [
    { label: t.limitAuto, val: '' },
    { label: '128K', val: '128000' },
    { label: '200K', val: '200000' },
    { label: '256K', val: '256000' },
    { label: '1M', val: '1000000' },
  ]
    .map(
      (o) =>
        `<option value="${o.val}" ${(limitOverride ? String(limitOverride) : '') === o.val ? 'selected' : ''}>${esc(o.label)}</option>`,
    )
    .join('');

  const langSwitchHtml = `
    <div class="lang-switch" role="group" aria-label="Language">
      <button class="lang-btn ${currentLang === 'zh' ? 'active' : ''}" data-lang="zh">中文</button>
      <button class="lang-btn ${currentLang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
    </div>
  `;

  const runStateLabel =
    activeConversation?.runState === 'RUN_STATE_RUNNING'
      ? `<span class="badge badge-running">${esc(t.running)}</span>`
      : `<span class="badge badge-idle">${esc(t.idle)}</span>`;

  if (!metrics) {
    root.innerHTML = `
      <div class="container">
        <header class="topbar">
          <div class="title-group">
            <h1>${esc(t.title)}</h1>
            ${runStateLabel}
          </div>
          <div class="controls">
            ${langSwitchHtml}
            <select id="conv-select" class="select">${convOptions}</select>
            <button id="refresh-btn" class="btn">${esc(t.refresh)}</button>
          </div>
        </header>
        <div class="empty-state">${esc(t.noTranscript)}</div>
      </div>
    `;
    bindEvents();
    return;
  }

  const limit = getEffectiveLimit(currentSnapshot);
  const lt = metrics.latestTurn;
  const st = metrics.sessionTotals;
  const cacheTok = lt?.cacheReadTokens ?? 0;
  const freshTok = lt?.inputTokens ?? 0;
  const outTok = lt?.outputTokens ?? 0;
  const workingSet = metrics.workingSetTokens;
  const fillRatio = Math.min(1, workingSet / limit);

  const cachePctBar = Math.min(100, (cacheTok / limit) * 100);
  const freshPctBar = Math.min(100 - cachePctBar, (freshTok / limit) * 100);
  const outPctBar = Math.min(100 - cachePctBar - freshPctBar, (outTok / limit) * 100);

  const latestHit = lt ? fmtPct(lt.cacheHitRate) : '0.0%';
  const totalHit = fmtPct(st.overallCacheHitRate);

  const effectiveHealth =
    fillRatio >= 0.8 ? 'high' : fillRatio >= 0.5 ? 'moderate' : 'healthy';
  const healthLabel =
    effectiveHealth === 'high'
      ? t.healthHigh
      : effectiveHealth === 'moderate'
        ? t.healthModerate
        : t.healthHealthy;
  const healthClass =
    effectiveHealth === 'high'
      ? 'badge-warn'
      : effectiveHealth === 'moderate'
        ? 'badge-mid'
        : 'badge-ok';

  const remainingTokens = Math.max(0, limit - workingSet);
  const estTurnsLeft =
    metrics.avgPromptGrowthPerTurn > 0
      ? Math.floor(remainingTokens / metrics.avgPromptGrowthPerTurn)
      : null;
  const growthText =
    metrics.avgPromptGrowthPerTurn > 0
      ? t.growthInfo(fmtTokens(metrics.avgPromptGrowthPerTurn), estTurnsLeft)
      : '';

  const alertsHtml =
    metrics.cacheAlerts.length > 0
      ? metrics.cacheAlerts
          .slice()
          .reverse()
          .map((a) => {
            const msg =
              a.kind === 'model_switch'
                ? t.modelSwitchMsg(a.stepIndex, a.fromModel || '?', a.toModel || '?')
                : t.cacheMissMsg(a.stepIndex, (a.inputTokens || 0).toLocaleString());
            return `<div class="alert-item ${a.kind === 'cache_miss' ? 'alert-warn' : 'alert-info'}">${esc(msg)}</div>`;
          })
          .join('')
      : `<div class="alert-ok">${esc(t.cacheHealthy)}</div>`;

  let tabContentHtml = '';
  if (activeTab === 'turns') {
    const rows = metrics.turns
      .slice()
      .reverse()
      .map((turn) => {
        const hitPct = (turn.cacheHitRate * 100).toFixed(1);
        const hitClass =
          turn.cacheHitRate >= 0.7 ? 'hit-good' : turn.cacheHitRate > 0 ? 'hit-mid' : 'hit-zero';
        const tools =
          turn.toolCalls.length > 0
            ? turn.toolCalls.map((tc) => `<span class="chip">${esc(tc)}</span>`).join('')
            : `<span class="muted">${esc(t.replyTag)}</span>`;
        return `
          <tr>
            <td class="mono">#${turn.stepIndex}</td>
            <td class="mono muted">${fmtTime(turn.createdAt)}</td>
            <td class="mono model-cell" title="${esc(turn.model)}">${esc(turn.model)}</td>
            <td class="num mono">${turn.cacheReadTokens.toLocaleString()}</td>
            <td class="num mono">${turn.inputTokens.toLocaleString()}</td>
            <td class="num mono">${turn.outputTokens.toLocaleString()}</td>
            <td class="num mono ${hitClass}">${hitPct}%</td>
            <td class="tools-cell">${tools}</td>
          </tr>
        `;
      })
      .join('');
    tabContentHtml = `
      ${renderTrendChart(metrics.turns)}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>${esc(t.colStep)}</th>
              <th>${esc(t.colTime)}</th>
              <th>${esc(t.colModel)}</th>
              <th class="num">${esc(t.colCacheRead)}</th>
              <th class="num">${esc(t.colFreshIn)}</th>
              <th class="num">${esc(t.colOutput)}</th>
              <th class="num">${esc(t.colCachePct)}</th>
              <th>${esc(t.colActions)}</th>
            </tr>
          </thead>
          <tbody>${rows || `<tr><td colspan="8" class="muted">${esc(t.noTurns)}</td></tr>`}</tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'consumers') {
    const maxChars = metrics.topConsumers[0]?.chars || 1;
    tabContentHtml = `
      <div class="consumer-list">
        ${
          metrics.topConsumers.length > 0
            ? metrics.topConsumers
                .map((item) => {
                  const width = Math.max(4, Math.round((item.chars / maxChars) * 100));
                  return `
                    <div class="consumer-card">
                      <div class="consumer-top">
                        <span class="consumer-label">
                          <strong>#${item.stepIndex}</strong> ${esc(item.label)}
                          ${item.truncated ? `<span class="chip chip-warn">${esc(t.truncatedTag)}</span>` : ''}
                        </span>
                        <span class="mono consumer-size">~${fmtTokens(item.estTokens)} ${esc(t.estTokUnit)} (${item.chars.toLocaleString()} ${esc(t.charsUnit)})</span>
                      </div>
                      <div class="mini-bar"><div class="mini-bar-fill" style="width:${width}%"></div></div>
                      <div class="consumer-preview">${esc(item.preview)}</div>
                    </div>
                  `;
                })
                .join('')
            : `<div class="muted">${esc(t.noPayloads)}</div>`
        }
      </div>
    `;
  } else if (activeTab === 'models') {
    const rows = (metrics.modelBreakdown || [])
      .map((m) => {
        const hitPct = (m.cacheHitRate * 100).toFixed(1);
        const hitClass = m.cacheHitRate >= 0.7 ? 'hit-good' : m.cacheHitRate > 0 ? 'hit-mid' : 'hit-zero';
        return `
          <tr>
            <td class="mono">${esc(m.model)}</td>
            <td class="num mono">${m.calls}</td>
            <td class="num mono">${m.cacheRead.toLocaleString()}</td>
            <td class="num mono">${m.freshInput.toLocaleString()}</td>
            <td class="num mono">${m.output.toLocaleString()}</td>
            <td class="num mono ${hitClass}">${hitPct}%</td>
          </tr>
        `;
      })
      .join('');
    tabContentHtml = `
      ${renderTrendChart(metrics.turns)}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>${esc(t.colModel)}</th>
              <th class="num">${esc(t.colCalls)}</th>
              <th class="num">${esc(t.colCacheRead)}</th>
              <th class="num">${esc(t.colFreshIn)}</th>
              <th class="num">${esc(t.colOutput)}</th>
              <th class="num">${esc(t.colCachePct)}</th>
            </tr>
          </thead>
          <tbody>${rows || `<tr><td colspan="6" class="muted">${esc(t.noModels)}</td></tr>`}</tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'tools') {
    const maxCount = metrics.toolBreakdown[0]?.count || 1;
    tabContentHtml = `
      <div class="consumer-list">
        ${
          metrics.toolBreakdown.length > 0
            ? metrics.toolBreakdown
                .map((tb) => {
                  const width = Math.max(6, Math.round((tb.count / maxCount) * 100));
                  return `
                    <div class="tool-row">
                      <span class="mono tool-name">${esc(tb.name)}</span>
                      <div class="mini-bar tool-bar"><div class="mini-bar-fill" style="width:${width}%"></div></div>
                      <span class="mono tool-count">${tb.count}×</span>
                    </div>
                  `;
                })
                .join('')
            : `<div class="muted">${esc(t.noTools)}</div>`
        }
      </div>
    `;
  } else {
    const gs = currentSnapshot.globalSummary;
    const rows = (gs?.sessions || [])
      .map((s) => {
        const isCurrent = s.id === activeConversation?.id;
        const hitPct = (s.cacheHitRate * 100).toFixed(1);
        const hitClass = s.cacheHitRate >= 0.7 ? 'hit-good' : s.cacheHitRate > 0 ? 'hit-mid' : 'hit-zero';
        return `
          <tr class="${isCurrent ? 'row-active' : ''}">
            <td class="session-title-cell" title="${esc(s.title)}">${esc(s.title)}</td>
            <td class="mono model-cell" title="${esc(s.model)}">${esc(s.model)}</td>
            <td class="num mono">${s.turns}</td>
            <td class="num mono">${fmtTokens(s.workingSetTokens)} / ${fmtTokens(s.modelLimit)}</td>
            <td class="num mono ${hitClass}">${hitPct}%</td>
            <td class="num mono">${fmtTokens(s.totalFreshInput + s.totalOutput)}</td>
            <td class="num">
              <button class="btn btn-sm inspect-session-btn" data-conv-id="${esc(s.id)}" ${isCurrent ? 'disabled' : ''}>
                ${esc(isCurrent ? t.activeBtn : t.inspectBtn)}
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
    tabContentHtml = `
      ${
        gs
          ? `<div class="global-banner mono">${esc(t.globalHeader(gs.sessionCount, gs.totalCalls, fmtPct(gs.overallCacheHitRate)))} · ${esc(t.freshInput)} ${fmtTokens(gs.totalFreshInput)} · ${esc(t.cacheRead)} ${fmtTokens(gs.totalCacheRead)} · ${esc(t.output)} ${fmtTokens(gs.totalOutput)}</div>`
          : ''
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>${esc(t.colSession)}</th>
              <th>${esc(t.colModel)}</th>
              <th class="num">${esc(t.colCalls)}</th>
              <th class="num">${esc(t.colWorkingSet)}</th>
              <th class="num">${esc(t.colCachePct)}</th>
              <th class="num">${esc(t.uncachedOut)}</th>
              <th class="num"></th>
            </tr>
          </thead>
          <tbody>${rows || `<tr><td colspan="7" class="muted">${esc(t.noTranscript)}</td></tr>`}</tbody>
        </table>
      </div>
    `;
  }

  const toolsPerPrompt = (st.totalToolCalls / Math.max(1, st.userPromptCount)).toFixed(1);

  root.innerHTML = `
    <div class="container">
      <header class="topbar">
        <div class="title-group">
          <h1>${esc(t.title)}</h1>
          ${runStateLabel}
          <span class="muted timestamp">${esc(t.updated)} ${fmtTime(generatedAt)}</span>
        </div>
        <div class="controls">
          ${langSwitchHtml}
          <select id="conv-select" class="select" title="${esc(t.switchConv)}">${convOptions}</select>
          <select id="limit-select" class="select select-sm" title="${esc(t.contextLimit)}">${limitOptions}</select>
          <label class="toggle">
            <input type="checkbox" id="auto-refresh" ${autoRefreshTimer !== null ? 'checked' : ''} />
            <span>${esc(t.autoRefresh)}</span>
          </label>
          <button id="copy-btn" class="btn">${esc(showCopied ? t.copied : t.copy)}</button>
          <button id="refresh-btn" class="btn">${esc(isRefreshing ? t.refreshing : t.refresh)}</button>
        </div>
      </header>

      <section class="hero-card">
        <div class="hero-head">
          <div>
            <div class="section-label">${esc(t.activeMemory(lt?.stepIndex ?? '-'))}</div>
            <div class="hero-value">
              <span class="mono">${fmtTokens(workingSet)}</span>
              <span class="hero-sep">/ ${fmtTokens(limit)}</span>
              <span class="hero-pct">(${fmtPct(fillRatio)})</span>
              <span class="badge ${healthClass}">${esc(healthLabel)}</span>
            </div>
            ${growthText ? `<div class="muted growth-sub mono">${esc(growthText)}</div>` : ''}
          </div>
          <div class="model-pill mono">${esc(lt?.model || 'unknown')}</div>
        </div>

        <div class="stacked-bar">
          <div class="seg seg-cache" style="width:${cachePctBar.toFixed(2)}%"></div>
          <div class="seg seg-fresh" style="width:${freshPctBar.toFixed(2)}%"></div>
          <div class="seg seg-out" style="width:${outPctBar.toFixed(2)}%"></div>
        </div>

        <div class="legend">
          <span><i class="dot dot-cache"></i>${esc(t.cacheRead)}: <strong class="mono">${cacheTok.toLocaleString()}</strong></span>
          <span><i class="dot dot-fresh"></i>${esc(t.freshInput)}: <strong class="mono">${freshTok.toLocaleString()}</strong></span>
          <span><i class="dot dot-out"></i>${esc(t.output)}: <strong class="mono">${outTok.toLocaleString()}</strong></span>
          <span><i class="dot dot-free"></i>${esc(t.free)}: <strong class="mono">${remainingTokens.toLocaleString()}</strong></span>
        </div>

        <div class="block-grid" aria-label="100-cell context occupancy grid">
          ${renderGridCells(cacheTok, freshTok, outTok, limit)}
        </div>
      </section>

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">${esc(t.latestCacheHit)}</div>
          <div class="kpi-value mono">${latestHit}</div>
          <div class="kpi-sub mono">${cacheTok.toLocaleString()} / ${(lt?.promptTokens ?? 0).toLocaleString()} ${esc(t.promptWord)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${esc(t.sessionCacheHit)}</div>
          <div class="kpi-value mono">${totalHit}</div>
          <div class="kpi-sub mono">${esc(t.servedFromCache(fmtTokens(st.totalCacheRead)))}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${esc(t.cumulativeUsage(st.turns))}</div>
          <div class="kpi-value mono">${fmtTokens(st.totalFreshInput + st.totalOutput)} <span class="kpi-unit">${esc(t.uncachedOut)}</span></div>
          <div class="kpi-sub mono">${esc(t.usageSub(fmtTokens(st.totalFreshInput), fmtTokens(st.totalCacheRead), fmtTokens(st.totalOutput), fmtTokens(st.estThinkingTokens)))}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${esc(t.sessionActivity)}</div>
          <div class="kpi-value mono">${esc(t.activityMain(st.userPromptCount, st.totalToolCalls))}</div>
          <div class="kpi-sub mono">${esc(t.activitySub(fmtDuration(st.sessionDurationMs), toolsPerPrompt, st.thinkingTurnCount))}</div>
        </div>
        <div class="kpi-card kpi-wide">
          <div class="kpi-label">${esc(t.cacheDiag)}</div>
          <div class="alerts-box">${alertsHtml}</div>
        </div>
      </section>

      <section class="panel-card">
        <div class="tabs">
          <button class="tab ${activeTab === 'turns' ? 'active' : ''}" data-tab="turns">${esc(t.tabTurns(metrics.totalTurnCount))}</button>
          <button class="tab ${activeTab === 'consumers' ? 'active' : ''}" data-tab="consumers">${esc(t.tabConsumers(metrics.topConsumers.length))}</button>
          <button class="tab ${activeTab === 'models' ? 'active' : ''}" data-tab="models">${esc(t.tabModels((metrics.modelBreakdown || []).length))}</button>
          <button class="tab ${activeTab === 'tools' ? 'active' : ''}" data-tab="tools">${esc(t.tabTools(metrics.toolBreakdown.length))}</button>
          <button class="tab ${activeTab === 'sessions' ? 'active' : ''}" data-tab="sessions">${esc(t.tabSessions(currentSnapshot.globalSummary?.sessionCount || 0))}</button>
        </div>
        <div class="tab-body">${tabContentHtml}</div>
      </section>
    </div>
  `;

  bindEvents();
}

function bindEvents(): void {
  document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lang as Lang | undefined;
      if (next && next !== currentLang) {
        currentLang = next;
        userPinnedLang = true;
        render();
        void refreshData(selectedConvId, next);
      }
    });
  });

  const convSelect = document.getElementById('conv-select') as HTMLSelectElement | null;
  convSelect?.addEventListener('change', () => {
    selectedConvId = convSelect.value;
    void refreshData(selectedConvId);
  });

  const limitSelect = document.getElementById('limit-select') as HTMLSelectElement | null;
  limitSelect?.addEventListener('change', () => {
    limitOverride = limitSelect.value ? Number(limitSelect.value) : null;
    render();
  });

  const autoCheckbox = document.getElementById('auto-refresh') as HTMLInputElement | null;
  autoCheckbox?.addEventListener('change', () => {
    toggleAutoRefresh(autoCheckbox.checked);
  });

  const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement | null;
  copyBtn?.addEventListener('click', () => {
    void copySummary();
  });

  const refreshBtn = document.getElementById('refresh-btn') as HTMLButtonElement | null;
  refreshBtn?.addEventListener('click', () => {
    void refreshData();
  });

  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab as 'turns' | 'consumers' | 'models' | 'tools' | 'sessions' | undefined;
      if (next) {
        activeTab = next;
        render();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.inspect-session-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.convId;
      if (id) {
        selectedConvId = id;
        activeTab = 'turns';
        void refreshData(id);
      }
    });
  });
}

// Register handlers BEFORE connecting so no notification is missed
app.ontoolinput = () => {
  if (!currentSnapshot) {
    root.innerHTML = `<div class="empty-state">${esc(I18N[currentLang].reading)}</div>`;
  }
};

app.ontoolresult = (result) => {
  if (result?.structuredContent) {
    currentSnapshot = result.structuredContent as unknown as Snapshot;
    if (currentSnapshot.activeConversation?.id) {
      selectedConvId = currentSnapshot.activeConversation.id;
    }
    applySnapshotLang(currentSnapshot);
    render();
  }
};

app.ontoolcancelled = () => {};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init(): Promise<void> {
  render();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (!userPinnedLang && ctx?.locale && !currentSnapshot?.preferredLang) {
    currentLang = ctx.locale.toLowerCase().startsWith('zh') ? 'zh' : 'en';
    render();
  }
}

void init();

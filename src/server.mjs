import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

function resolveBaseDir() {
  if (typeof __dirname !== 'undefined') return __dirname;
  return dirname(resolve(process.argv[1] || '.'));
}

const BASE_DIR = resolveBaseDir();
const APP_URI = 'ui://context-window-monitor/app.html';
const APP_HTML_PATH =
  process.env.CONTEXT_MONITOR_HTML ||
  (existsSync(join(BASE_DIR, 'app.html'))
    ? join(BASE_DIR, 'app.html')
    : join(BASE_DIR, '..', 'dist', 'app.html'));
const ANTIGRAVITY_DIR = join(homedir(), '.gemini', 'antigravity');
const BRAIN_DIR = join(ANTIGRAVITY_DIR, 'brain');
const PREFS_DIR = join(ANTIGRAVITY_DIR, 'plugin_data', 'context-window-monitor');
const PREFS_PATH = join(PREFS_DIR, 'prefs.json');

// In-memory cache keyed by transcriptPath -> { mtimeMs, parsed }
const transcriptCache = new Map();

function getCachedTranscript(transcriptPath) {
  try {
    const mtimeMs = statSync(transcriptPath).mtimeMs;
    const hit = transcriptCache.get(transcriptPath);
    if (hit && hit.mtimeMs === mtimeMs) return hit.parsed;
    const parsed = parseTranscript(transcriptPath);
    transcriptCache.set(transcriptPath, { mtimeMs, parsed });
    if (transcriptCache.size > 50) {
      const firstKey = transcriptCache.keys().next().value;
      if (firstKey) transcriptCache.delete(firstKey);
    }
    return parsed;
  } catch {
    return null;
  }
}

function readPrefs() {
  try {
    if (!existsSync(PREFS_PATH)) return {};
    const parsed = JSON.parse(readFileSync(PREFS_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePrefs(next) {
  try {
    mkdirSync(PREFS_DIR, { recursive: true });
    const merged = { ...readPrefs(), ...next };
    writeFileSync(PREFS_PATH, JSON.stringify(merged, null, 2), 'utf8');
    return merged;
  } catch {
    return next;
  }
}

function inferModelLimit(modelName) {
  const m = String(modelName || '').toLowerCase();
  if (!m) return 1_000_000;
  if (m.includes('claude')) return 200_000;
  if (m.includes('gpt-4') || m.includes('o1') || m.includes('o3')) return 128_000;
  if (m.includes('gemini')) return 1_000_000;
  return 1_000_000;
}

async function fetchLsConversations() {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !token) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`http://${addr}/product.v1.ConversationService/ListConversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': token,
      },
      body: JSON.stringify({ pageSize: 30, includeArchived: true }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.conversations) ? data.conversations : [];
  } catch {
    return [];
  }
}

function extractFirstPromptSnippet(transcriptPath) {
  try {
    const raw = readFileSync(transcriptPath, 'utf8');
    const firstNewline = raw.indexOf('\n');
    const firstLine = firstNewline === -1 ? raw : raw.slice(0, firstNewline);
    if (!firstLine.trim()) return '';
    const parsed = JSON.parse(firstLine);
    let text = String(parsed?.content || '');
    const m = text.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
    if (m) text = m[1];
    text = text.replace(/\s+/g, ' ').trim();
    return text.length > 72 ? `${text.slice(0, 72)}...` : text;
  } catch {
    return '';
  }
}

async function listAvailableConversations() {
  const lsConvs = await fetchLsConversations();
  const byId = new Map();

  for (const c of lsConvs) {
    if (!c?.id) continue;
    const transcriptPath = join(BRAIN_DIR, c.id, '.system_generated', 'logs', 'transcript.jsonl');
    if (!existsSync(transcriptPath)) continue;
    let mtimeMs = Date.parse(c?.state?.updateTime || c?.metadata?.createTime || '') || 0;
    try {
      mtimeMs = Math.max(mtimeMs, statSync(transcriptPath).mtimeMs);
    } catch {
      // ignore
    }
    const rawTitle = c?.annotations?.title || c?.state?.summary || '';
    const cleanTitle = rawTitle.replace(/\s+/g, ' ').trim();
    byId.set(c.id, {
      id: c.id,
      title: cleanTitle.length > 72 ? `${cleanTitle.slice(0, 72)}...` : cleanTitle || c.id.slice(0, 8),
      runState: c?.state?.runState || 'RUN_STATE_IDLE',
      updatedAt: new Date(mtimeMs).toISOString(),
      mtimeMs,
      transcriptPath,
    });
  }

  if (existsSync(BRAIN_DIR)) {
    for (const entry of readdirSync(BRAIN_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const id = entry.name;
      if (byId.has(id)) continue;
      const transcriptPath = join(BRAIN_DIR, id, '.system_generated', 'logs', 'transcript.jsonl');
      if (!existsSync(transcriptPath)) continue;
      let mtimeMs = 0;
      try {
        mtimeMs = statSync(transcriptPath).mtimeMs;
      } catch {
        continue;
      }
      const snippet = extractFirstPromptSnippet(transcriptPath);
      byId.set(id, {
        id,
        title: snippet || `Session ${id.slice(0, 8)}`,
        runState: 'UNKNOWN',
        updatedAt: new Date(mtimeMs).toISOString(),
        mtimeMs,
        transcriptPath,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.mtimeMs - a.mtimeMs);
}

function cleanUserContent(raw) {
  let text = String(raw || '');
  const m = text.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  if (m) text = m[1];
  return text.replace(/\s+/g, ' ').trim();
}

function parseTranscript(transcriptPath) {
  const raw = readFileSync(transcriptPath, 'utf8');
  const lines = raw.split(/\r?\n/);

  const turns = [];
  const consumerItems = [];
  const toolCounts = new Map();
  const modelMap = new Map();
  const cacheAlerts = [];

  let prevModel = null;
  let hadWarmCache = false;
  let lastToolNames = [];
  let userPromptCount = 0;
  let totalToolCalls = 0;
  let thinkingTurnCount = 0;
  let firstTimestampMs = 0;
  let lastTimestampMs = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = obj.created_at ? Date.parse(obj.created_at) : NaN;
    if (!Number.isNaN(ts)) {
      if (!firstTimestampMs || ts < firstTimestampMs) firstTimestampMs = ts;
      if (ts > lastTimestampMs) lastTimestampMs = ts;
    }

    const type = obj.type || 'UNKNOWN';
    const stepIndex = typeof obj.step_index === 'number' ? obj.step_index : turns.length;

    if (type === 'PLANNER_RESPONSE') {
      const inputTokens = Number(obj.input_tokens || 0);
      const cacheReadTokens = Number(obj.cache_read_tokens || 0);
      const outputTokens = Number(obj.output_tokens || 0);
      const promptTokens = inputTokens + cacheReadTokens;
      const cacheHitRate = promptTokens > 0 ? cacheReadTokens / promptTokens : 0;
      const model = obj.model || 'unknown';
      const toolCalls = Array.isArray(obj.tool_calls)
        ? obj.tool_calls.map((tc) => tc?.name).filter(Boolean)
        : [];
      const thinkingChars = typeof obj.thinking === 'string' ? obj.thinking.length : 0;

      if (thinkingChars > 0) thinkingTurnCount += 1;
      totalToolCalls += toolCalls.length;
      for (const name of toolCalls) {
        toolCounts.set(name, (toolCounts.get(name) || 0) + 1);
      }
      lastToolNames = toolCalls;

      const mStat = modelMap.get(model) || {
        model,
        calls: 0,
        freshInput: 0,
        cacheRead: 0,
        output: 0,
      };
      mStat.calls += 1;
      mStat.freshInput += inputTokens;
      mStat.cacheRead += cacheReadTokens;
      mStat.output += outputTokens;
      modelMap.set(model, mStat);

      if (prevModel && model !== prevModel) {
        cacheAlerts.push({
          stepIndex,
          kind: 'model_switch',
          fromModel: prevModel,
          toModel: model,
        });
      }
      if (hadWarmCache && cacheReadTokens === 0 && inputTokens > 0) {
        cacheAlerts.push({
          stepIndex,
          kind: 'cache_miss',
          inputTokens,
        });
      }
      if (cacheReadTokens > 0) {
        hadWarmCache = true;
      }
      prevModel = model;

      turns.push({
        stepIndex,
        createdAt: obj.created_at || '',
        model,
        inputTokens,
        cacheReadTokens,
        outputTokens,
        promptTokens,
        cacheHitRate,
        toolCalls,
        thinkingChars,
      });
    } else if (type === 'USER_INPUT' || type === 'GENERIC') {
      if (type === 'USER_INPUT') userPromptCount += 1;
      const content = typeof obj.content === 'string' ? obj.content : '';
      const chars = content.length;
      if (chars > 0) {
        const estTokens = Math.ceil(chars / 4);
        const label =
          type === 'USER_INPUT'
            ? 'USER_INPUT'
            : lastToolNames.length > 0
              ? `TOOL: ${lastToolNames.join(', ')}`
              : 'TOOL_OUTPUT';
        const previewSource = type === 'USER_INPUT' ? cleanUserContent(content) : content.replace(/\s+/g, ' ').trim();
        consumerItems.push({
          stepIndex,
          type,
          label,
          chars,
          estTokens,
          truncated: Array.isArray(obj.truncated_fields) && obj.truncated_fields.includes('content'),
          preview: previewSource.length > 120 ? `${previewSource.slice(0, 120)}...` : previewSource,
        });
      }
    }
  }

  let totalFreshInput = 0;
  let totalCacheRead = 0;
  let totalOutput = 0;
  let totalThinkingChars = 0;

  for (const t of turns) {
    totalFreshInput += t.inputTokens;
    totalCacheRead += t.cacheReadTokens;
    totalOutput += t.outputTokens;
    totalThinkingChars += t.thinkingChars;
  }

  const totalPromptTokens = totalFreshInput + totalCacheRead;
  const overallCacheHitRate = totalPromptTokens > 0 ? totalCacheRead / totalPromptTokens : 0;
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const firstTurn = turns.length > 0 ? turns[0] : null;
  const workingSetTokens = latestTurn ? latestTurn.promptTokens + latestTurn.outputTokens : 0;
  const modelLimit = inferModelLimit(latestTurn?.model);
  const fillRatio = modelLimit > 0 ? workingSetTokens / modelLimit : 0;

  const avgPromptGrowthPerTurn =
    turns.length > 1 && latestTurn && firstTurn
      ? Math.max(0, Math.round((latestTurn.promptTokens - firstTurn.promptTokens) / (turns.length - 1)))
      : 0;
  const remainingTokens = Math.max(0, modelLimit - workingSetTokens);
  const estimatedTurnsRemaining =
    avgPromptGrowthPerTurn > 0 ? Math.floor(remainingTokens / avgPromptGrowthPerTurn) : null;

  const healthStatus = fillRatio >= 0.8 ? 'high' : fillRatio >= 0.5 ? 'moderate' : 'healthy';
  const sessionDurationMs =
    firstTimestampMs && lastTimestampMs && lastTimestampMs >= firstTimestampMs
      ? lastTimestampMs - firstTimestampMs
      : 0;

  const topConsumers = consumerItems
    .sort((a, b) => b.chars - a.chars)
    .slice(0, 10);

  const toolBreakdown = Array.from(toolCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const modelBreakdown = Array.from(modelMap.values())
    .map((m) => {
      const promptTotal = m.freshInput + m.cacheRead;
      return {
        ...m,
        cacheHitRate: promptTotal > 0 ? m.cacheRead / promptTotal : 0,
      };
    })
    .sort((a, b) => b.calls - a.calls);

  const recentTurns = turns.slice(-80);

  return {
    latestTurn,
    workingSetTokens,
    modelLimit,
    healthStatus,
    avgPromptGrowthPerTurn,
    estimatedTurnsRemaining,
    sessionTotals: {
      turns: turns.length,
      userPromptCount,
      totalToolCalls,
      thinkingTurnCount,
      estThinkingTokens: Math.ceil(totalThinkingChars / 4),
      sessionDurationMs,
      totalFreshInput,
      totalCacheRead,
      totalOutput,
      totalPromptTokens,
      overallCacheHitRate,
      totalThinkingChars,
    },
    cacheAlerts: cacheAlerts.slice(-10),
    topConsumers,
    toolBreakdown,
    modelBreakdown,
    turns: recentTurns,
    totalTurnCount: turns.length,
  };
}

async function buildSnapshot(requestedConversationId, requestedLang) {
  const prefs = readPrefs();
  if (requestedLang === 'zh' || requestedLang === 'en') {
    writePrefs({ lang: requestedLang });
  }
  const savedLang = requestedLang === 'zh' || requestedLang === 'en' ? requestedLang : prefs.lang || null;

  const conversations = await listAvailableConversations();
  const preferredId =
    (requestedConversationId && conversations.some((c) => c.id === requestedConversationId)
      ? requestedConversationId
      : null) ||
    (process.env.ANTIGRAVITY_CONVERSATION_ID &&
    conversations.some((c) => c.id === process.env.ANTIGRAVITY_CONVERSATION_ID)
      ? process.env.ANTIGRAVITY_CONVERSATION_ID
      : null) ||
    conversations[0]?.id ||
    null;

  const activeConv = conversations.find((c) => c.id === preferredId) || null;
  const metrics = activeConv ? getCachedTranscript(activeConv.transcriptPath) : null;

  let globalCalls = 0;
  let globalFreshInput = 0;
  let globalCacheRead = 0;
  let globalOutput = 0;
  const sessionSummaries = [];

  for (const c of conversations.slice(0, 20)) {
    const m = getCachedTranscript(c.transcriptPath);
    if (!m) continue;
    const st = m.sessionTotals;
    globalCalls += st.turns;
    globalFreshInput += st.totalFreshInput;
    globalCacheRead += st.totalCacheRead;
    globalOutput += st.totalOutput;
    sessionSummaries.push({
      id: c.id,
      title: c.title,
      runState: c.runState,
      updatedAt: c.updatedAt,
      model: m.latestTurn?.model || 'unknown',
      turns: st.turns,
      workingSetTokens: m.workingSetTokens,
      modelLimit: m.modelLimit,
      cacheHitRate: st.overallCacheHitRate,
      totalFreshInput: st.totalFreshInput,
      totalCacheRead: st.totalCacheRead,
      totalOutput: st.totalOutput,
    });
  }

  const globalPromptTotal = globalFreshInput + globalCacheRead;
  const globalSummary = {
    sessionCount: sessionSummaries.length,
    totalCalls: globalCalls,
    totalFreshInput: globalFreshInput,
    totalCacheRead: globalCacheRead,
    totalOutput: globalOutput,
    overallCacheHitRate: globalPromptTotal > 0 ? globalCacheRead / globalPromptTotal : 0,
    sessions: sessionSummaries,
  };

  return {
    generatedAt: new Date().toISOString(),
    preferredLang: savedLang,
    activeConversation: activeConv
      ? {
          id: activeConv.id,
          title: activeConv.title,
          runState: activeConv.runState,
          updatedAt: activeConv.updatedAt,
        }
      : null,
    conversations: conversations.slice(0, 25).map((c) => ({
      id: c.id,
      title: c.title,
      runState: c.runState,
      updatedAt: c.updatedAt,
    })),
    metrics,
    globalSummary,
  };
}

function formatSummaryText(snapshot) {
  if (!snapshot.activeConversation || !snapshot.metrics) {
    return 'No local Antigravity conversation transcripts found under ~/.gemini/antigravity/brain/.';
  }
  const { activeConversation, metrics } = snapshot;
  const lt = metrics.latestTurn;
  const st = metrics.sessionTotals;
  const fillPct = ((metrics.workingSetTokens / metrics.modelLimit) * 100).toFixed(1);
  const latestCachePct = lt ? (lt.cacheHitRate * 100).toFixed(1) : '0.0';
  const totalCachePct = (st.overallCacheHitRate * 100).toFixed(1);

  return [
    `Context Monitor: ${activeConversation.title} (${activeConversation.id.slice(0, 8)})`,
    `Active Context: ${metrics.workingSetTokens.toLocaleString()} / ${metrics.modelLimit.toLocaleString()} tokens (${fillPct}%)`,
    lt
      ? `Latest Turn (#${lt.stepIndex}, ${lt.model}): fresh=${lt.inputTokens.toLocaleString()}, cache_read=${lt.cacheReadTokens.toLocaleString()} (${latestCachePct}% hit), output=${lt.outputTokens.toLocaleString()}`
      : 'No planner turns recorded yet.',
    `Session Totals (${st.turns} LLM calls, ${st.userPromptCount} prompts, ${st.totalToolCalls} tool calls): fresh_in=${st.totalFreshInput.toLocaleString()}, cache_read=${st.totalCacheRead.toLocaleString()} (${totalCachePct}% hit), out=${st.totalOutput.toLocaleString()}`,
  ].join('\n');
}

const server = new McpServer({
  name: 'context-window-monitor',
  version: '1.1.0',
});

const openSchema = z.object({
  conversationId: z
    .string()
    .optional()
    .describe('Optional conversation UUID to inspect. Defaults to the current or most recent conversation.'),
  lang: z
    .enum(['zh', 'en'])
    .optional()
    .describe('Optional UI language preference ("zh" or "en").'),
});

registerAppTool(
  server,
  'open_context_monitor',
  {
    title: 'Context Monitor',
    description:
      'Open the interactive Context Window Monitor panel showing context fill, token breakdown, prompt cache hit rate, model breakdown, per-turn telemetry, and top context consumers.',
    inputSchema: openSchema,
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Context Monitor' },
          { type: 'global', title: 'Context Monitor' },
        ],
      },
    },
  },
  async ({ conversationId, lang }) => {
    const snapshot = await buildSnapshot(conversationId, lang);
    return {
      content: [{ type: 'text', text: formatSummaryText(snapshot) }],
      structuredContent: snapshot,
    };
  },
);

server.registerTool(
  'refresh_context_monitor',
  {
    title: 'Refresh Context Monitor',
    description: 'App-only tool to fetch fresh context and cache telemetry or update UI language preference.',
    inputSchema: openSchema,
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ conversationId, lang }) => {
    const snapshot = await buildSnapshot(conversationId, lang);
    return {
      content: [{ type: 'text', text: formatSummaryText(snapshot) }],
      structuredContent: snapshot,
    };
  },
);

registerAppResource(
  server,
  'Context Window Monitor UI',
  APP_URI,
  {
    description: 'Interactive Context Window Monitor panel',
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => {
    const html = readFileSync(APP_HTML_PATH, 'utf8');
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

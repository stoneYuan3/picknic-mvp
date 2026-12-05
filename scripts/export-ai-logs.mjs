// Exports this project's Claude Code conversations to #doc/logs/ as AI-usage documentation (project requirement).
// Run with `npm run log:ai` (CLAUDE.md: the "LOG" command). Reads Claude Code's local transcripts in
// ~/.claude/projects/<project-slug>/*.jsonl and writes one Markdown file per session plus README.md.
// Keeps: user messages, Claude's replies, a one-line note per tool call, the user's answers and rejections.
// Drops: Claude's reasoning, raw tool output, subagent (sidechain) lines and bookkeeping records.
// Secrets are redacted before anything is written. Re-running rewrites every log.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '#doc', 'logs');
const projectsDir = join(homedir(), '.claude', 'projects');
const slug = root.replace(/[^A-Za-z0-9]/g, '-').toLowerCase();
const TIME_ZONE = 'America/Vancouver';
const SUMMARY_MAX = 120;

// ---------- redaction ----------
let redactions = 0;
const SECRET_PATTERNS = [
  /\b[0-9a-f]{48,}\b/gi, // long hex tokens (webhook secrets); git SHAs (40) and UUIDs stay readable
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, // JWTs
  /\bsb_(?:publishable|secret)_[\w-]+/g, // Supabase keys
  /\bsk-[\w-]{20,}/g, // API keys
  /\b[A-Za-z0-9_-]{80,}\b/g, // long base64url keys (e.g. VAPID)
];
const ASSIGNMENT = /\b([A-Z][A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*)\s*=\s*(?!\[REDACTED\])[^\s'"`]+/g;

function redact(text) {
  let out = text.replace(ASSIGNMENT, (_, name) => {
    redactions++;
    return `${name}=[REDACTED]`;
  });
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, () => {
      redactions++;
      return '[REDACTED]';
    });
  }
  return out;
}

// ---------- helpers ----------
const timeFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const when = (iso) => (iso ? timeFormat.format(new Date(iso)).replace(',', '') : '');

const truncate = (text, max = SUMMARY_MAX) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// Blocks the editor or harness injects into user messages; not something the user typed
const INJECTED = [
  /<system-reminder>[\s\S]*?<\/system-reminder>/g,
  /<ide_opened_file>[\s\S]*?<\/ide_opened_file>/g,
  /<ide_selection>[\s\S]*?<\/ide_selection>/g,
  /<command-message>[\s\S]*?<\/command-message>/g,
  /<local-command-stdout>[\s\S]*?<\/local-command-stdout>/g,
];

function cleanUserText(text) {
  let out = text;
  for (const pattern of INJECTED) out = out.replace(pattern, '');
  out = out.replace(/<pasted_content[^>]*>/g, '').replace(/<\/pasted_content[^>]*>/g, '');
  out = out.replace(/<command-name>([\s\S]*?)<\/command-name>/g, 'Command: $1');
  return out.trim();
}

function toolSummary(name, input = {}) {
  const firstLine = (s) => String(s).split('\n')[0];
  const detail =
    input.description ??
    input.file_path ??
    input.path ??
    (input.command ? `\`${firstLine(input.command)}\`` : undefined) ??
    input.pattern ??
    input.query ??
    input.prompt ??
    '';
  return truncate(`${name}${detail ? `: ${firstLine(detail)}` : ''}`);
}

function toolResultText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');
  return '';
}

// ---------- one session ----------
function renderSession(file) {
  const records = readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const sessionId = basename(file, '.jsonl');
  const title = records.filter((r) => r.type === 'ai-title').at(-1)?.aiTitle ?? 'Untitled session';
  const dialogue = records.filter((r) => (r.type === 'user' || r.type === 'assistant') && !r.isSidechain && r.message);
  if (dialogue.length === 0) return null;

  const times = dialogue.map((r) => r.timestamp).filter(Boolean).sort();
  const branches = [...new Set(dialogue.map((r) => r.gitBranch).filter(Boolean))];
  const models = [...new Set(dialogue.map((r) => r.message.model).filter((m) => m && !m.startsWith('<')))];
  const toolNames = new Map(); // tool_use id -> tool name, to label answers and rejections

  const lines = [];
  let userMessages = 0;
  let lastSpeaker = null;

  const speaker = (who, iso) => {
    if (lastSpeaker === who) return;
    lastSpeaker = who;
    lines.push('', `### ${who}${iso ? ` · ${when(iso)}` : ''}`, '');
  };

  for (const record of dialogue) {
    const { content } = record.message;

    if (record.type === 'user') {
      if (typeof content === 'string') {
        if (content.startsWith('<task-notification>')) continue; // background task finished: harness message
        const text = cleanUserText(content);
        if (!text) continue;
        speaker('User', record.timestamp);
        lines.push(text);
        userMessages++;
        continue;
      }
      for (const block of content) {
        if (block.type === 'text') {
          const text = cleanUserText(block.text);
          if (!text || text.startsWith('<task-notification>')) continue;
          speaker('User', record.timestamp);
          lines.push(text.startsWith('[Request interrupted') ? `_${text}_` : text);
          userMessages++;
        } else if (block.type === 'image') {
          speaker('User', record.timestamp);
          lines.push('_[image]_');
        } else if (block.type === 'tool_result') {
          const tool = toolNames.get(block.tool_use_id);
          const text = toolResultText(block.content);
          if (text.includes("doesn't want to proceed with this tool use")) {
            const reason = text.split('provided the following reason for the rejection:')[1]?.trim();
            speaker('User', record.timestamp);
            lines.push(`> Rejected ${tool ?? 'the action'}${reason ? `: ${reason.split('\n')[0]}` : '.'}`);
          } else if (tool === 'AskUserQuestion' && /The user answered|Your questions have been answered/.test(text)) {
            // Keep the "question"="answer" pairs; drop the instruction sentence the tool appends
            const answers = text
              .split('\n')[0]
              .replace(/^(The user answered|Your questions have been answered):\s*/, '')
              .replace(/\.\s*(Read the answers carefully|You can now continue)[\s\S]*$/, '')
              .trim();
            speaker('User', record.timestamp);
            lines.push(`> Answered: ${answers}`);
          } else if (tool === 'ExitPlanMode' && text.startsWith('User has approved')) {
            speaker('User', record.timestamp);
            lines.push('> Approved the plan.');
          }
        }
      }
      continue;
    }

    // assistant
    for (const block of Array.isArray(content) ? content : []) {
      if (block.type === 'text' && block.text.trim()) {
        speaker('Claude', record.timestamp);
        lines.push(block.text.trim(), '');
      } else if (block.type === 'tool_use') {
        toolNames.set(block.id, block.name);
        speaker('Claude', record.timestamp);
        lines.push(`- 🔧 ${toolSummary(block.name, block.input)}`);
      }
    }
  }

  const header = [
    `# ${title}`,
    '',
    `- Session: \`${sessionId}\``,
    `- Time (${TIME_ZONE}): ${when(times[0])} → ${when(times.at(-1))}`,
    branches.length ? `- Git branch(es): ${branches.map((b) => `\`${b}\``).join(', ')}` : null,
    models.length ? `- Model(s): ${models.map((m) => `\`${m}\``).join(', ')}` : null,
    '',
    '_Exported from Claude Code transcripts by `npm run log:ai`. Claude’s reasoning and raw tool output are omitted;',
    'each 🔧 line is one action Claude took. Secrets are replaced with [REDACTED]._',
  ].filter((l) => l !== null);

  const date = dateFormat.format(new Date(times[0]));
  const fileName = `${date}_${sessionId.slice(0, 8)}.md`;
  return {
    fileName,
    date,
    title,
    userMessages,
    body: redact(`${header.join('\n')}\n${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`),
  };
}

// ---------- all sessions ----------
const folders = readdirSync(projectsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name.toLowerCase() === slug)
  .map((d) => join(projectsDir, d.name));
if (folders.length === 0) {
  console.error(`No Claude Code transcripts found for this project in ${projectsDir} (looked for "${slug}").`);
  process.exit(1);
}

const sessions = folders
  .flatMap((folder) => readdirSync(folder).filter((f) => f.endsWith('.jsonl')).map((f) => join(folder, f)))
  .map(renderSession)
  .filter(Boolean)
  .sort((a, b) => a.fileName.localeCompare(b.fileName));

mkdirSync(outDir, { recursive: true });
for (const session of sessions) writeFileSync(join(outDir, session.fileName), session.body);

const index = [
  '# AI usage log',
  '',
  'Conversations with Claude Code (Anthropic) while building Picknic, one file per session. Generated by',
  '`npm run log:ai` (`scripts/export-ai-logs.mjs`) from the transcripts Claude Code keeps on the developer’s machine,',
  'so it covers sessions run there. Claude’s reasoning and raw tool output are omitted, and secrets are redacted.',
  '',
  '| Date | Session | Messages from the developer | File |',
  '|---|---|---|---|',
  ...sessions.map((s) => `| ${s.date} | ${s.title.replace(/\|/g, '\\|')} | ${s.userMessages} | [${s.fileName}](${s.fileName}) |`),
  '',
].join('\n');
writeFileSync(join(outDir, 'README.md'), redact(index));

for (const session of sessions) console.log(`wrote #doc/logs/${session.fileName} (${session.userMessages} messages)`);
console.log(`wrote #doc/logs/README.md · ${redactions} secret(s) redacted`);

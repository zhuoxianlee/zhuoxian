#!/usr/bin/env node
// Prints or installs zero-token Claude Code hooks that POST lifecycle events to Agent Office HQ.
//   node scripts/setup-hooks.mjs                 → print the hooks JSON + curl test command
//   node scripts/setup-hooks.mjs --install [dir] → merge into <dir>/.claude/settings.json (default: cwd)
//   node scripts/setup-hooks.mjs --install --global → merge into ~/.claude/settings.json
//   node scripts/setup-hooks.mjs --uninstall [dir|--global]
//   --port 4310   change the server port
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const portIdx = args.indexOf('--port');
const PORT = portIdx >= 0 ? Number(args[portIdx + 1]) : 4310;
const URL = `http://localhost:${PORT}/api/events`;
const MARK = `localhost:${PORT}/api/events`;

// -o /dev/null + 204 response = no stdout → nothing is added to the model context (zero tokens).
// `|| true` keeps Claude Code working when the office server is not running.
const COMMAND =
  process.platform === 'win32'
    ? `curl -s -o NUL -m 2 -X POST ${URL} -H "Content-Type: application/json" --data-binary @- || exit 0`
    : `curl -s -o /dev/null -m 2 -X POST ${URL} -H 'Content-Type: application/json' --data-binary @- || true`;

const EVENTS = [
  ['SessionStart', null],
  ['UserPromptSubmit', null],
  ['SubagentStart', '*'],
  ['PreToolUse', '*'],
  ['PostToolUse', '*'],
  ['PermissionRequest', '*'],
  ['SubagentStop', '*'],
  ['Stop', null],
];

function hooksBlock() {
  const hooks = {};
  for (const [name, matcher] of EVENTS) {
    const entry = { hooks: [{ type: 'command', command: COMMAND, timeout: 5 }] };
    hooks[name] = [matcher ? { matcher, ...entry } : entry];
  }
  return hooks;
}

function target() {
  if (flag('--global')) return path.join(os.homedir(), '.claude', 'settings.json');
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port');
  return path.join(path.resolve(dir ?? process.cwd()), '.claude', 'settings.json');
}

function load(file) {
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`✗ ${file} is not valid JSON: ${e.message}`);
    process.exit(1);
  }
}

function isOurs(group) {
  return group?.hooks?.some((h) => typeof h.command === 'string' && h.command.includes(MARK));
}

function strip(settings) {
  if (!settings.hooks) return settings;
  for (const [name, groups] of Object.entries(settings.hooks)) {
    if (!Array.isArray(groups)) continue;
    const kept = groups.filter((g) => !isOurs(g));
    if (kept.length) settings.hooks[name] = kept;
    else delete settings.hooks[name];
  }
  if (!Object.keys(settings.hooks).length) delete settings.hooks;
  return settings;
}

function save(file, settings) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.writeFileSync(file, JSON.stringify(settings, null, 2) + '\n');
}

if (flag('--install')) {
  const file = target();
  const settings = strip(load(file));
  settings.hooks ??= {};
  for (const [name, groups] of Object.entries(hooksBlock())) {
    settings.hooks[name] = [...(settings.hooks[name] ?? []), ...groups];
  }
  save(file, settings);
  console.log(`✓ Installed ${EVENTS.length} zero-token hooks into ${file}`);
  console.log(`  (backup: ${file}.bak if the file existed). Restart Claude Code to load them.`);
} else if (flag('--uninstall')) {
  const file = target();
  save(file, strip(load(file)));
  console.log(`✓ Removed Agent Office hooks from ${file}`);
} else {
  console.log('# Add this "hooks" block to .claude/settings.json (or run with --install):\n');
  console.log(JSON.stringify({ hooks: hooksBlock() }, null, 2));
  console.log('\n# Custom runner / smoke test (any language that can POST JSON works):');
  console.log(`curl -s -X POST ${URL} -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"hook_event_name":"PreToolUse","agent_id":"backend","agent_type":"backend","tool_name":"Bash","tool_input":{"command":"npm test"}}'`);
  console.log('\n# 9-Council custom events:');
  console.log(`curl -s -X POST ${URL} -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"hook_event_name":"Say","agent_id":"council-risk","text":"止损线：两周内没有 10% 用户用 priority 就回滚"}'`);
}

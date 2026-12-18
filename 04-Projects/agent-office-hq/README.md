---
type: project
status: drafting
deadline: 2026-12-15
tags: [claude-code, three.js, react-three-fiber, multi-agent, 9-council]
---
# Agent Office HQ

A local-first 3D office that shows your Claude Code agents working, live.
**Zero model tokens:** hooks `curl` JSON to a local server, and the scene is plain three.js.

```
npm install
npm run dev          # hook server :4310  +  3D client http://localhost:5173
npm run build        # server syntax check + tsc + vite build
```

## How it works (simple version)

```
Claude Code ──hook (curl, no output)──► server :4310 ──WebSocket──► 3D office (browser)
   PreToolUse {tool:"Edit", file}          normalize           agent walks to desk → Typing
```

- **Hook** = a small command Claude Code runs on each event (e.g. before a tool).
  Ours only sends JSON with `curl -o /dev/null`. It prints nothing, so **0 tokens** go into Claude's context.
- **Normalizer** (`shared/normalize.js`) turns raw hook JSON into one flat event. The server and the browser demo both use it.
- **Director** (`client/src/sim/director.ts`) turns events into behaviour. Example: `PermissionRequest` → raise hand + amber ring.

## Connect Claude Code

```
node scripts/setup-hooks.mjs                       # print the hooks JSON
node scripts/setup-hooks.mjs --install ~/my-repo   # merge into ~/my-repo/.claude/settings.json (.bak kept)
node scripts/setup-hooks.mjs --install --global    # ~/.claude/settings.json
node scripts/setup-hooks.mjs --uninstall ~/my-repo
```

Events used: `SessionStart`, `UserPromptSubmit`, `SubagentStart`, `PreToolUse`, `PostToolUse`,
`PermissionRequest`, `SubagentStop`, `Stop`. Sub-agent tool calls carry `agent_id` / `agent_type`,
so each sub-agent gets its own character and desk. Names like `backend`, `frontend`, `qa`/`test` and `research`
reuse the matching team member. Other names spawn a new agent at a free desk.

**Any other runner:** POST JSON to `http://localhost:4310/api/events`, e.g.
`{"hook_event_name":"PreToolUse","agent_id":"w1","agent_type":"backend","tool_name":"Bash","tool_input":{"command":"npm test"}}`.
Extra custom events: `Say` (`text`), `Move` (`target`: `lounge|desk|whiteboard|exit|<spotId>`), `CouncilPhase`, `CouncilEnd`.

## 9-Council inside the office

The `anthropic-skills:council` skill runs as 9 members in the **Conference room**:

1. A prompt containing `council` / `委员会` / `推演` → the 9 members walk in and take seats (6 chairs, presenter spot, 2 standing).
2. The `Stop` hook carries `last_assistant_message`, which is the council's markdown answer. The office **parses it**
   (`sim/councilParser.ts`) and replays it: each member speaks their own part, phase by phase (本质与基准 → 多维推演与对抗 → 最终定案).
3. The 决策整合者 (Decision Integrator)'s verdict goes on the presentation screen. The 执行者 (Executor) walks to the Lead's Kanban board and posts the action items there.

No extra tokens are used. It only re-uses the answer Claude already wrote. Try it offline with **Convene 9-Council**.

## Features

| Area | What you get |
|---|---|
| Floor | 24×18 grid. 5 rooms + hallway/atrium. Solid N/W walls with windows. S/E walls open (cutaway). Aluminum-framed glass partitions with doorways |
| Style | All `meshStandardMaterial` with `flatShading: true`. Low-facet cylinders, dodecahedron heads, icosahedron plants |
| Characters | Articulated (hips/torso/head/shoulders/elbows/hips/knees). Hair styles, hoodie/blazer/rolled-sleeve/vest/sweater, glasses, beards, headphones, role badge |
| Animation | 11 states: Idle, Walking, Running, SittingIdle, Typing, WhiteboardPlanning, Talking, HandingOff, WaitingApproval, Celebrating, CoffeeBreak. `useFrame`, delta-clamped pose blending |
| Navigation | A* on the grid. Walls block **edges** between cells (doors stay open). Furniture blocks cells. No corner cutting. String-pulled paths |
| Cameras | Director (orbit; click agent/room to fly there) · **Tab** → Walk In (eye height 1.65, WASD, Shift sprint, collision). Walk near an agent to see their file/command readout |
| Screens | Live canvas monitors (code / terminal / read), strategy screen, Kanban (TodoWrite), QA board (`60/60`), presentation screen |
| HUD | Live/Demo indicator, active sub-agents, camera toggle, demos, inspector (tool stream, agent tree, files, station), task feed, approval banner |
| Assets | 100% procedural. Optional `.glb` drop-in: `client/src/assets/modelRegistry.ts` + `client/public/models/` |

## Verified (2026-11-28)

- `npm run build`: 0 TypeScript errors. Vite build OK. No external asset URLs.
- `npm run dev`: server `:4310` + client `:5173`. Headless Chromium run shows no console errors.
- Every spot (39) is reachable by A* from the lounge. Glass walls block, doorways pass.
- Live path tested: raw hook JSON → server → WS → office (spawn, approval banner, `42/42` QA board).
- Y = 0: floor planes at 0, base slab top at -0.02, rugs/rings use polygon offset. Seated hips at 0.5 put the feet exactly on 0.

## Layout

```
server/index.mjs           http + ws (POST /api/events, GET /api/health, GET /api/state, POST /api/reset)
shared/normalize.js        hook JSON → NormalizedEvent (+ .d.ts)
scripts/setup-hooks.mjs    print / install / uninstall hooks
client/src/world/          layout.ts (rooms, walls, furniture, spots) · nav.ts (grid, A*, collision)
client/src/sim/            director.ts · scenarios.ts · demoPlayer.ts · roster.ts · councilParser.ts
client/src/scene/          Office, props, CharacterBody, pose (11 states), AgentActor, CameraRig, WorkstationReadout
client/src/hud/            TopBar, Inspector, ApprovalBanner, CouncilPanel, Overlays
```

Note: the office runs on your own computer. A cloud container's `localhost` is not reachable from your browser.

# Optional .glb models

The office is 100% procedural and needs nothing here. To use your own assets:

1. Drop files here, e.g. `desk.glb`, `couch.glb`, `office_worker.glb` (Mixamo-rigged, with clips).
2. Open `client/src/assets/modelRegistry.ts` and set `enabled: true` for each file you added.
3. For characters, map the 11 office states to the clip names in your file (`clips: { Typing: 'Typing', … }`).

Models should be in metres with the bottom at Y = 0 and the front facing +Z (use `rotY` / `y` to fix).
If a file is missing or broken, the procedural model is used automatically.

# Tetris

Classic NES-style Tetris with a modern feel (SRS rotation + wall kicks, ghost
piece, hold, 7-bag randomizer, lock delay, combo/back-to-back scoring). One
TypeScript game engine, three hosts:

- **Chrome extension** (Manifest V3) — click the toolbar icon, play in the popup.
- **VS Code extension** — run `Tetris: Play` from the Command Palette.
- **LAN multiplayer** — a browser client + Node server for up to 4 players
  versus battle on the same local network (see
  [LAN multiplayer](#lan-multiplayer) below).

The single-player hosts are fully offline, use plain HTML5 Canvas (no game
frameworks), and share every line of gameplay logic from `shared/` — as does
the multiplayer client.

Repo: https://github.com/AjayKarki/tetris (private)

## Getting the code

```
git clone git@github.com:AjayKarki/tetris.git
cd tetris
npm install
npm run build
```

That's it — see [Installation](#installation) below for what `npm run build`
does, and the two sections after it for loading each extension.

## Controls

| Key | Action |
| --- | --- |
| `←` / `→` | Move left / right |
| `↓` | Soft drop |
| `Space` | Hard drop |
| `↑` | Rotate clockwise |
| `Z` | Rotate counter-clockwise |
| `P` | Pause / resume |
| `R` | Restart |

## Project architecture

```
tetris/
├── shared/              # The game engine — used by both extensions, unmodified.
│   ├── types.ts         # Shared types/constants (PieceType, GameConfig, GameSnapshot, ...)
│   ├── pieces.ts        # SRS piece cell tables, colors, spawn positions
│   ├── random.ts        # RandomBag — modern 7-bag randomizer
│   ├── board.ts         # Board — grid state, collision queries, line clearing
│   ├── collision.ts     # Movement/ghost/grounded helpers built on Board
│   ├── rotation.ts      # SRS rotation + wall kick tables (JLSTZ and I)
│   ├── scoring.ts       # ScoreManager (combo/back-to-back/levels) + gravity curve
│   ├── audio.ts         # Procedural Web Audio sound effects (no audio assets)
│   ├── input.ts         # InputManager — keyboard -> held state + discrete events
│   ├── engine.ts        # Game — ties it all together; the only class hosts drive
│   ├── renderer.ts      # Renderer — pure canvas drawing from a GameSnapshot
│   └── protocol.ts      # Client<->server message types for LAN multiplayer
│
├── chrome-extension/    # Manifest V3 popup host
│   ├── manifest.json
│   ├── popup.html / popup.css / popup.ts
│   ├── icons/           # Generated PNG toolbar icons (16/32/48/128)
│   ├── assets/
│   └── shared/          # Generated: a vendored copy of the compiled engine
│
├── vscode-extension/    # VS Code webview host
│   ├── package.json     # Extension manifest (contributes "Tetris: Play")
│   ├── extension.ts     # Activation, WebviewPanel, globalState high-score bridge
│   ├── media/icon.svg
│   └── webview/
│       ├── index.html   # Templated with CSP/nonce/URIs by extension.ts
│       ├── app.ts        # Boots Game+Renderer inside the webview
│       ├── style.css     # Uses VS Code theme CSS variables (light/dark aware)
│       └── shared/       # Generated: a vendored copy of the compiled engine
│
├── web-client/          # Browser client for LAN multiplayer (static, server-hosted)
│   ├── index.html       # Join / lobby / game screens
│   ├── app.ts           # Boots Game+Renderer for your own board, network wiring
│   ├── network.ts       # Thin WebSocket <-> ServerMessage/ClientMessage wrapper
│   ├── style.css
│   └── shared/          # Generated: a vendored copy of the compiled engine
│
├── server/              # LAN multiplayer server (Node)
│   ├── server.ts        # HTTP static file server + WebSocket upgrade
│   ├── room.ts          # Single-room player roster, match state, attack routing
│   └── shared/          # Generated: a vendored copy of the compiled engine
│
├── scripts/             # Node build helpers (copy/package/launch/clean)
├── package.json          # npm scripts orchestrating the whole build
└── tsconfig.base.json    # Shared strict TS compiler options
```

### Why the engine is "vendored" into each extension

Chrome extensions can only load files that live inside the folder you select
as the extension root, and an installed VS Code extension only ships what's
inside its own package. A relative import reaching outside either folder
(`../shared/...`) would work in this monorepo checkout but break the moment
the extension is packaged or installed elsewhere. So the build compiles
`shared/*.ts` once, and copies the compiled `.js`/`.d.ts` output into
`chrome-extension/shared/` and `vscode-extension/webview/shared/`
(`scripts/copy-shared.mjs`). Those two folders are generated — never edit
them directly, edit `shared/` and rebuild. There is no bundler; everything
runs as plain ES modules loaded by `<script type="module">`.

## Installation

```
npm install
npm run build
```

`npm run build` compiles `shared/`, vendors it into both extensions, and
compiles `chrome-extension/popup.ts` and `vscode-extension/{extension.ts,webview/app.ts}`.

## Loading the Chrome extension

1. `npm run build:chrome` (or `npm run build`)
2. Open `chrome://extensions/` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `chrome-extension/` folder
5. Click the Tetris icon in the toolbar to play

`npm run chrome` does steps 1 and (best-effort) opens `chrome://extensions/`
for you, then prints these steps — Chrome has no CLI to load an unpacked
extension directly, so the "Load unpacked" click is always manual.

High scores are stored via `chrome.storage.local`.

## Installing the VS Code extension

**Option A — Extension Development Host (no packaging needed):**

```
npm run vscode
```

This builds the extension and launches VS Code with
`--extensionDevelopmentPath=vscode-extension` via the `code` CLI. If `code`
isn't on your PATH, open this repo in VS Code and press `F5` (a
"Run Tetris Extension" launch config is included in `.vscode/launch.json`).

Then run **Tetris: Play** from the Command Palette (`Cmd/Ctrl+Shift+P`).

**Option B — install a packaged `.vsix`:**

```
npm run package:vscode
```

Produces `dist-packages/tetris-vscode-extension.vsix`. In VS Code, run
**Extensions: Install from VSIX...** from the Command Palette and select it.

High scores persist via `context.globalState`, keyed per-machine. The webview
adapts automatically to your current color theme (light/dark/high-contrast).

## LAN multiplayer

Up to 4 players on the same local network can play a versus match: clearing
2 or more lines sends "garbage" rows to a random opponent still in the game;
last player standing wins. One player hosts, everyone else joins from a
browser (desktop or phone) — no extension install needed for that.

**To host:**

```
npm run host
```

This builds the web client + server and starts listening on port 7777 (or
`PORT=<n> npm run host` to use a different one), then prints the LAN
addresses to share, e.g.:

```
Share one of these with the other players on your LAN (up to 4 total):

  http://192.168.1.42:7777
```

Everyone on the same Wi-Fi/LAN (including the host) opens that address in a
browser, enters a name, and joins the lobby. Once 2–4 players are in, any
player can click **Start Match**. Each player's own board plays full-size;
opponents' boards are shown live as small read-only panels alongside it.

This only works when all players are on the same local network (same Wi-Fi
or router) — it does not work over the public internet, and there's no
matchmaking or account system, by design (it's one ad-hoc room per host).

## Publishing

Both stores require an account only you can create — these steps can't be
run on your behalf.

**Chrome Web Store:**

1. One-time $5 registration at the
   [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
2. `npm run package:chrome` → upload the resulting
   `dist-packages/tetris-chrome-extension.zip`.
3. Fill in the listing (description, category, screenshots) and submit for review.

**VS Code Marketplace:**

1. Create an Azure DevOps org + Personal Access Token (PAT, "Marketplace: Manage"
   scope) at [dev.azure.com](https://dev.azure.com).
2. Register a real publisher id at the
   [Marketplace management page](https://marketplace.visualstudio.com/manage)
   (or `npx vsce create-publisher <id>`), then replace `"publisher": "local-dev"`
   in `vscode-extension/package.json` with it, and remove `"private": true`.
3. Make the GitHub repo public (it's currently **private** — the Marketplace
   listing's "repository" link won't resolve for anyone else while it stays
   private): `gh repo edit AjayKarki/tetris --visibility public`.
4. `npx vsce login <publisher>` (pastes in your PAT), then from
   `vscode-extension/`: `npx vsce publish`.

`vscode-extension/package.json` already has `"license": "MIT"`,
`"icon": "media/icon.png"` (regenerate via `npm run generate:icons` if you
change the icon design), and a `"repository"` field pointing at this repo —
all required by the Marketplace listing.

## Development

```
npm run watch
```

Watches `shared/`, `chrome-extension/`, and `vscode-extension/` concurrently.
Whenever the shared engine's compiled output changes, it's automatically
re-copied into both extensions. Reload the Chrome popup (close/reopen it) or
reload the VS Code webview (`Developer: Reload Webview` or close/reopen the
panel) to pick up changes — there's no HMR, since there's no bundler.

## Build scripts

| Script | What it does |
| --- | --- |
| `npm install` | Install dev dependencies (TypeScript, `@types/*`, `@vscode/vsce`) |
| `npm run build` | Full build: shared engine + both extensions + web client + server |
| `npm run watch` | Watch-mode build for all projects |
| `npm run package` | Build, then produce a Chrome `.zip` and a VS Code `.vsix` in `dist-packages/` |
| `npm run chrome` | Build the Chrome extension and open `chrome://extensions/` |
| `npm run vscode` | Build the VS Code extension and launch an Extension Development Host |
| `npm run host` | Build the web client + server and start the LAN multiplayer server |
| `npm run clean` | Remove all compiled/generated output |
| `npm run generate:icons` | Regenerate the Chrome toolbar icons and the VS Code Marketplace icon |

## Gameplay features

- 10×20 board (plus 2 hidden buffer rows for spawning, standard practice)
- Modern 7-bag randomizer (each bag of 7 pieces is shuffled and fully dealt
  before the next bag is drawn — no more than one duplicate-look in a row)
- Super Rotation System (SRS) with full wall-kick tables for J/L/S/T/Z and I
- Ghost piece, hold (with one hold per piece until it locks), 5-piece next queue
- Lock delay (500ms, capped at 15 move/rotate resets to prevent infinite spin)
- Line-clear flash animation before rows collapse
- Level-based gravity curve (Tetris Guideline formula), combo scoring, and a
  1.5x back-to-back Tetris bonus
- Persistent high score (per-platform storage, see above)
- FPS-independent simulation (`Game.update(dtMs, input)` — all timers are
  delta-time based, not frame-count based) and responsive canvas resizing
- Procedural sound effects synthesized with the Web Audio API — no audio
  assets are shipped
- LAN multiplayer versus mode: clearing 2+ lines sends garbage rows (with a
  single random gap) to an opponent, shown as a red warning bar before it's
  inserted; last player standing wins (see [LAN multiplayer](#lan-multiplayer))

## Code quality

Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`,
`noImplicitReturns`, `noFallthroughCasesInSwitch`) across all three projects,
with rendering (`Renderer`), input capture (`InputManager`), and simulation
(`Game`/`Board`/`ScoreManager`/`RandomBag`) kept in separate, single-purpose
modules and no global state.

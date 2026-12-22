<div align="center">

# monopane

**Turn any codebase, website, or product doc into one project documentation canvas that people can read — and pass around**

Schema · architecture · flow · runtime logic · sequence · dataflow, on a single diagram

[![CI](https://github.com/boommanpro/monopane/actions/workflows/ci.yml/badge.svg)](https://github.com/boommanpro/monopane/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-22b573?logo=github&logoColor=white)](https://boommanpro.github.io/monopane/)
[![GitHub Stars](https://img.shields.io/github/stars/boommanpro/monopane?style=social)](https://github.com/boommanpro/monopane/stargazers)

[中文](./README.md) | **English**

[Try it online](https://boommanpro.github.io/monopane/) · [Three ways to use it](#three-ways-to-use-it) · [Example canvases](#example-canvases) · [FAQ](#faq) · [Development](./docs/development.md)

<img src="./docs/images/hero.png" alt="monopane editor showing the architecture area in the dark theme" width="100%" />

</div>

## What is monopane

> Taking over an unfamiliar repository means walking directories, reading the README and tracing call chains just to piece together "what does this look like, and how does a request travel". Explaining it to someone else means drawing it all over again — and then figuring out where the diagram lives and who keeps it up to date.

monopane pins "explaining a project" down to **one canvas, six areas, one JSON contract**:

- **Draw it yourself, like on a whiteboard**: open a browser and drag nodes, connect them and edit fields — nothing to install;
- **Let AI read the code and generate it**: the bundled [monopane-build](./.agents/skills/monopane-build/SKILL.md) skill turns one sentence to your coding agent into a canvas a few minutes later;
- **Share it as a single file**: export a standalone offline HTML file that anyone can double-click, zoom and navigate — no network required.

| What you want to do                        | How monopane helps                                                                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Onboard onto an unfamiliar repo            | Let AI scan the code for the big picture; walk through it area by area, `Ctrl + K` to find a node, click to trace upstream / downstream |
| Brief newcomers, run a tech talk           | Use **simulation** to walk a request along the flow, or **demo mode** to advance layer by layer                                         |
| Write project docs, review an architecture | Export offline HTML, a share card, PNG / SVG for wikis, issues or slides                                                                |
| Map out a product, website or PRD          | Area titles are customizable, so you can organise by "what it does / how to use it / key interactions"                                  |

## Try it online

Nothing to install — a fictional e-commerce system is loaded as the built-in sample:

| Entry     | URL                                             | Purpose                                                                                  |
| --------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Editor    | <https://boommanpro.github.io/monopane/>        | Draw, edit, import / export, simulate                                                    |
| Read-only | <https://boommanpro.github.io/monopane/viewer/> | The same read-only UI used by offline HTML; online it shows the built-in sample, no data |

Up to speed in 30 seconds:

1. Click the area tabs at the top to switch between Database / Architecture / Flow / Runtime / Sequence / Dataflow;
2. Press `Ctrl + K` to search nodes; click any node to highlight its downstream and dim the rest;
3. Hit ▶ in the top-right to simulate a request travelling along the flow; press `?` for all shortcuts.

Links can point at an exact spot: `#/group-flow` selects an area, `#focus=<node id>` focuses a node, `?readonly=1` opens read-only, `?theme=dark` picks a theme. For example: <https://boommanpro.github.io/monopane/?theme=dark#/group-arch>

## Three ways to use it

### 1. Open the editor and draw

- Click the `+` on a node and pick a node type — the new node is connected for you. You can also drag a line onto empty space and pick there.
- Edit titles, fields and branch conditions in the property panel; changes apply instantly. Undo / redo is supported.
- 19 content node types: database tables / views, architecture components, 8 flow nodes, 2 runtime nodes, sequence participants / messages, 3 dataflow nodes, and notes.
- Everything is saved automatically in your browser, so a refresh loses nothing. Restore the sample or clear the canvas at any time.

### 2. Let AI read the code and generate it

The bundled [monopane-build](./.agents/skills/monopane-build/SKILL.md) skill turns "read a repo → produce a canvas" into a fixed procedure: scan DDL / ORM files for tables, derive architecture from directory layers, trace one main path for the flow, then auto-layout and validate with scripts. Input can be a **local repo path, a GitHub URL, a website URL, a product doc, or pasted text**.

Set it up (Node.js >= 20):

```bash
# The clone is only here to fetch the skill directory; delete it afterwards
git clone --depth 1 https://github.com/boommanpro/monopane.git /tmp/monopane

# Copy the skill into your coding agent's skills directory (Claude Code shown here)
mkdir -p ~/.claude/skills
cp -R /tmp/monopane/.agents/skills/monopane-build ~/.claude/skills/monopane-build
```

The skill is self-contained: no `pnpm install`, no dependency on the monopane repo itself. The first build downloads the read-only template (about 4 MB) from the GitHub Release and caches it under `~/.cache/monopane/`; from then on it works offline (`MONOPANE_OFFLINE=1`). Proxy settings such as `HTTPS_PROXY` are picked up automatically.

Then, in any project, tell the agent:

```text
Use monopane-build to analyse this repository and generate a project documentation canvas
Use monopane-build on https://github.com/<owner>/<repo> and map the database, architecture and main flow
Turn this website's landing page and PRD into a product canvas
```

You get two files: `<project>-canvas.json` (re-importable into the editor) and `<project>-canvas.html` (an offline canvas that opens on double-click).

### 3. Export and share with anyone

| Format       | How to use it                                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline HTML | **Recommended**. A single file with JS / CSS / fonts inlined; double-click to open, zoom and switch areas. Send it to a colleague, commit it under `docs/`, host it anywhere static |
| Share card   | A 1280 × 720 PNG: canvas thumbnail + title + node / edge / area stats — handy for slides                                                                                            |
| PNG / SVG    | High-res screenshot, 1x / 2x vector rendering, copy to clipboard; SVG stays sharp at any zoom                                                                                       |
| JSON         | The full canvas with `schemaVersion`; re-importable, and commit-friendly so it can be reviewed alongside code                                                                       |

You can also build the offline HTML from a canvas JSON on the command line, without opening the editor:

```bash
pnpm --filter @monopane/app build:standalone <canvas.json> [output.html]
```

With only the skill installed and no clone of the repo, this works just as well:

```bash
node ~/.claude/skills/monopane-build/scripts/canvas.mjs build <canvas.json> [output.html]
```

## One canvas, six areas

Each area answers one fixed question. Node types and edge semantics are pinned by the contract, so every canvas can be validated by machine and generated reliably by AI. Area titles are customizable — the same canvas can describe a code repository or a product document. Full rules: [canvas-schema.md](./docs/canvas-schema.md) (Chinese).

| Area                 | Question it answers                                                 | Node types                                                                                                       | Edge kind     |
| -------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------- |
| Database & relations | Which tables and views? Fields, keys, relations?                    | `db-table` `db-view`                                                                                             | `db-relation` |
| Project architecture | Which layers? Who depends on whom? Which tech stack?                | `arch-component`                                                                                                 | `dependency`  |
| Code flow            | How does one core request travel? Branches, parallelism, sub-flows? | `flow-start` `flow-step` `flow-decision` `flow-subprocess` `flow-parallel` `flow-delay` `flow-notify` `flow-end` | `flow`        |
| Runtime logic        | How does the process boot? What is the request lifecycle?           | `runtime-event` `runtime-scheduled` plus flow nodes                                                              | `flow`        |
| Sequence diagram     | Who calls whom, and when?                                           | `seq-participant` `seq-message`                                                                                  | `flow`        |
| Dataflow diagram     | Where does data come from, how is it processed, where does it land? | `df-source` `df-transform` `df-store`                                                                            | `flow`        |

`note` nodes can be dropped into any area for extra explanation.

| Project architecture                                 | Database & relations                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| ![Project architecture](./docs/images/area-arch.png) | ![Database & relations](./docs/images/area-db.png)                 |
| **Code flow**                                        | **Runtime logic**                                                  |
| ![Code flow](./docs/images/area-flow.png)            | ![Runtime logic](./docs/images/area-runtime.png)                   |
| **Dataflow diagram**                                 | **Sequence diagram**                                               |
| ![Dataflow diagram](./docs/images/area-df.png)       | Try it online: <https://boommanpro.github.io/monopane/#/group-seq> |

## Features

| Category   | What you get                                                                                                                                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading    | Area tabs show one area at a time; three reading depths — zoom out for titles only, zoom past 140% for every field; click the legend to dim everything except one node type                                           |
| Exploring  | `Ctrl + K` node search; click a node to highlight its downstream; upstream / downstream reachability; main-path highlight (entry → happy end); layer-by-layer demo mode; `#focus=<node id>` deep links                |
| Flow       | The flow area lays itself out from its edges: column = depth, main path on one straight line, branches hanging below, with a "stage" axis on top; simulation follows each decision's default branch at 0.5x / 1x / 2x |
| Validation | "Canvas structure check" lists contract violations; "Compare with a document" shows nodes / edges added, removed or changed between two canvases                                                                      |
| Appearance | Light / dark / ocean / forest themes plus follow-system; edges are coloured by semantics (database relation, dependency, control flow) with matching label backplates                                                 |
| Languages  | Full Simplified Chinese and English UI, switchable from the "Language" menu at the top-right of the toolbar; `?lang=en-US` in the URL pins it, and exported offline HTML supports both too                            |
| Editing    | Free dragging, multi-select, grouping, snap guides; a property form for every node type; undo / redo; autosaved in your browser, never uploaded to any server                                                         |

The four themes, on the same architecture diagram:

| Light                                         | Dark                                            |
| --------------------------------------------- | ----------------------------------------------- |
| ![Light theme](./docs/images/theme-light.png) | ![Dark theme](./docs/images/theme-dark.png)     |
| **Ocean**                                     | **Forest**                                      |
| ![Ocean theme](./docs/images/theme-ocean.png) | ![Forest theme](./docs/images/theme-forest.png) |

The read-only UI (this is what an exported offline HTML looks like: title and size info on top, zoom, main-path toggle and interaction mode at the bottom):

![Read-only view](./docs/images/viewer.png)

## Example canvases

[examples/](./examples) holds real canvases produced by the monopane-build skill. Open one in the online editor via `···` (top-right) → "导入画布 JSON" (Import canvas JSON):

| Sample                                                                            | What it is                                                                                                       |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [monopane-canvas.json](./examples/monopane-canvas.json)                           | The monopane repo itself: 4 areas, 44 nodes, 43 edges                                                            |
| [spring-boot-realworld-canvas.json](./examples/spring-boot-realworld-canvas.json) | A real Java + SQLite backend: 4 areas, 48 nodes, 45 edges                                                        |
| [website-product-canvas.json](./examples/website-product-canvas.json)             | Product-doc mode: "what it does / how to use it / key interaction" of a website, 3 areas with a sequence diagram |

## Keyboard shortcuts

On macOS, read `Ctrl` as `⌘`. Press `?` inside the app for the reading and editing guide.

| Action             | Keys                                 |
| ------------------ | ------------------------------------ |
| Search nodes       | `Ctrl + K`                           |
| Undo / redo        | `Ctrl + Z` / `Ctrl + Shift + Z`      |
| Copy / cut / paste | `Ctrl + C` / `Ctrl + X` / `Ctrl + V` |
| Group / ungroup    | `Ctrl + G` / `Ctrl + Shift + G`      |
| Delete / all       | `Delete` / `Ctrl + A`                |
| Zoom in / out      | `Ctrl + =` / `Ctrl + -`              |
| Pan                | Drag empty space / two-finger scroll |
| Zoom canvas        | `Ctrl + scroll` / pinch              |
| Help panel         | `?`                                  |

## FAQ

**Where is my canvas stored? Is anything uploaded?**
The online editor keeps the canvas in your browser's `localStorage`. There is no backend, and nothing is sent to any server. Export JSON or offline HTML when you need to keep or share it.

**Will my canvas be there on another machine?**
It does not sync. Export JSON in the original browser and use "Import canvas JSON" on the new device.

**Which languages / frameworks are supported?**
The canvas itself is language-agnostic. The monopane-build skill knows Node / TypeScript (Prisma, TypeORM, Sequelize, Drizzle), Python (Django, SQLAlchemy, Alembic), Java (JPA, MyBatis), Go (GORM) and plain SQL / migration files; other languages are inferred from directory structure and dependency manifests.

**How is this different from Mermaid or draw.io?**
Those are general-purpose drawing tools — you decide what to draw and how. monopane fixes the information structure of "one canvas explaining one project", so the output can be validated by machine, generated reliably by AI, and comes with read-the-diagram interactions such as search, upstream / downstream highlighting and simulation, instead of being a static picture.

**Is the UI available in English?**
Yes. The UI ships with Simplified Chinese and English text; switch from the "Language" menu at the top-right of the toolbar, or pin it with `?lang=en-US` in the URL. The choice is remembered by your browser, and exported offline HTML can switch too.

**Which link do I send to someone?**
Export the offline HTML and send the file. The online `/viewer/` page carries no canvas data; it only shows the built-in sample.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=boommanpro/monopane&type=Date)](https://star-history.com/#boommanpro/monopane&Date)

## Roadmap

- [ ] Auto-layout for the database area based on relations
- [ ] Load a remote canvas JSON by URL in the read-only page (so a shared link carries your canvas)
- [ ] Broader language coverage in the parsing skill (Node / TypeScript, Python, Java and Go are deep-parsed today)

## Known limitations

- Canvas data lives in browser `localStorage` and does not sync across devices — export JSON or offline HTML for anything that matters;
- The online read-only page carries no canvas data; share via offline HTML instead;
- Edges are Bézier curves, which get messy under heavy crossing compared with orthogonal routing (a FlowGram engine limitation, partly mitigated by semantic colouring);
- Node dragging and port-to-port connections rely on `@use-gesture/react`, which is unreliable in headless browsers and needs manual regression checks.

## Contributing

Issues and PRs are welcome. Please read the [contributing guide](./CONTRIBUTING.md) (Chinese) and the [Code of Conduct](./CODE_OF_CONDUCT.md) first. Report security issues privately through a [Security Advisory](https://github.com/boommanpro/monopane/security/advisories/new). If monopane helps you, a Star ⭐ is appreciated.

## Run it locally

Node.js >= 22.13 is required (Node >= 20 is enough if you only use the skill).

```bash
git clone https://github.com/boommanpro/monopane.git
cd monopane
pnpm install
pnpm dev        # builds the canvas package, then serves the editor at http://localhost:3000
```

Common commands, project structure, how to change the data contract and GitHub Pages deployment are covered in the [development guide](./docs/development.md) (Chinese).

## License

[MIT](./LICENSE). Parts of the scaffolding are derived from [FlowGram.AI](https://github.com/bytedance/flowgram.ai) (MIT); those files keep their original copyright notices.

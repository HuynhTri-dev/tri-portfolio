# tri-portfolio — Project Guide for AI Agents

> Note: `CLAUDE.md` is a symlink to `AGENTS.md`. Edit only `AGENTS.md`.
> Deep-dive references live under [`.agents/`](.agents/README.md).

## Project Identity

Personal engineering portfolio, Edge Knowledge Base & AI Agent API, Skill Knowledge Graph, and standalone interactive Graduation Invitation (`/graduation`) for **Huỳnh Minh Trí (Huynh Minh Tri)**.

- **Production URL**: `https://trihuynh.omnimer.io.vn`
- **Runtime**: **Astro 7** (`@astrojs/cloudflare` v14 adapter) deployed on **Cloudflare Workers** + **Cloudflare D1** (`tri-knowledge-db`, binding `DB`)
- **Frontend**: **React 19** islands, **Tailwind CSS v4** (`@tailwindcss/vite`), **Motion** (`motion/react`), **Three.js**, **Mermaid 12**, **KaTeX 0.18**, **Lucide React**
- **Content & DB**: Astro Content Collections (MDX/Markdown), universal D1/SQLite adapter (`better-sqlite3` locally, D1 on Edge) with **FTS5** (`unicode61 remove_diacritics 2`)
- **Node Engine**: `>=22.12.0` (`"type": "module"`, TypeScript strict)

## Development & Commands

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Foreground Astro dev server (`localhost:4321`) |
| `astro dev --background` | Recommended background dev server |
| `npm run kb:sync` | Sync `src/content/blog`, `src/content/problems`, and skill graph seed into `data/knowledge.db` (and local Miniflare D1 SQLite if present) |
| `npm run build` | Runs `npm run kb:sync && astro build` → `./dist/` |
| `npm run preview` | Preview built output locally |
| `npm run deploy` | Runs `npm run build && wrangler deploy` |
| `npx tsx scripts/test-api.ts` | Knowledge Base FTS5, Vietnamese folding, section & problem verification script |
| `npm run grad:invites [-- path/to.csv]` | Generate personalized `/graduation?to=...` links & 1-click Dispatch Dashboard HTML |
| `npm run grad:auto-send [-- --dry-run\|--auto\|--reset-log]` | Playwright automation for Zalo Web / Messenger invite dispatch |
| `npm run img:optimize [-- --force]` | Generate `.webp` twins for heavy `public/` PNG/JPG + `src/data/webp-manifest.json` (rerun after adding images; render via `optimizedImage()` from `src/lib/utils/image.ts`) |
| `npm run forest:poster [-- http://localhost:4321/]` | Capture `/images/forest/forest-{landscape,portrait}.webp` fallback posters from the live 3D forest (Playwright + Chromium + `sharp`) |

## Repository Map

```text
.
├── astro.config.mjs          # Site URL, Cloudflare adapter, MDX/React/Sitemap/Tailwind, KaTeX, rehype plugins, redirects
├── wrangler.jsonc            # Worker config, assets.run_worker_first, D1 binding (DB -> tri-knowledge-db)
├── public/_headers           # Cloudflare static asset Cache-Control policy (/_astro immutable, media 30d SWR)
├── src/
│   ├── content.config.ts     # Collections: projects, blog, problems
│   ├── content/
│   │   ├── blog/             # 21 .mdx posts (showcase + KB articles synced to DB)
│   │   ├── projects/         # 7 .mdx case-study dossiers
│   │   └── problems/         # 12 verified troubleshooting .md files (nested by parentSlug/)
│   ├── data/                 # portfolio.ts, projects.ts, skill-matrix.ts, graduation.ts, webp-manifest.json
│   ├── layouts/              # BaseLayout.astro (Cyber-Arboretum), GraduationLayout.astro (Boarding Pass)
│   ├── styles/               # tokens.css, global.css, mermaid.css, graduation.css
│   ├── components/
│   │   ├── home/             # Landing sections + SystemDepthBackground (forest canvas, poster, build-time mini-map)
│   │   ├── layout/           # Header (EN/VI switcher), Footer, CyberForestHud
│   │   ├── project/          # ProjectIndex, ProjectDossier
│   │   ├── blog/             # ArticleConsultingCta
│   │   ├── islands/          # SkillTreeMatrix, TechTrail, SkillGraphNetwork (+ skill-graph/ modules)
│   │   ├── graduation/       # Interactive boarding pass, timeline, RSVP, admin, illustrations/, three/
│   │   └── ui/               # SectionHeading
│   ├── lib/
│   │   ├── auth.ts           # Bearer token check against KB_API_KEY
│   │   ├── db/               # schema.ts (SQL + FTS5 + triggers), client.ts (Universal D1/SQLite adapter)
│   │   ├── data/             # skill-graph-seed.ts (7 domains, 34 nodes, 26 edges, 26 article links)
│   │   ├── forest/           # Walkable 3D forest engine (engine, layout, geometry, worker, cache, materials, quality, walk-controls)
│   │   ├── services/         # knowledge.service.ts, graduation.service.ts, markdown.service.ts, search-utils.ts
│   │   └── utils/            # mermaid.ts (pan/zoom/lightbox), image.ts (optimizedImage() WebP helper)
│   └── pages/                # Static & SSR pages + /api/kb/* + /api/graduation/* + /llms.txt
├── scripts/                  # kb:sync, test-api, img:optimize, forest:poster, graduation tools, SQL & publish scripts
├── data/                     # knowledge.db (gitignored), graph-seed.sql, graduation-invites*.csv
├── docs/                     # Architecture plans, SEO/GEO strategy, raw domain research (Asterisk/Kafka/Pipecat)
└── .agents/                  # Consolidated project context docs + domain skills
```

## Core Architecture Summary

### 1. Hybrid Static + SSR on Cloudflare Workers
Static routes are served from `./dist/client`. Routes configured in `wrangler.jsonc` under `assets.run_worker_first` execute the Worker first:
`/graduation`, `/graduation/*`, `/tot-nghiep`, `/api/*`.

- **SSR (`export const prerender = false`)**: `/graduation`, `/graduation/admin`, `/llms.txt`, and all `/api/kb/*` & `/api/graduation/*` endpoints.
- **Prerendered (Static)**: `/`, `/projects`, `/projects/[slug]`, `/experience`, `/experience/[id]`, `/blog`, `/blog/[slug]`, `/contact`, `/docs/api`, `/404`.
- **Redirects** (`astro.config.mjs`): `/cv` & `/resume` → PDF, `/project` → `/projects`, `/projects/idb` & `/sacombank` → `/experience/idb`, `/blogs`/`/skills`/`/skill`/`/matrix` → `/blog`, `/tot-nghiep` → `/graduation`, `/api-docs` → 301 `/docs/api`.

### 2. Universal Database Layer (`D1` ↔ local `SQLite`)
`src/lib/db/client.ts` resolves DB in order: explicit binding → `cloudflare:workers` `env.DB` → `globalThis.DB` → local `better-sqlite3` (`data/knowledge.db`, WAL mode, foreign keys ON).
Core tables (`src/lib/db/schema.ts`):
- **Knowledge Base**: `articles`, `article_sections`, `kb_problems`, `search_misses` + FTS5 tables (`articles_fts`, `sections_fts`, `kb_problems_fts`) with insert/update/delete triggers and `unicode61 remove_diacritics 2`.
- **Skill Knowledge Graph**: `skill_domains`, `skill_nodes`, `skill_graph_edges`, `article_skill_links`.
- **Graduation**: `graduation_guests` (`draft` | `go` | `maybe` | `declined`).

### 3. API Endpoints Quick Reference
- **KB Read (public)**: `GET /llms.txt`, `GET /api/kb`, `GET /api/kb/[slug]?format={json|outline|raw}&section={anchor}`, `GET /api/kb/[slug]/problems`, `GET /api/kb/search?q=...&granularity={all|article|section|problem}&format={json|agent}`, `GET /api/kb/misses`, `GET /api/kb/graph?domain=&root=&format={full|compact}`, `GET /api/kb/graph/search?q=...`
- **KB Write (Bearer `KB_API_KEY`)**: `POST /api/kb`, `PUT /api/kb/[slug]`, `POST /api/kb/[slug]/problems`, `POST /api/kb/sync`
- **Graduation**: `POST /api/graduation/draft` (public), `POST /api/graduation/rsvp` (public), `GET /api/graduation/wall` (public `'go'` wishes), `GET /api/graduation/guests` (protected by `GRADUATION_ADMIN_KEY` or `KB_API_KEY` via `?key=` or Bearer header).

### 4. Dual Visual Themes & Bilingual EN/VI
- **Main Portfolio & Blog**: Dark **Cyber-Arboretum** theme (`src/layouts/BaseLayout.astro`, `src/styles/tokens.css`, `global.css`) — forest-black `#0a100c`, brand green `#22d68a`, technical blue `#4f9cf9`, wood/bronze accents (`#c47e49` / `#e0a36b`), fonts `Be Vietnam Pro` + `IBM Plex Mono`.
- **Graduation Microsite (`/graduation`)**: Standalone **Boarding Pass** theme (`src/layouts/GraduationLayout.astro`, `src/styles/graduation.css`) — warm cream `#FAF4E8`, navy `#14274E`, red `#D93226`.
- **Bilingual EN/VI**: Static elements use `data-en` + `data-vi` attributes. `Header.astro` persists choice in `localStorage("portfolio-language")` (`"en"` | `"vi"`) and dispatches `window` custom event `"portfolio:language"` (`detail: { language }`).

### 5. Walkable 3D Forest & Asset Optimization Pipeline
- **3D Forest (`src/lib/forest/`)**: Replaces the old inline Three.js script in `SystemDepthBackground.astro` with a modular engine supporting both scroll-driven backdrop and first-person walk mode (`walk-controls.ts`). Geometry is generated off-main-thread (`forest.worker.ts` + `mesh-builder.ts`, zero Three.js dependency in worker) and cached in IndexedDB (`forest-geometry`, keyed by `GEOMETRY_VERSION`). Adaptive quality tiers (`0`–`2`, `localStorage("forest-quality-v1")`) tune pixel ratio, density, fireflies, and sun shafts. `layout.ts` is pure data shared across the worker, engine, and Astro build-time SVG mini-map.
- **Image Optimization (`img:optimize`)**: `scripts/optimize-images.ts` encodes heavy `public/` PNG/JPG (`>30 KB`, max `1920px`, quality `80`, skipping `og.png`/`logo.png`/`favicon.ico`) to `.webp` siblings and updates `src/data/webp-manifest.json` (45 entries). Components use `optimizedImage()` (`src/lib/utils/image.ts`), while `astro.config.mjs` applies `rehypeOptimizedImages` (WebP rewrite + `loading="lazy"` + `decoding="async"`) and `rehypeTableScroll` (`.table-scroll` mobile wrapper).
- **Static Caching (`public/_headers`)**: `/_astro/*` is cached `1y, immutable`; media directories are cached `30d + 7d SWR`; favicons/logos/OG `7d`; CV PDF `1d`.

## Key Gotchas & Invariants

1. **`CLAUDE.md` is a symlink to `AGENTS.md`** — always edit `AGENTS.md`.
2. **`/blog/[slug]` is currently static (`getStaticPaths()`)**: It pulls both static MDX and `KnowledgeService.listArticles()` at build time. Articles added via `POST /api/kb` are immediately queryable via `/api/kb/*` and `/llms.txt`, but their `/blog/[slug]` HTML page requires a rebuild unless `export const prerender = false` is configured.
3. **Always keep `kb:sync` aligned with DB schema**: `npm run build` runs `npm run kb:sync` first so local `data/knowledge.db` (and Miniflare `.wrangler/state/.../*.sqlite`) stay synced. Check `schema.ts` and `sync-kb.ts` together when altering columns.
4. **`wrangler.jsonc` `migrations_dir`** points to `"../../migrations"` (legacy/outside repo). Authoritative schema lives in `src/lib/db/schema.ts` (and SQL helpers in `scripts/schema.sql`, `scripts/remote-migration.sql`, `scripts/populate-remote-d1.sql`, `data/graph-seed.sql`).
5. **Fallback dev keys exist in code**: `src/lib/auth.ts` and `src/lib/services/graduation.service.ts` fall back to a hardcoded dev key if `KB_API_KEY` / `GRADUATION_ADMIN_KEY` are unset. Always configure real secrets via Cloudflare Worker secrets / `.env` in production; never commit secret values.
6. **Graduation guest privacy & idempotency**:
   - `data/graduation-invites.csv` holds real guest contact info — do not print, leak, or commit personal data.
   - Guest rows are keyed by per-session UUID (`localStorage` key `tri-graduation-guest-v2`) with atomic `ON CONFLICT(id) DO UPDATE` so retries never duplicate and guests sharing names never overwrite each other.
7. **Ignored sensitive/local files**: `.env`, `.env.production`, `.mcp.json`, `.wrangler/`, `data/*.db*`, `dist/`, `.astro/`.
8. **Skill name symlink**: `.agents/skills/knowlege_search` is a typo-compatibility symlink to `.agents/skills/knowledge_search`.
9. **Forest posters & `sharp` dependency**: `public/images/forest/` is currently empty until `npm run forest:poster` is run against a live dev/preview server. Both `scripts/optimize-images.ts` and `scripts/capture-forest-poster.ts` import `sharp` (currently transitive via Astro, not declared directly in `package.json`).
10. **Bump `GEOMETRY_VERSION` when editing forest geometry/layout**: `src/lib/forest/geometry-cache.ts` persists procedural buffers in IndexedDB under `forest-geometry`; bump `GEOMETRY_VERSION` in `src/lib/forest/layout.ts` to invalidate stale client caches.

## Deeper Context & Skills (`.agents/`)

Read the relevant reference doc before deep edits in that area:

- [`.agents/README.md`](.agents/README.md) — Complete directory index & task routing guide
- [`.agents/context/architecture.md`](.agents/context/architecture.md) — Routing, Cloudflare Workers/D1, DB schema, env vars, scripts, `docs/` index
- [`.agents/context/knowledge-base-and-api.md`](.agents/context/knowledge-base-and-api.md) — Content collections, KB FTS5 search, Skill Graph, full REST API contract
- [`.agents/context/frontend-and-design.md`](.agents/context/frontend-and-design.md) — Design tokens, EN/VI i18n, component map, `portfolio.ts` / `projects.ts` / `skill-matrix.ts`
- [`.agents/context/graduation.md`](.agents/context/graduation.md) — `/graduation` flow, Three.js animations, RSVP DB/API, admin dashboard, invite scripts

Available skills in `.agents/skills/`:
- `knowledge_search` (alias `knowlege_search`) — Zero-waste FTS5 KB lookup
- `knowledge_create` — Author & publish KB articles/problems via REST API
- `knowledge_self_define` — Dual-persist postmortems/lessons to Git + D1
- `design-ux-ui` — UX/UI analysis, tokens, wireframes, contrast checker
- `bda` — Two-phase BA/SA documentation (BRD, SRS, FRD, User Stories, RTM, Mermaid)

## Documentation

Full Astro documentation: https://docs.astro.build


Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

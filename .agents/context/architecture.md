# Architecture, Infrastructure & Scripts

## Stack & Config

- **Framework**: Astro `^7.3.8` with `@astrojs/cloudflare` `^14.3.4`, `@astrojs/mdx`, `@astrojs/react`, `@astrojs/sitemap`, `@tailwindcss/vite` (`^4.3.3`)
- **Site URL**: `https://trihuynh.omnimer.io.vn` (configured in `astro.config.mjs`)
- **Markdown processor**: `unified` with `remark-math`, `rehypeTableScroll` (wraps `<table>` in `.table-scroll`), `rehypeOptimizedImages` (rewrites local MD/MDX images to `.webp` via `src/data/webp-manifest.json` + adds `loading="lazy"`/`decoding="async"`), and `rehype-katex` (`strict: false, throwOnError: false`)
- **Static asset caching (`public/_headers`)**: `/_astro/*` (`max-age=31536000, immutable`), media folders `/images/*`, `/projects/*`, `/cj_crop/*`, `/finance_analysis/*`, `/omnimer_health/*` (`max-age=2592000, stale-while-revalidate=604800`), icons/logos/`og.png` (`max-age=604800`), CV PDF (`max-age=86400`)
- **Vite `optimizeDeps.include`**: `['mermaid', 'katex/dist/contrib/auto-render.mjs']`
- **TypeScript**: `extends: "astro/tsconfigs/strict"`, excludes `dist`
- **Node**: `>=22.12.0`, ESM (`"type": "module"`)

## Cloudflare Workers (`wrangler.jsonc`)

- Worker name: `tri-portfolio`
- `compatibility_date`: `2026-07-29`, `compatibility_flags`: `["nodejs_compat"]`
- Static assets directory: `./dist/client` (`not_found_handling: "404-page"`)
- `assets.run_worker_first`:
  - `/graduation`
  - `/graduation/*`
  - `/tot-nghiep`
  - `/api/*`
- D1 binding:
  - `binding`: `DB`
  - `database_name`: `tri-knowledge-db`
  - `database_id`: `9124646b-a6eb-49cd-be70-be2d48a58940`
  - `migrations_dir`: `../../migrations` *(note: legacy path outside repo root; authoritative schema is `src/lib/db/schema.ts`)*

> Also note `.openai/hosting.json`, `scripts/prepare-sites-build.mjs`, and `scripts/static-worker.mjs` exist in the repo for alternate static/sites packaging.

## Route Matrix (Static vs SSR)

| Route | Mode | Source | Notes |
| --- | --- | --- | --- |
| `/` | Static | `src/pages/index.astro` | Full portfolio landing page |
| `/projects` | Static | `src/pages/projects/index.astro` | Filterable archive from `src/data/projects.ts` |
| `/projects/[slug]` | Static (`getStaticPaths`) | `src/pages/projects/[slug].astro` | From `projects` collection (7 MDX) |
| `/experience` | Static | `src/pages/experience/index.astro` | Directory from `experiences` in `src/data/portfolio.ts` |
| `/experience/[id]` | Static (`getStaticPaths`) | `src/pages/experience/[id].astro` | `idb`, `ritavo`, `vinagreen`, `omnimer` |
| `/blog` | Static | `src/pages/blog/index.astro` | Two-tier UI: Showcase MDX + KB/SkillTreeMatrix |
| `/blog/[slug]` | Static (`getStaticPaths`) | `src/pages/blog/[slug].astro` | Merges MDX + `KnowledgeService.listArticles({ limit: 100 })` at build time |
| `/contact` | Static | `src/pages/contact.astro` | Channels + copy actions |
| `/docs/api` | Static (`prerender = true`) | `src/pages/docs/api.astro` | Interactive KB REST API docs |
| `/api-docs` | Redirect (301) | `src/pages/api-docs.astro` | Redirects to `/docs/api` |
| `/404` | Static | `src/pages/404.astro` | Bilingual EN/VI 404 |
| `/graduation` | **SSR** (`prerender = false`) | `src/pages/graduation/index.astro` | Reads `?to=` personalized name, Edge-cached per URL |
| `/graduation/admin` | **SSR** (`prerender = false`) | `src/pages/graduation/admin.astro` | Protected by `?key=` matching admin key |
| `/llms.txt` | **SSR** (`prerender = false`) | `src/pages/llms.txt.ts` | Machine-readable catalog for AI agents |
| `/api/kb/*` | **SSR** (`prerender = false`) | `src/pages/api/kb/**` | Knowledge Base & Skill Graph APIs |
| `/api/graduation/*` | **SSR** (`prerender = false`) | `src/pages/api/graduation/**` | Draft, RSVP, public wall, protected guests list |

### Astro Redirects (`astro.config.mjs`)
- `/cv`, `/resume` → `/Huynh-Minh-Tri-Software-Engineer-CV.pdf`
- `/project` → `/projects`
- `/projects/idb`, `/sacombank` → `/experience/idb`
- `/blogs`, `/skills`, `/skill`, `/matrix` → `/blog`
- `/tot-nghiep` → `/graduation`

## Universal Database Layer (`src/lib/db/`)

### `client.ts` (`getDb(d1Binding?) → IDatabase`)
Exposes `query<T>()`, `execute()`, and `batch()`. Resolution priority:
1. Explicit `d1Binding` passed to `getDb()`
2. `cloudflare:workers` runtime `env.DB`
3. `(globalThis as any).DB`
4. Local `better-sqlite3` at `data/knowledge.db` (`WAL` mode, `foreign_keys = ON`, automatic non-destructive migrations + FTS5 rebuild)

### `schema.ts` (`SCHEMA_SQL`)

| Table | Type | Key Columns & Purpose |
| --- | --- | --- |
| `articles` | Table | `id`, `slug` (UNIQUE), `title`, `description`, `pub_date`, `updated_date`, `hashtags`, `seo_keywords`, `draft`, `is_knowledge_base`, `kb_category`, `target_agents`, `summary_for_agents`, `raw_markdown`, `raw_content`, `file_path`, `source`, `search_text` |
| `articles_fts` | FTS5 | Virtual table on `articles` (`tokenize = 'unicode61 remove_diacritics 2'`), triggers `articles_ai/ad/au` |
| `kb_problems` | Table | `id`, `parent_slug` (FK → `articles.slug` CASCADE), `title`, `error_code`, `error_code_norm`, `error_snippet`, `environment`, `root_cause`, `solution_markdown`, `tags`, `file_path`, `search_text` |
| `kb_problems_fts` | FTS5 | Virtual table on `kb_problems`, triggers `kb_problems_ai/ad/au` |
| `article_sections` | Table | `id`, `slug` (FK → `articles.slug` CASCADE), `anchor`, `heading`, `level`, `ordinal`, `content`, `token_estimate`, `search_text` |
| `sections_fts` | FTS5 | Virtual table on `article_sections`, triggers `sections_ai/ad/au` |
| `search_misses` | Table | `q_norm` (PK), `hits`, `last_seen` — logs zero-hit search queries |
| `skill_domains` | Table | `id`, `name_en`, `name_vi`, `color_hex`, `order_index` |
| `skill_nodes` | Table | `id`, `domain_id`, `parent_id`, `name_en`, `name_vi`, `rank` (`F`–`S`), `level`, `node_type` (`HUB`\|`BRANCH`\|`LEAF`), `summary_en`, `summary_vi`, `icon` |
| `skill_graph_edges` | Table | `id`, `source_node_id`, `target_node_id`, `relation_type` (`BRANCHES_TO`\|`DEPENDS_ON`\|`COMPLEMENTS`), `weight` |
| `article_skill_links` | Table | `(article_slug, skill_node_id)` composite PK, `relationship` (default `PROVES_KNOWLEDGE`) |
| `graduation_guests` | Table | `id`, `full_name`, `invited_name`, `status` (`draft`\|`go`\|`maybe`\|`declined`), `relationship`, `message`, timestamps |

## Environment Variables (Names Only)

| Variable | Used In | Purpose |
| --- | --- | --- |
| `KB_API_KEY` | `src/lib/auth.ts`, `graduation.service.ts` | Bearer key for `POST`/`PUT` KB APIs (and fallback admin key for graduation). Read from `process.env`, `globalThis`, or `cloudflare:workers` `env`. |
| `KB_BASE_URL` | `.env` / KB skill scripts | Public base URL for Knowledge Base API calls |
| `GRADUATION_ADMIN_KEY` | `src/lib/services/graduation.service.ts` | Admin key for `/graduation/admin` & `GET /api/graduation/guests` (falls back to `KB_API_KEY`, then a hardcoded dev fallback) |
| `GRADUATION_SITE_URL` | `scripts/generate-graduation-invites.ts`, `scripts/auto-send-graduation.ts` | Base URL for generated invite links (default `https://trihuynh.omnimer.io.vn`) |

> Never commit `.env`, `.env.production`, `.mcp.json`, or `data/*.db*`. All are in `.gitignore`.

## Scripts Inventory (`scripts/`)

- `sync-kb.ts` (`npm run kb:sync`): Runs `KnowledgeService.syncMarkdownFilesToDb()`, then copies tables into any `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite` store (skipping `metadata.sqlite`).
- `test-api.ts`: Verification suite for KB FTS5 search, Vietnamese diacritic folding, section retrieval, and troubleshooting problems.
- `generate-graduation-invites.ts` (`npm run grad:invites`): Reads CSV (`data/graduation-invites.csv`, falls back to `.example.csv`) → personalized `?to=` links + dispatch HTML.
- `auto-send-graduation.ts` (`npm run grad:auto-send`): Playwright automation for Zalo Web / Messenger invite sending (`--dry-run`, `--auto`, `--reset-log`).
- `optimize-images.ts` (`npm run img:optimize [-- --force]`): Converts `public/` PNG/JPG (`>30 KB`, max `1920px`, quality `80`, skips `og.png`/`logo.png`/`favicon.ico`) into `.webp` siblings and writes `src/data/webp-manifest.json` (uses `sharp`).
- `capture-forest-poster.ts` (`npm run forest:poster [-- url]`): Uses Playwright Chromium + `sharp` to capture `/images/forest/forest-landscape.webp` (`1600×900`) and `forest-portrait.webp` (`720×1440`) fallback posters from `#system-depth-canvas.is-visible`.
- `publish-kafka-core-theory.py`, `publish-kafka-kb.py`, `publish-pipecat-kb.py`, `publish-voicebot-asterisk-kb.py`: One-off Python publishers for pushing KB articles via API.
- `schema.sql`, `remote-migration.sql`, `populate-remote-d1.sql`: Manual SQL helpers for remote D1 setup/migration.
- `prepare-sites-build.mjs`, `static-worker.mjs`: Alternate static/sites build packaging helpers.

## Existing Project Docs (`docs/`)

- `docs/knowledge_base/knowledge_base_architecture.md`: Dual-pillar KB architecture blueprint
- `docs/knowledge_base/search_retrieval_review.md`: FTS5/BM25 retrieval review
- `docs/seo_geo_strategy.md`: SEO & Generative Engine Optimization (GEO) strategy
- `docs/3d_mindverse_background_plan.md`: Ambient 3D background plan
- `docs/experience_redesign_plan.md`: Experience section redesign plan
- `docs/Asterisk Specialist.md`, `docs/codec_nut_that_bang_thong.md`, `docs/phan_tich_rao_can_cong_nghe.md`: Raw telecom/codec research notes
- `docs/knowledge_base/kafka/*`, `docs/knowledge_base/pipecat/*`: Source material for Kafka & Pipecat KB articles

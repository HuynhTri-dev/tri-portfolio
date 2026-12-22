# Knowledge Base, Content Collections & REST API

## Content Collections (`src/content.config.ts`)

Three Astro Content Collections defined using `glob` loaders:

1. **`projects`** (`src/content/projects/*.mdx` — 7 files):
   - Fields: `title`, `projectId`, `order`, `featured`, `type`, `typeVi`, `period`, `role`, `summary`, `summaryVi`, `technologies[]`, `metrics[]` (`value`, `label`, `labelVi`), `links?` (`source`, `live`), `icon?`, `image?`, `seoKeywords?`.
   - Files: `between-us.mdx`, `cj-crop.mdx`, `finance-analysis.mdx`, `omnimer-food.mdx`, `omnimer-health.mdx`, `ritavo-prodid.mdx`, `vinagreen.mdx`.

2. **`blog`** (`src/content/blog/*.mdx` — 21 files):
   - Standard fields: `title`, `description`, `pubDate`, `updatedDate?`, `thumbnail`, `thumbnailAlt`, `hashtags[]` (min 1), `draft`, `seoKeywords?`.
   - KB extensions: `isKnowledgeBase` (bool, default `false`), `kbCategory` (default `"general"`), `targetAgents[]` (default `["claude", "cursor", "codex", "anti"]`), `summaryForAgents?`.
   - Dual-pillar split:
     - `isKnowledgeBase: false` → **Showcase / Product Blog** (top tier on `/blog`, custom React/HTML layout).
     - `isKnowledgeBase: true` → **Knowledge Base Article** (bottom tier on `/blog`, synced to D1/SQLite, exposed via `/api/kb/*` & `/llms.txt`).

3. **`problems`** (`src/content/problems/**/*.md` — 12 files, grouped under `{parentSlug}/`):
   - Fields: `title`, `parentSlug`, `errorCode?`, `errorSnippet?`, `environment?`, `tags[]`, `date?`.
   - Dual-persisted in Git (`src/content/problems/{parentSlug}/{slug}.md`) and D1 (`kb_problems`).

## Core Services (`src/lib/services/`)

- **`knowledge.service.ts` (`KnowledgeService`)**:
  - Articles: `listArticles()`, `getArticleBySlug()`, `getArticleOutline()`, `getArticleSection()`, `upsertArticle()` (optional `writeToDisk`)
  - Problems: `createProblem()`, `getProblemsByParent()`
  - FTS5 Search (BM25 weighted):
    - `searchArticles()` — weights: title `10`, summary_for_agents `6`, description `4`, hashtags `3`, search_text `2`, kb_category `1`, raw_markdown `1`
    - `searchSections()` — weights: heading `10`, search_text `3`, content `2`
    - `searchProblems()` — weights: error_code `10`, title `8`, error_snippet `5`, root_cause `3`, tags `3`, solution_markdown `2`, search_text `2`
  - Analytics: `recordSearchMiss()` (invoked via `waitUntil` when available), `getSearchMisses()`
  - Sync: `syncMarkdownFilesToDb()`, `syncSkillGraphDefaults()`
  - Graph: `getSkillGraph({ domain?, root? })`, `searchSkillGraph(query)`
- **`search-utils.ts`**: Vietnamese diacritic folding (`đ/Đ → d`, NFD strip), query normalization, stop-word filtering, synonym expansion, and heading/section extraction using `github-slugger`.
- **`markdown.service.ts`**: Server-side Markdown rendering (`marked` + `PrismJS` grammars for Python, Bash, JSON, SQL, YAML, TypeScript, etc.) used for D1-backed articles.

## Skill Knowledge Graph (`src/lib/data/skill-graph-seed.ts`)

Relational graph stored in D1/SQLite and visualized via React islands on `/blog`:
- **7 domains** (`SEED_DOMAINS`)
- **34 nodes** (`SEED_NODES`: `HUB`, `BRANCH`, `LEAF`, ranks `F`–`S`)
- **26 edges** (`SEED_EDGES`: `BRANCHES_TO`, `DEPENDS_ON`, `COMPLEMENTS`)
- **26 article links** (`SEED_ARTICLE_LINKS`: `PROVES_KNOWLEDGE`)

## REST API Reference

Base URL: `https://trihuynh.omnimer.io.vn` (all endpoints have `export const prerender = false`).
Write endpoints require header: `Authorization: Bearer <KB_API_KEY>`.

| Method | Endpoint | Auth | Query / Body Params | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/llms.txt` | Public | — | Plain-text LLM index listing profile, API URLs, and all KB articles |
| `GET` | `/api/kb` | Public | `is_kb`, `category`, `tag`, `agent`, `limit` (50), `offset` (0) | JSON article summaries |
| `POST` | `/api/kb` | Bearer | Body: `slug`, `title`, `content` (+ optional KB frontmatter) | Creates/upserts article & sections |
| `GET` | `/api/kb/[slug]` | Public | `format=outline\|raw` (or `Accept: text/markdown`), `section={anchor}` | Outline TOC (~150 tokens), single section Markdown, full raw Markdown, or JSON |
| `PUT` | `/api/kb/[slug]` | Bearer | Partial/full article fields | Updates article in DB |
| `GET` | `/api/kb/[slug]/problems` | Public | — | List of verified problems for `parentSlug` |
| `POST` | `/api/kb/[slug]/problems` | Bearer | Problem payload (`title`, `root_cause`, `solution_markdown`, etc.) | Records verified fix in DB |
| `GET` | `/api/kb/search` | Public | `q`, `limit` (1–50), `granularity=all\|article\|section\|problem` (alias `type`), `format=json\|agent`, `include=solution` | BM25 FTS5 results; logs zero-hit queries to `search_misses` |
| `GET` | `/api/kb/misses` | Public | `limit` (1–100, default 25) | Top zero-hit queries to prioritize new docs |
| `POST` | `/api/kb/sync` | Bearer | — | Scans Markdown files and syncs into DB |
| `GET` | `/api/kb/graph` | Public | `domain`, `root`, `format=full\|compact` | Skill Knowledge Graph topology |
| `GET` | `/api/kb/graph/search` | Public | `q` | Graph-guided search matching nodes, parent hubs, and linked articles |

## Important Behavior Note

- `/blog/[slug]` currently exports `getStaticPaths()` and prerenders at build time (`npm run build`). New articles created purely via `POST /api/kb` are live on `/api/kb/*` and `/llms.txt` immediately, but require a rebuild to emit a static `/blog/[slug]` page (unless switched to `prerender = false`).
- On `/blog`, `SkillTreeMatrix` dispatches filter events consumed by the inline script to filter KB cards by skill node.

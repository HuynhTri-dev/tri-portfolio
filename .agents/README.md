# `.agents/` — Project Knowledge & Skills Index

This directory centralizes deep project context and reusable agent skills for **tri-portfolio**.
Start with [`../AGENTS.md`](../AGENTS.md) (symlinked as `../CLAUDE.md`) for the concise overview, then load only the context file or skill relevant to your task.

## Directory Layout

```text
.agents/
├── README.md                              # This index
├── context/                               # Consolidated project documentation
│   ├── architecture.md                    # Cloudflare Workers, D1/SQLite schema, env vars, scripts, docs/
│   ├── knowledge-base-and-api.md          # Content collections, FTS5 search, Skill Graph, REST APIs
│   ├── frontend-and-design.md             # Dual themes, design tokens, EN/VI i18n, components & data
│   └── graduation.md                      # /graduation invitation flow, Three.js, RSVP API, invite CLIs
└── skills/                                # Operational workflows & templates
    ├── bda/                               # BA/SA requirements analyst (BRD, Vision & Scope, SRS, FRD, RTM)
    ├── design-ux-ui/                      # UX/UI framework, tokens, audits, contrast_checker.js
    ├── knowledge_create/                  # Author/publish KB articles & problems via API
    ├── knowledge_search/                  # Token-efficient FTS5 KB search & section retrieval
    ├── knowledge_self_define/             # Record lessons/postmortems to Git + D1
    └── knowlege_search -> knowledge_search  # Symlink for backwards compatibility
```

## Task Routing Guide

| If you are working on... | Read first |
| --- | --- |
| Build, deploy, `wrangler.jsonc`, DB schema, migrations, scripts | [`context/architecture.md`](context/architecture.md) |
| `/blog`, `src/content/*`, `/api/kb/*`, `/llms.txt`, `KnowledgeService`, Skill Graph | [`context/knowledge-base-and-api.md`](context/knowledge-base-and-api.md) |
| Home/Projects/Experience/Contact UI, CSS tokens, EN/VI switching, `portfolio.ts`/`projects.ts` | [`context/frontend-and-design.md`](context/frontend-and-design.md) |
| `/graduation`, `/graduation/admin`, `/api/graduation/*`, Three.js paper plane, invite scripts | [`context/graduation.md`](context/graduation.md) |
| Searching the live Knowledge Base for debugging | [`skills/knowledge_search/SKILL.md`](skills/knowledge_search/SKILL.md) |
| Creating/publishing a new KB article or verified fix | [`skills/knowledge_create/SKILL.md`](skills/knowledge_create/SKILL.md) |
| Logging a hard-won lesson / postmortem | [`skills/knowledge_self_define/SKILL.md`](skills/knowledge_self_define/SKILL.md) |
| UX/UI wireframe, heuristic audit, accessibility review | [`skills/design-ux-ui/SKILL.md`](skills/design-ux-ui/SKILL.md) |
| BRD, SRS, FRD, User Stories, RTM | [`skills/bda/SKILL.md`](skills/bda/SKILL.md) |

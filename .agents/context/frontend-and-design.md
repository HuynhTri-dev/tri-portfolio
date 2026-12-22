# Frontend, Design System & Data Modules

## Dual Theme Architecture

This repo has **two intentionally separate visual systems**:

### 1. Main Portfolio & Blog — **Cyber-Arboretum**
- **Layout**: `src/layouts/BaseLayout.astro`
- **Styles**: `src/styles/global.css` (imports `tailwindcss`, `tokens.css`, `mermaid.css`) + `katex/dist/katex.min.css`
- **Fonts**: `Be Vietnam Pro` (`--font-sans`), `IBM Plex Mono` (`--font-mono`)
- **Key Tokens** (`src/styles/tokens.css`):
  - Surfaces: `--forest-black: #0a100c`, `--deep-background: #101813`, `--elevated-background: #17211a`, `--wood-surface: #1c1611`
  - Accents: `--brand-green: #22d68a`, `--brand-soft: #7ff0ba`, `--technical-blue: #4f9cf9`, `--wood-natural: #c47e49`, `--wood-soft: #e0a36b`, `--wood-bright: #f2c594`
  - Text: `--text-main: #f6f4ee`, `--text-secondary: #cdc7bc`, `--text-muted: #9e978a`
  - Borders: `--border-default`, `--border-active`, `--border-blue`, `--border-wood`, `--border-wood-strong`
  - Radii: `--radius-small: 12px`, `--radius-standard: 18px`, `--radius-feature: 24px`, `--radius-pill: 999px`
- **Diagrams**: `src/lib/utils/mermaid.ts` renders Mermaid diagrams client-side with pan/drag, zoom controls, and fullscreen lightbox.
- **Chrome**: `Header.astro`, `Footer.astro`, `CyberForestHud.astro` (card spotlight border only), `SystemDepthBackground.astro`.
- **Homepage forest** (`SystemDepthBackground.astro` + `src/lib/forest/`), homepage only:
  - **Backdrop mode**: the camera follows page scroll up the stream; capped at 30fps, ~10fps once dimmed past the hero, paused in hidden tabs, one still frame with reduced motion.
  - **Walk mode**: the hero's `[data-forest-enter]` button sets `html.forest-walking`, makes header/main/footer `inert` and shows `#forest-hud`. WASD/Shift/drag or virtual stick; Esc, the button and browser Back all exit through `history`.
  - **Stations** follow the order of `profileLinks` in `portfolio.ts`: adding a link needs a matching point in `STATION_POINTS` (`layout.ts`) and a crown in `CROWNS` (`geometry.ts`).
  - **Events**: listens to `portfolio:capability-change` to tint the circuit glow.

### 2. Graduation Microsite (`/graduation`) — **Boarding Pass**
- **Layout**: `src/layouts/GraduationLayout.astro`
- **Styles**: `src/styles/graduation.css`
- **Palette**: `--grad-cream: #FAF4E8`, `--grad-cream-deep: #EFE6D5`, `--grad-navy: #14274E`, `--grad-navy-soft: #1E3A6E`, `--grad-red: #D93226`, `--grad-red-deep: #A82018`
- **Fonts**: `Be Vietnam Pro`, `IBM Plex Mono` (`.font-mono-ticket`)
- **Language**: Vietnamese (`lang="vi"`).

## Bilingual EN/VI Switching Convention

The main site supports live EN/VI switching without reloading:
1. Mark translatable elements with `data-en="..."` and `data-vi="..."`.
2. `src/components/layout/Header.astro` manages `[data-language]` buttons, sets `document.documentElement.lang`, swaps `element.textContent`, saves to `localStorage.setItem("portfolio-language", language)`, and dispatches:
   ```ts
   window.dispatchEvent(new CustomEvent("portfolio:language", { detail: { language } }));
   ```
3. React islands (e.g., `SkillTreeMatrix`) and page scripts (`404.astro`, `blog/index.astro`, `ProjectIndex.astro`) read `localStorage.getItem("portfolio-language")` on init and listen to `"portfolio:language"`.

## Component Organization (`src/components/`)

- **`home/`**: `Hero.astro`, `ProjectsSection.astro`, `ExperienceSection.astro`, `TechnologySection.astro`, `SoftSkillsSection.astro`, `AchievementsSection.astro`, `EducationSection.astro`, `BeyondCodeSection.astro`, `ContactSection.astro`, `HomeReveal.astro`, `SystemDepthBackground.astro`.
- **`layout/`**: `Header.astro`, `Footer.astro`, `CyberForestHud.astro`.
- **`project/`**: `ProjectIndex.astro`, `ProjectDossier.astro`.
- **`blog/`**: `ArticleConsultingCta.astro`.
- **`ui/`**: `SectionHeading.astro`.
- **`islands/`** (React):
  - `SkillTreeMatrix.tsx` (+ `.css`) — F–S engineering mastery matrix linked to KB articles
  - `TechTrail.tsx` (+ `.css`)
  - `SkillGraphNetwork.tsx` + modular `skill-graph/`:
    - `constants.ts`, `geometry.ts`, `types.ts`, `index.ts`
    - `components/`: `ArboretumDomainTabs.tsx`, `ArboretumDossier.tsx`, `ArboretumFooter.tsx`, `ArboretumSvgCanvas.tsx`, `ArboretumToolbar.tsx`, `ArboretumTooltip.tsx`, `SvgBoughEdge.tsx`, `SvgNodeRender.tsx`
- **`src/lib/forest/`** (Walkable 3D Cybernetic Forest):
  - `engine.ts` — Three.js renderer, frame loop, GPU cleanup, dual modes (scroll-driven backdrop & first-person walk).
  - `layout.ts` — Pure seeded master plan (terrain, stream, paths, bridges, stations, vegetation, colliders, scroll track) shared by worker, engine, and build-time SVG mini-map in `SystemDepthBackground.astro`.
  - `geometry.ts`, `mesh-builder.ts`, `forest.worker.ts` — Zero-Three.js flat-shaded typed-array mesh builder running in a Web Worker.
  - `geometry-cache.ts` — IndexedDB cache (`forest-geometry`, store `assets`, invalidated by `GEOMETRY_VERSION`).
  - `materials.ts` — Shared vertex-lit GLSL shaders with `AMBIENT` ↔ `WALK` mood blending.
  - `quality.ts` — Adaptive tiers `0`–`2` (pixel ratio, density, fireflies, sun shafts), persisted in `localStorage("forest-quality-v1")`.
  - `walk-controls.ts` — First-person WASD/Arrows, drag-to-look, virtual joystick, spatial-grid circle collision.
- **`src/lib/utils/image.ts`**: `optimizedImage(src)` maps local PNG/JPG paths to `.webp` twins listed in `src/data/webp-manifest.json` (45 entries; originals kept for OG/external/DB links).
- **`graduation/`**: See [`graduation.md`](graduation.md).

## Centralized Data Files (`src/data/`)

- **`portfolio.ts`**:
  - `profileLinks`, `techGroups` (`BE`, `AI`, `DT`, `DV`, `UI`, ...)
  - `experiences`: 4 top-level organizations:
    - `idb` (multiple sub-projects: `idb-tier1-bank-voicebot`, `idb-telematics-telephony`, `idb-welcome-report`, `idb-fintech-call-monitor`, `idb-enterprise-crm-call-monitor`, `idb-tier1-bank-poc`, `idb-commercial-bank-poc`, `idb-digital-bank-poc`)
    - `ritavo` (`ritavo-prodid`)
    - `vinagreen` (`vinagreen-edge`)
    - `omnimer` (`omnimer-health`, `omnimer-food`)
- **`projects.ts`**: 13 catalog items grouped into `active`, `case-study`, and `github`:
  - `between-us`, `vinagreen`, `ai-finance-pro`, `prodid`, `omnimer-health`, `omnimer-food`, `cj-crop`, `omnimer-health-web`, `company-chatbot-lod`, `rental-management`, `clothing-store-management`, `omnishift`, `riskchance`.
- **`skill-matrix.ts`**: Structured `F`–`S` mastery matrix across 7 domains (`PM`, `BA`, `DA`, `BE`, `AI`, `FE`, `INFRA`).
- **`graduation.ts`**: Event metadata, 2022–2026 milestones, thank-you note, photos, and `.ics` builder.

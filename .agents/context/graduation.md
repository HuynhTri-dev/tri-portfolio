# Graduation Invitation Subsystem (`/graduation`)

Standalone, mobile-friendly Vietnamese interactive boarding-pass invitation for **Huỳnh Minh Trí — Flight `GRAD-27` (`UNI → WORLD`)**.

## Event Metadata (`src/data/graduation.ts`)

- **Date/Time**: Friday, `15/01/2027` at `07:30` (`2027-01-15T07:30:00+07:00`)
- **Venue**: `Hội trường E3.05-01`, HUTECH — Thu Duc Campus (Khu E), SHTP, TP. Thủ Đức, TP.HCM
- **Helpers**: `buildGraduationIcsContent()`, Google Calendar URL, Google Maps embed & direct URLs
- **Story & Media**: `JOURNEY_MILESTONES` (2022–2026, 5 flight legs), `THANK_YOU_NOTE`, `HOST_AVATAR`, `HERO_FLOATING_PHOTOS`, `MILESTONE_PHOTOS`, `MEMORY_GALLERY`

## Component Flow (`src/components/graduation/`)

Orchestrated by `GraduationExperience.tsx` (React client island mounted in `src/pages/graduation/index.astro`):

1. **`BoardingPassHero.tsx`**: Personalized ticket (`?to=<Name>`), guest enters name and tears boarding pass (`POST /api/graduation/draft`).
2. **`FlightJourneyTimeline.tsx`**: Scrollable 2022–2026 flight journey timeline with `MilestoneIllustrations.tsx`, `PolaroidFrame.tsx`, and 3D airplane visuals.
3. **`EventLogisticsSection.tsx`**: Date, time, HUTECH Khu E map, Google Calendar + `.ics` download, contact links.
4. **`FinalRsvpForm.tsx`**: Final RSVP confirmation (`go` | `maybe` | `declined`), relationship (`university` | `colleague` | `family` | `other`), message (`POST /api/graduation/rsvp`).
5. **`PassengerDepartureBoard.tsx`**: Live board of confirmed `'go'` passengers and wishes (`GET /api/graduation/wall`).
6. **`SouvenirTicketCard.tsx`** & **`PhotoLightbox.tsx`**: Shareable souvenir ticket & gallery lightbox.
7. **`GraduationAdminDashboard.tsx`**: Used by `/graduation/admin` to inspect RSVPs, filter by status, and generate `?to=` links.

### 3D & Vector Assets
- `three/PaperPlane3DCanvas.tsx` + `three/paperPlaneModel.ts`: Procedural red origami paper airplane with banking/pointer/scroll flight and wind ribbon particles.
- `three/PaperPlaneUnfoldCanvas.tsx` + `three/paperPlaneUnfoldModel.ts`: Hinged 3D origami airplane unfolding into the warm-cream "FINAL CHECK-IN" sheet.
- `illustrations/MilestoneIllustrations.tsx`, `illustrations/PaperPlaneHeroSvg.tsx`.

## Persistence & Idempotency

- Client stores session in `localStorage` under `STORAGE_KEY = "tri-graduation-guest-v2"` (`{ id, fullName, invitedKey, confirmedStatus }`).
- `src/lib/services/graduation.service.ts` persists to `graduation_guests` table via atomic `INSERT ... ON CONFLICT(id) DO UPDATE`.
  - Safe against double-clicks and retries.
  - Guests with identical names (or sharing a device with a new `?to=` link) get distinct UUIDs and never overwrite each other.
  - Re-tearing a ticket preserves an already confirmed status (`go`/`maybe`/`declined`).

## API Endpoints (`/api/graduation/*`, all SSR)

| Method | Path | Auth | Body / Query | Notes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/graduation/draft` | Public | `{ id?, fullName, invitedName? }` | Creates/updates guest as `draft` |
| `POST` | `/api/graduation/rsvp` | Public | `{ id?, fullName, invitedName?, status, relationship?, message? }` | Finalizes status (`go`\|`maybe`\|`declined`), message max 500 chars |
| `GET` | `/api/graduation/wall` | Public | — | Confirmed `'go'` passengers & wishes |
| `GET` | `/api/graduation/guests` | Admin key | `?key=<key>` or `Authorization: Bearer <key>`, optional `?status=` | Full list + stats (`total`, `go`, `maybe`, `declined`, `draft`) |

Admin key resolution (`getConfiguredGraduationAdminKey()`): `GRADUATION_ADMIN_KEY` → `KB_API_KEY` (via `process.env`, `globalThis`, or `cloudflare:workers` `env`) → dev fallback.

## Invite Generation & Dispatch CLIs

CSV format (`data/graduation-invites.example.csv`):
```csv
name,xung_ho,channel,handle,tone
```
- `channel`: `zalo` | `messenger` (`fb`)
- `tone`: `ban` | `sep` (`lead`) | `giadinh` (`family`) | `nguoiyeu` (`ny`)

Commands:
- `npm run grad:invites` — Generates personalized `?to=` URLs, tailored Vietnamese messages, deep chat links (`zalo.me` / `m.me`), and a 1-click Dispatch Dashboard HTML.
- `npm run grad:auto-send` — Playwright runner for Zalo Web / Messenger:
  - Default: review mode (opens chat, fills message, waits for Enter)
  - `-- --dry-run`: fill only, no send
  - `-- --auto`: auto-send with random 6–12s delay
  - `-- --reset-log`: clear sent log

> Privacy note: `data/graduation-invites.csv` contains real guest contacts. Never print its contents or commit sensitive details.

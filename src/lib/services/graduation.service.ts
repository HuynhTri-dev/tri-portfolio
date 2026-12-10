/**
 * @name graduation.service.ts
 * @description Service managing graduation invitation guests (draft -> go/maybe/declined) in Cloudflare D1 / local SQLite.
 */

import { getDb, type IDatabase } from "../db/client";

export type GuestStatus = "draft" | "go" | "maybe" | "declined";
export type GuestRelationship = "university" | "colleague" | "family" | "other";

export interface GraduationGuest {
  id: string;
  full_name: string;
  invited_name: string | null;
  status: GuestStatus;
  relationship: GuestRelationship | null;
  message: string | null;
  created_at: string;
  updated_at: string;
}

export interface GraduationStats {
  total: number;
  go: number;
  maybe: number;
  declined: number;
  draft: number;
}

export interface PublicWallPassenger {
  id: string;
  full_name: string;
  message: string | null;
  updated_at: string;
}

const VALID_STATUSES: GuestStatus[] = ["draft", "go", "maybe", "declined"];
const VALID_RELATIONSHIPS: GuestRelationship[] = ["university", "colleague", "family", "other"];

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS graduation_guests (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    invited_name TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'go', 'maybe', 'declined')),
    relationship TEXT,
    message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

function resolveGuestId(candidate?: string): string {
  if (candidate && SAFE_ID_RE.test(candidate.trim())) {
    return candidate.trim();
  }
  return generateId();
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getConfiguredGraduationAdminKey(): Promise<string> {
  let key =
    (typeof process !== "undefined" && process.env
      ? process.env.GRADUATION_ADMIN_KEY || process.env.KB_API_KEY
      : null) ||
    (globalThis as any)?.GRADUATION_ADMIN_KEY ||
    (globalThis as any)?.KB_API_KEY;

  if (!key) {
    try {
      const cf = await import("cloudflare:workers");
      const env = cf?.env as Record<string, string | undefined> | undefined;
      key = env?.GRADUATION_ADMIN_KEY || env?.KB_API_KEY;
    } catch {
      // Not in Cloudflare Workers runtime
    }
  }

  return key || "tri-kb-secret-key-2026";
}

export class GraduationService {
  private db: IDatabase;
  private tableReady = false;

  constructor(d1Binding?: any) {
    this.db = getDb(d1Binding);
  }

  private async ensureTable(): Promise<void> {
    if (this.tableReady) return;
    await this.db.execute(CREATE_TABLE_SQL);
    this.tableReady = true;
  }

  async getById(id: string): Promise<GraduationGuest | null> {
    await this.ensureTable();
    const res = await this.db.query<GraduationGuest>(
      "SELECT * FROM graduation_guests WHERE id = ? LIMIT 1",
      [id]
    );
    return res.results[0] || null;
  }

  async createOrUpdateDraft(input: {
    id?: string;
    fullName: string;
    invitedName?: string | null;
  }): Promise<GraduationGuest> {
    await this.ensureTable();
    const id = resolveGuestId(input.id);
    const fullName = input.fullName.trim().slice(0, 100);
    const invitedName = input.invitedName ? input.invitedName.trim().slice(0, 100) : null;
    const now = new Date().toISOString();

    // Atomic UPSERT by unique guest UUID:
    // - Prevents duplicate rows on concurrent double-submits
    // - Never overwrites another guest with the same name (each guest has their own UUID)
    // - Preserves existing confirmed status ('go'/'maybe'/'declined') if guest re-tears ticket
    await this.db.execute(
      `INSERT INTO graduation_guests (id, full_name, invited_name, status, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         full_name = excluded.full_name,
         invited_name = COALESCE(excluded.invited_name, graduation_guests.invited_name),
         updated_at = excluded.updated_at`,
      [id, fullName, invitedName, now, now]
    );
    return (await this.getById(id))!;
  }

  async submitRsvp(input: {
    id?: string;
    fullName: string;
    invitedName?: string | null;
    status: Exclude<GuestStatus, "draft">;
    relationship?: GuestRelationship | null;
    message?: string | null;
  }): Promise<GraduationGuest> {
    await this.ensureTable();
    const id = resolveGuestId(input.id);
    const fullName = input.fullName.trim().slice(0, 100);
    const invitedName = input.invitedName ? input.invitedName.trim().slice(0, 100) : null;
    const status = VALID_STATUSES.includes(input.status) ? input.status : "go";
    const relationship =
      input.relationship && VALID_RELATIONSHIPS.includes(input.relationship)
        ? input.relationship
        : "other";
    const message = input.message ? input.message.trim().slice(0, 500) : null;
    const now = new Date().toISOString();

    // Atomic UPSERT by unique guest UUID (idempotent against retries / double-clicks)
    await this.db.execute(
      `INSERT INTO graduation_guests (id, full_name, invited_name, status, relationship, message, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         full_name = excluded.full_name,
         invited_name = COALESCE(excluded.invited_name, graduation_guests.invited_name),
         status = excluded.status,
         relationship = excluded.relationship,
         message = excluded.message,
         updated_at = excluded.updated_at`,
      [id, fullName, invitedName, status, relationship, message, now, now]
    );
    return (await this.getById(id))!;
  }

  async listGuests(statusFilter?: string): Promise<{ guests: GraduationGuest[]; stats: GraduationStats }> {
    await this.ensureTable();
    const allRes = await this.db.query<GraduationGuest>(
      "SELECT * FROM graduation_guests ORDER BY updated_at DESC, created_at DESC"
    );
    const all = allRes.results;

    const stats: GraduationStats = {
      total: all.length,
      go: all.filter((g) => g.status === "go").length,
      maybe: all.filter((g) => g.status === "maybe").length,
      declined: all.filter((g) => g.status === "declined").length,
      draft: all.filter((g) => g.status === "draft").length,
    };

    const guests =
      statusFilter && VALID_STATUSES.includes(statusFilter as GuestStatus)
        ? all.filter((g) => g.status === statusFilter)
        : all;

    return { guests, stats };
  }

  async listPublicWall(limit = 30): Promise<{
    passengers: PublicWallPassenger[];
    totalGoing: number;
  }> {
    await this.ensureTable();
    const safeLimit = Math.max(1, Math.min(60, limit));
    const countRes = await this.db.query<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM graduation_guests WHERE status = 'go'"
    );
    const listRes = await this.db.query<PublicWallPassenger>(
      `SELECT id, full_name, message, updated_at
       FROM graduation_guests
       WHERE status = 'go'
       ORDER BY updated_at DESC, created_at DESC
       LIMIT ?`,
      [safeLimit]
    );

    return {
      passengers: listRes.results,
      totalGoing: Number(countRes.results[0]?.cnt || 0),
    };
  }
}

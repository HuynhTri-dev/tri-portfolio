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
    const fullName = input.fullName.trim().slice(0, 100);
    const invitedName = input.invitedName ? input.invitedName.trim().slice(0, 100) : null;
    const now = new Date().toISOString();

    if (input.id) {
      const existing = await this.getById(input.id);
      if (existing) {
        await this.db.execute(
          `UPDATE graduation_guests
           SET full_name = ?,
               invited_name = COALESCE(?, invited_name),
               updated_at = ?
           WHERE id = ?`,
          [fullName, invitedName, now, existing.id]
        );
        return (await this.getById(existing.id))!;
      }
    }

    const id = generateId();
    await this.db.execute(
      `INSERT INTO graduation_guests (id, full_name, invited_name, status, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, ?)`,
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
    const fullName = input.fullName.trim().slice(0, 100);
    const invitedName = input.invitedName ? input.invitedName.trim().slice(0, 100) : null;
    const status = VALID_STATUSES.includes(input.status) ? input.status : "go";
    const relationship =
      input.relationship && VALID_RELATIONSHIPS.includes(input.relationship)
        ? input.relationship
        : "other";
    const message = input.message ? input.message.trim().slice(0, 500) : null;
    const now = new Date().toISOString();

    if (input.id) {
      const existing = await this.getById(input.id);
      if (existing) {
        await this.db.execute(
          `UPDATE graduation_guests
           SET full_name = ?,
               status = ?,
               relationship = ?,
               message = ?,
               updated_at = ?
           WHERE id = ?`,
          [fullName, status, relationship, message, now, existing.id]
        );
        return (await this.getById(existing.id))!;
      }
    }

    const id = generateId();
    await this.db.execute(
      `INSERT INTO graduation_guests (id, full_name, invited_name, status, relationship, message, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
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
}

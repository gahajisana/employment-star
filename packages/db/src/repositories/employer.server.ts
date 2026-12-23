import { and, eq, gte, isNull } from "drizzle-orm";

import type { AppDb } from "../index.server";
import {
  employerSessions,
  employerUsers,
  type EmployerSessionRecord,
  type EmployerUserRecord,
} from "../schema";

/** Finds or creates an employer account for the normalized email address. */
export async function upsertEmployerUserByEmail(
  db: AppDb,
  email: string,
  now: Date,
): Promise<EmployerUserRecord> {
  const [existing] = await db
    .select()
    .from(employerUsers)
    .where(eq(employerUsers.email, email))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(employerUsers)
      .set({ updatedAt: now })
      .where(eq(employerUsers.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(employerUsers)
    .values({
      id: `emp_${crypto.randomUUID()}`,
      email,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return created;
}

/** Finds an employer account by ID. */
export async function findEmployerUserById(
  db: AppDb,
  employerUserId: string,
): Promise<EmployerUserRecord | null> {
  const [user] = await db
    .select()
    .from(employerUsers)
    .where(eq(employerUsers.id, employerUserId))
    .limit(1);

  return user ?? null;
}

/** Persists a new employer session row in D1. */
export async function createEmployerSessionRecord(
  db: AppDb,
  input: {
    id: string;
    employerUserId: string;
    expiresAt: Date;
    createdAt: Date;
  },
): Promise<void> {
  await db.insert(employerSessions).values({
    id: input.id,
    employerUserId: input.employerUserId,
    expiresAt: input.expiresAt,
    createdAt: input.createdAt,
    revokedAt: null,
  });
}

/** Reads an active (non-revoked, non-expired) employer session row by ID. */
export async function findActiveEmployerSessionRecord(
  db: AppDb,
  id: string,
  now: Date,
): Promise<EmployerSessionRecord | null> {
  const [session] = await db
    .select()
    .from(employerSessions)
    .where(
      and(
        eq(employerSessions.id, id),
        isNull(employerSessions.revokedAt),
        gte(employerSessions.expiresAt, now),
      ),
    )
    .limit(1);

  return session ?? null;
}

/** Extends an employer session expiration timestamp. */
export async function updateEmployerSessionExpiry(
  db: AppDb,
  id: string,
  expiresAt: Date,
): Promise<void> {
  await db
    .update(employerSessions)
    .set({ expiresAt })
    .where(
      and(eq(employerSessions.id, id), isNull(employerSessions.revokedAt)),
    );
}

/** Revokes an employer session so its cookie is immediately invalid. */
export async function revokeEmployerSessionRecord(
  db: AppDb,
  id: string,
  now: Date,
): Promise<void> {
  await db
    .update(employerSessions)
    .set({ revokedAt: now })
    .where(
      and(eq(employerSessions.id, id), isNull(employerSessions.revokedAt)),
    );
}

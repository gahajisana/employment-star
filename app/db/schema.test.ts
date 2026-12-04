import { describe, expect, it } from "vitest";
import { createTestD1 } from "../test/d1";

async function seed(db: D1Database) {
  await db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('u1', 'en', 1, 1)",
    )
    .run();
  await db
    .prepare(
      "INSERT INTO resumes (user_id, content, version, updated_at) VALUES ('u1', '{}', 0, 1)",
    )
    .run();
}

const insertVersion = (db: D1Database, id: string, number: number) =>
  db
    .prepare(
      "INSERT INTO resume_versions (id, user_id, number, content, completeness, change, created_at) VALUES (?, 'u1', ?, '{}', 0, '{}', 1)",
    )
    .bind(id, number)
    .run();

describe("resume tables", () => {
  it("rejects a duplicate (user_id, number)", async () => {
    const db = createTestD1();
    await seed(db);
    await insertVersion(db, "a", 1);
    await expect(insertVersion(db, "b", 1)).rejects.toThrow();
  });

  it("cascades on user delete", async () => {
    const db = createTestD1();
    await seed(db);
    await insertVersion(db, "a", 1);
    await db.prepare("DELETE FROM users WHERE id = 'u1'").run();
    const resumes = await db.prepare("SELECT * FROM resumes").all();
    const versions = await db.prepare("SELECT * FROM resume_versions").all();
    expect(resumes.results).toHaveLength(0);
    expect(versions.results).toHaveLength(0);
  });
});

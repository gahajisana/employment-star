import { beforeEach, describe, expect, it } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { chapterProgress } from "@employment-star/db/schema";
import { createTestD1 } from "../test/d1";
import {
  firstOpenUndone,
  getContinueCourse,
  getClass,
  listClasses,
  setChapterDone,
} from "./classes.server";

const CV = "cv-yang-dibaca-recruiter";

let db: AppDb;
beforeEach(async () => {
  const d1 = createTestD1();
  db = createDb(d1);
  for (const id of ["A", "B"])
    await d1
      .prepare(
        "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES (?, 'en', 1, 1)",
      )
      .bind(id)
      .run();
});

describe("listClasses", () => {
  it("lists 20 classes with null progress for guests", async () => {
    const list = await listClasses(db, null, "id");
    expect(list).toHaveLength(20);
    expect(list[0]).toMatchObject({ id: CV, chapterCount: 8, done: null });
  });
});

describe("getContinueCourse", () => {
  it("uses the most recently active unfinished course and its next chapter", async () => {
    await db.insert(chapterProgress).values([
      {
        userId: "A",
        classId: "excel-kantor",
        chapter: 1,
        completedAt: new Date(1_000),
      },
      {
        userId: "A",
        classId: CV,
        chapter: 1,
        completedAt: new Date(2_000),
      },
    ]);

    expect(await getContinueCourse(db, "A", "en")).toMatchObject({
      id: CV,
      chapter: 2,
      done: 1,
    });

    await db.insert(chapterProgress).values(
      Array.from({ length: 7 }, (_, index) => ({
        userId: "A",
        classId: CV,
        chapter: index + 2,
        completedAt: new Date(3_000 + index),
      })),
    );
    expect(await getContinueCourse(db, "A", "en")).toMatchObject({
      id: "excel-kantor",
      chapter: 2,
      done: 1,
    });
  });

  it("starts the first course for a member with no progress", async () => {
    expect(await getContinueCourse(db, "A", "en")).toMatchObject({
      id: CV,
      chapter: 1,
      done: 0,
    });
  });
});

describe("getClass", () => {
  it("never sends locked chapter content to guests", async () => {
    const view = await getClass(db, CV, null, "id");
    expect(view?.chapters).toHaveLength(8);
    for (const ch of view!.chapters.slice(0, 2)) {
      expect(ch.locked).toBe(false);
      expect(ch).toHaveProperty("body");
    }
    for (const ch of view!.chapters.slice(2)) {
      expect(ch.locked).toBe(true);
      expect(ch).not.toHaveProperty("body");
      expect(ch).not.toHaveProperty("points");
      expect(ch).not.toHaveProperty("videoUrl");
    }
  });

  it("opens every chapter for a signed-in user", async () => {
    const view = await getClass(db, CV, "A", "id");
    expect(view!.chapters.every((ch) => !ch.locked && "body" in ch)).toBe(true);
  });

  it("returns null for an unknown class", async () => {
    expect(await getClass(db, "nope", "A", "id")).toBeNull();
  });
});

describe("setChapterDone", () => {
  it("is idempotent, per user, and undoable", async () => {
    expect(await setChapterDone(db, "A", CV, 3, true)).toEqual({
      done: 1,
      total: 8,
    });
    expect(await setChapterDone(db, "A", CV, 3, true)).toEqual({
      done: 1,
      total: 8,
    });
    expect((await getClass(db, CV, "A", "id"))!.chapters[2].done).toBe(true);
    const [a] = await listClasses(db, "A", "id");
    const [b] = await listClasses(db, "B", "id");
    expect(a.done).toBe(1);
    expect(b.done).toBe(0);

    expect(await setChapterDone(db, "A", CV, 3, false)).toEqual({
      done: 0,
      total: 8,
    });
    expect(await setChapterDone(db, "A", CV, 3, false)).toEqual({
      done: 0,
      total: 8,
    });
  });

  it("rejects unknown classes and chapters", async () => {
    expect(await setChapterDone(db, "A", "nope", 1, true)).toBe("notFound");
    expect(await setChapterDone(db, "A", CV, 0, true)).toBe("notFound");
    expect(await setChapterDone(db, "A", CV, 9, true)).toBe("notFound");
    expect(await setChapterDone(db, "A", CV, 1.5, true)).toBe("notFound");
  });
});

describe("firstOpenUndone", () => {
  it("picks the first chapter not done, else 1", async () => {
    expect(firstOpenUndone((await getClass(db, CV, "A", "id"))!)).toBe(1);
    await setChapterDone(db, "A", CV, 1, true);
    await setChapterDone(db, "A", CV, 2, true);
    expect(firstOpenUndone((await getClass(db, CV, "A", "id"))!)).toBe(3);
    for (let n = 3; n <= 8; n++) await setChapterDone(db, "A", CV, n, true);
    expect(firstOpenUndone((await getClass(db, CV, "A", "id"))!)).toBe(1);
  });
});

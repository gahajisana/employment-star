import { and, desc, eq } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import type { Lang } from "../i18n";
import { chapterProgress } from "@employment-star/db/schema";
import {
  CLASSES,
  findClass,
  inLang,
  isChapterOpen,
  type ClassCategory,
} from "./catalog.server";

export type ClassSummary = {
  id: string;
  title: string;
  category: ClassCategory;
  cover: string;
  minutes: number;
  chapterCount: number;
  /** Chapters done; null for guests. */
  done: number | null;
};

export type ContinueCourse = {
  id: string;
  title: string;
  category: ClassCategory;
  chapter: number;
  chapterTitle: string;
  chapterCount: number;
  done: number;
};

export type ChapterView =
  | { n: number; title: string; locked: true; done: boolean }
  | {
      n: number;
      title: string;
      locked: false;
      done: boolean;
      body: string;
      points: string[];
      videoUrl: string | null;
    };

export type ClassView = Omit<
  ClassSummary,
  "chapterCount" | "done" | "cover"
> & {
  done: number | null;
  chapters: ChapterView[];
};

/** "classId:chapter" for every chapter the user has done. */
async function doneKeys(db: AppDb, userId: string, classId?: string) {
  const rows = await db
    .select({ classId: chapterProgress.classId, n: chapterProgress.chapter })
    .from(chapterProgress)
    .where(
      classId
        ? and(
            eq(chapterProgress.userId, userId),
            eq(chapterProgress.classId, classId),
          )
        : eq(chapterProgress.userId, userId),
    );
  return new Set(rows.map((r) => `${r.classId}:${r.n}`));
}

export async function listClasses(
  db: AppDb,
  userId: string | null,
  lang: Lang,
): Promise<ClassSummary[]> {
  const done = userId ? await doneKeys(db, userId) : null;
  return CLASSES.map((c) => {
    const { id, title, category, cover, minutes, chapters } = inLang(c, lang);
    return {
      id,
      title,
      category,
      cover,
      minutes,
      chapterCount: chapters.length,
      done: done
        ? chapters.filter((_, i) => done.has(`${id}:${i + 1}`)).length
        : null,
    };
  });
}

/** Latest in-progress class, or the first class not started yet. */
export async function getContinueCourse(
  db: AppDb,
  userId: string,
  lang: Lang,
): Promise<ContinueCourse | null> {
  const rows = await db
    .select({
      classId: chapterProgress.classId,
      chapter: chapterProgress.chapter,
    })
    .from(chapterProgress)
    .where(eq(chapterProgress.userId, userId))
    .orderBy(desc(chapterProgress.completedAt), desc(chapterProgress.classId));
  const doneByClass = new Map<string, Set<number>>();
  for (const row of rows) {
    let done = doneByClass.get(row.classId);
    if (!done) {
      done = new Set();
      doneByClass.set(row.classId, done);
    }
    done.add(row.chapter);
  }

  const candidates = new Set([
    ...doneByClass.keys(),
    ...CLASSES.map((c) => c.id),
  ]);
  for (const id of candidates) {
    const raw = findClass(id);
    if (!raw) continue;
    const course = inLang(raw, lang);
    const done = doneByClass.get(id) ?? new Set<number>();
    const chapterIndex = course.chapters.findIndex(
      (_, index) => !done.has(index + 1),
    );
    if (chapterIndex < 0) continue;
    return {
      id,
      title: course.title,
      category: course.category,
      chapter: chapterIndex + 1,
      chapterTitle: course.chapters[chapterIndex].title,
      chapterCount: course.chapters.length,
      done: done.size,
    };
  }
  return null;
}

export async function getClass(
  db: AppDb,
  id: string,
  userId: string | null,
  lang: Lang,
): Promise<ClassView | null> {
  const raw = findClass(id);
  if (!raw) return null;
  const found = inLang(raw, lang);
  const done = userId ? await doneKeys(db, userId, id) : new Set<string>();
  const chapters = found.chapters.map((ch, i): ChapterView => {
    const n = i + 1;
    const base = { n, title: ch.title, done: done.has(`${id}:${n}`) };
    // Locked chapters carry no content at all: nothing to leak.
    return isChapterOpen(n, !!userId)
      ? {
          ...base,
          locked: false,
          body: ch.body,
          points: [...ch.points],
          videoUrl: ch.videoUrl,
        }
      : { ...base, locked: true };
  });
  return {
    id,
    title: found.title,
    category: found.category,
    minutes: found.minutes,
    done: userId ? chapters.filter((c) => c.done).length : null,
    chapters,
  };
}

export async function setChapterDone(
  db: AppDb,
  userId: string,
  classId: string,
  n: number,
  done: boolean,
): Promise<{ done: number; total: number } | "notFound"> {
  const found = findClass(classId);
  if (!found || !Number.isInteger(n) || n < 1 || n > found.chapters.length)
    return "notFound";
  if (done)
    await db
      .insert(chapterProgress)
      .values({ userId, classId, chapter: n, completedAt: new Date() })
      .onConflictDoNothing();
  else
    await db
      .delete(chapterProgress)
      .where(
        and(
          eq(chapterProgress.userId, userId),
          eq(chapterProgress.classId, classId),
          eq(chapterProgress.chapter, n),
        ),
      );
  return {
    done: (await doneKeys(db, userId, classId)).size,
    total: found.chapters.length,
  };
}

/** First chapter not done yet; 1 when nothing or everything is done. */
export const firstOpenUndone = (view: ClassView) =>
  view.chapters.find((c) => !c.done)?.n ?? 1;

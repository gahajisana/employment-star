import { describe, expect, it } from "vitest";

import { CLASSES_EN } from "./catalog.en.server";
import { CLASSES, findClass, inLang, isChapterOpen } from "./catalog.server";

describe("isChapterOpen", () => {
  it("opens chapters 1–2 to guests and everything to signed-in users", () => {
    expect(isChapterOpen(1, false)).toBe(true);
    expect(isChapterOpen(2, false)).toBe(true);
    expect(isChapterOpen(3, false)).toBe(false);
    expect(isChapterOpen(3, true)).toBe(true);
    expect(isChapterOpen(12, true)).toBe(true);
  });
});

describe("CLASSES", () => {
  it("has 20 classes with unique slug ids, 5 per category", () => {
    expect(CLASSES).toHaveLength(20);
    const ids = CLASSES.map((c) => c.id);
    expect(new Set(ids).size).toBe(20);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    for (const category of ["resume", "interview", "technical", "workplace"])
      expect(CLASSES.filter((c) => c.category === category)).toHaveLength(5);
    expect(CLASSES.slice(0, 3).every((c) => c.category === "resume")).toBe(
      true,
    );
  });

  it("gives every chapter a title, a body and exactly 3 points", () => {
    for (const c of CLASSES) {
      expect(c.chapters.length).toBeGreaterThanOrEqual(6);
      expect(c.chapters.length).toBeLessThanOrEqual(12);
      expect(c.minutes).toBeGreaterThan(0);
      expect(c.cover.trim()).not.toBe("");
      for (const ch of c.chapters) {
        expect(ch.title.trim()).not.toBe("");
        expect(ch.body.trim()).not.toBe("");
        expect(ch.points).toHaveLength(3);
        for (const p of ch.points) expect(p.trim()).not.toBe("");
      }
    }
  });

  it("gives each chapter its own video", () => {
    const urls = CLASSES.flatMap((c) => c.chapters.map((x) => x.videoUrl));
    // Only "Saat ada gangguan" has no fitting video.
    expect(urls.filter((u) => u === null)).toHaveLength(1);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls)
      if (u !== null)
        expect(u).toMatch(
          /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$/,
        );
  });

  it("keeps the canvas chapters for the CV class", () => {
    expect(
      findClass("cv-yang-dibaca-recruiter")?.chapters.map((c) => c.title),
    ).toEqual([
      "Kenapa CV sering ditolak",
      "Struktur CV yang rapi",
      "Menulis ringkasan profil",
      "Pengalaman kerja",
      "Pendidikan dan sertifikat",
      "Menulis keahlian",
      "Menyesuaikan CV per lowongan",
      "Cek akhir sebelum kirim",
    ]);
    expect(findClass("nope")).toBeUndefined();
  });
});

describe("English text", () => {
  it("translates every class and chapter, in the same shape", () => {
    expect(Object.keys(CLASSES_EN).sort()).toEqual(
      CLASSES.map((c) => c.id).sort(),
    );
    for (const c of CLASSES) {
      const en = inLang(c, "en");
      expect(en.chapters).toHaveLength(c.chapters.length);
      expect(en.title).not.toBe(c.title);
      expect(en.cover.trim()).not.toBe("");
      for (const ch of en.chapters) {
        expect(ch.title.trim()).not.toBe("");
        expect(ch.body.trim()).not.toBe("");
        expect(ch.points).toHaveLength(3);
      }
    }
  });

  it("keeps Indonesian as is and swaps only the text", () => {
    const cv = findClass("cv-yang-dibaca-recruiter")!;
    expect(inLang(cv, "id")).toBe(cv);
    const en = inLang(cv, "en");
    expect(en.chapters[0].title).toBe("Why CVs get rejected");
    expect(en.id).toBe(cv.id);
    expect(en.minutes).toBe(cv.minutes);
  });
});

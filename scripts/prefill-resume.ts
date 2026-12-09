// One-off: prefill rafi1212122@outlook.com's résumé to 68% completeness in
// the local D1, so the 70% apply gate can be verified in the UI.
// Run: npx tsx scripts/prefill-resume.ts
import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import { createDb } from "../app/db/index.server";
import {
  getApplyCheck,
  saveJobIntention,
  saveSection,
} from "../app/resume/resume.server";

const EMAIL = "rafi1212122@outlook.com";
const DB_FILE =
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/18666712a41c446383e1b5c1e99467eec1b47d1441061dd015e532dae171cc83.sqlite";

function toSqlParams(params: unknown[]): SQLInputValue[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (value instanceof Date) return value.getTime();
    if (typeof value === "boolean") return value ? 1 : 0;
    return value as SQLInputValue;
  });
}

// Same node:sqlite D1 shim as app/test/d1.ts, but on the persisted local DB.
const sqlite = new DatabaseSync(DB_FILE);
sqlite.exec("PRAGMA foreign_keys = ON;");

const prepare = (sqlText: string) => {
  const makeBound = (params: unknown[]) => {
    const bound = toSqlParams(params);
    return {
      bind(...nextParams: unknown[]) {
        return makeBound(nextParams);
      },
      async run() {
        const info = sqlite.prepare(sqlText).run(...bound);
        return {
          success: true,
          meta: { changes: Number(info.changes), last_row_id: 0 },
          results: [],
        };
      },
      async all() {
        const results = sqlite.prepare(sqlText).all(...bound);
        return { success: true, meta: { changes: 0 }, results };
      },
      async raw() {
        const stmt = sqlite.prepare(sqlText);
        stmt.setReturnArrays(true);
        return stmt.all(...bound) as unknown as unknown[][];
      },
      async first(colName?: string) {
        const row = sqlite.prepare(sqlText).get(...bound) as
          | Record<string, unknown>
          | undefined;
        if (!row) return null;
        return colName ? row[colName] : row;
      },
    };
  };
  return makeBound([]);
};

const d1 = {
  prepare,
  async batch(statements: { all(): Promise<unknown> }[]) {
    const out = [];
    for (const stmt of statements) out.push(await stmt.all());
    return out;
  },
  async exec(query: string) {
    sqlite.exec(query);
    return { count: 1 };
  },
} as unknown as D1Database;

const db = createDb(d1);
const user = sqlite
  .prepare("SELECT id FROM users WHERE email = ?")
  .get(EMAIL) as { id: string } | undefined;
if (!user) throw new Error(`user ${EMAIL} not found`);
const userId = user.id;

const list = <T>(entry: T) => ({ entries: [entry], none: false });

// 68%: basic 15 + education 15 + intention 10 + skills 10 + work 10 + language 8.
// Missing selfEvaluation (8): one section away from the 70% gate.
const steps: [string, unknown][] = [
  [
    "basicInformation",
    {
      fullName: "Rafi",
      whatsapp: "+6281234567890",
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      linkedinUrl: "",
    },
  ],
  [
    "education",
    list({
      institution: "Universitas Indonesia",
      degree: "bachelorSDegree",
      major: "Computer Science",
      start: "2020-09",
      end: "2024-06",
      gpa: 3.6,
    }),
  ],
  ["professionalSkills", list({ name: "TypeScript", level: "advanced" })],
  [
    "workHistory",
    list({
      company: "PT Acme",
      position: "Software Engineer",
      start: "2024-07",
      end: null,
      description: "Built job-platform features.",
    }),
  ],
  ["languageProficiency", list({ language: "English", level: "fluent" })],
];

const intention = await saveJobIntention(db, userId, {
  expectedRole: "Frontend Developer",
  salaryMin: null,
  salaryMax: null,
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  jobSeekingStatus: "lookingForAJob",
});
if (!intention.ok) throw new Error("job intention failed");

let version = 0;
for (const [section, data] of steps) {
  const r = await saveSection(db, userId, section as never, data, version);
  if (!r.ok) throw new Error(`section failed: ${section} ${JSON.stringify(r)}`);
  version = r.version;
}

const check = await getApplyCheck(db, userId);
console.log(
  `Done. completeness=${check.percent}% canApply=${check.canApply} missing=${check.missing.join(",")}`,
);
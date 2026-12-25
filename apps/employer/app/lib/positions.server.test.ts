import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { upsertEmployerUserByEmail } from "@employment-star/db/repositories/employer.server";
import { sanitizeDescription } from "@employment-star/db/description";
import { EMPTY_RESUME, type ResumeContent } from "@employment-star/db/resume";
import {
  applications,
  employerPoints,
  employerQuotas,
  jobs,
  messages,
  resumeVersions,
  users,
  type EmployerUserRecord,
} from "@employment-star/db/schema";

import { createTestD1 } from "../test/d1";
import {
  getApplicant,
  getPoints,
  inviteToInterview,
  listApplicants,
  parseApplicantFilters,
  rejectApplicant,
  unlockContact,
} from "./applicants.server";
import { createEmployerJob, listRecentJobs } from "./employer.server";
import { type Interview, parseInterview } from "./interview";
import { listInterviews, parseInterviewFilters } from "./interviews.server";
import { STARTING_POINTS, UNLOCK_COST } from "./labels";
import { STARTING_QUOTA } from "./constants";
import {
  checkPosition,
  EMPTY_POSITION,
  type Position,
  readPosition,
} from "./position";
import {
  copyPosition,
  createDraft,
  getPosition,
  getPublishQuota,
  listMyPositions,
  movePosition,
  publishPosition,
  updatePosition,
} from "./positions.server";
import { requireApplicantAccess } from "./session.server";

const NOW = new Date("2026-12-25T00:00:00.000Z");
const LATER = new Date("2026-12-30T00:00:00.000Z");

let db: AppDb;
let owner: EmployerUserRecord;
let stranger: EmployerUserRecord;

beforeEach(async () => {
  db = createDb(createTestD1());
  owner = await upsertEmployerUserByEmail(db, "owner@example.com", NOW);
  stranger = await upsertEmployerUserByEmail(db, "other@example.com", NOW);
});

async function postJob(draft = false) {
  const { jobId } = await createEmployerJob(
    db,
    owner,
    {
      title: "Frontend Engineer",
      companyId: "",
      newCompanyName: "PT Demo",
      city: "Jakarta Selatan",
      province: "DKI Jakarta",
      jobType: "fullTime",
      workType: "onSite",
      responsibilities: "",
      requirements: "",
      draft,
    },
    NOW,
  );
  return jobId;
}

const readJob = async (id: string) =>
  (await db.select().from(jobs).where(eq(jobs.id, id)))[0];

describe("position states", () => {
  const publish = (id: string, now = NOW) =>
    publishPosition(db, owner.id, id, now);

  it("goes draft, live, recycle bin, draft; never from the bin to live", async () => {
    const id = await postJob(true);
    expect(await listRecentJobs(db)).toEqual([]);
    expect(await movePosition(db, owner.id, id, "closed")).toBe(false);

    expect(await publish(id)).toBe("published");
    expect(await listRecentJobs(db)).toHaveLength(1);
    expect(await movePosition(db, owner.id, id, "draft")).toBe(false);

    expect(await movePosition(db, owner.id, id, "closed")).toBe(true);
    expect(await publish(id)).toBe("notDraft");
    expect(await movePosition(db, owner.id, id, "draft")).toBe(true);
    expect(await listRecentJobs(db)).toEqual([]);
    expect(await publish(id, LATER)).toBe("published");
    expect(await readJob(id)).toMatchObject({
      status: "open",
      postedAt: "2026-12-30",
    });
  });

  it("charges the quota once per publish and stops at zero", async () => {
    const id = await postJob(true);
    expect(await getPublishQuota(db, owner.id)).toBe(STARTING_QUOTA);
    expect(await publish(id)).toBe("published");
    expect(await publish(id)).toBe("notDraft");
    expect(await getPublishQuota(db, owner.id)).toBe(STARTING_QUOTA - 1);

    await db.update(employerQuotas).set({ publishes: 0 });
    const next = await postJob(true);
    expect(await publish(next)).toBe("noQuota");
    expect((await readJob(next)).status).toBe("draft");
    // The database refuses a negative quota, for two requests at once.
    await expect(
      db.update(employerQuotas).set({ publishes: -1 }),
    ).rejects.toThrow();
  });

  it("is limited to the employer's own positions", async () => {
    const id = await postJob(true);
    expect(await publishPosition(db, stranger.id, id)).toBe("notDraft");
    expect(await getPublishQuota(db, stranger.id)).toBe(STARTING_QUOTA);
    expect(await publish(id)).toBe("published");
    expect(await movePosition(db, stranger.id, id, "closed")).toBe(false);
    expect(await getPosition(db, stranger.id, id)).toBeNull();
    expect(await copyPosition(db, stranger.id, id, String)).toBe(false);
    expect(await updatePosition(db, stranger.id, id, "open", COMPLETE)).toBe(
      false,
    );
    expect((await readJob(id)).status).toBe("open");
    expect(await listMyPositions(db, stranger.id)).toEqual([]);
    expect(await listMyPositions(db, owner.id)).toMatchObject([
      { id, status: "open", applicants: 0 },
    ]);
  });
});

const COMPLETE: Position = {
  ...EMPTY_POSITION,
  title: "Backend Developer",
  companyName: "PT Baru",
  province: "Jawa Barat",
  city: "Kota Bandung",
  workAddress: "Jl. Contoh No. 12",
  salaryMin: 9_000_000,
  salaryMax: 14_000_000,
  education: "highSchool",
  experience: "5+",
  skills: ["Node.js", "SQL"],
  description:
    "<h3>Tugas</h3><p>Merawat API &amp; data</p><ul><li>Kode</li></ul>",
};

describe("position form", () => {
  it("saves every field, and reads the same values back", async () => {
    const id = await createDraft(db, owner.id, COMPLETE, NOW);
    const saved = await getPosition(db, owner.id, id);
    expect(saved).toEqual({
      status: "draft",
      position: { ...COMPLETE, companyName: "" },
    });
    expect(await readJob(id)).toMatchObject({
      requirementsId: "Tugas\nMerawat API & data\nKode",
      educationLevels: ["highSchool", "vocationalHighSchool"],
    });
  });

  it("reuses the company of the first position", async () => {
    const first = await createDraft(db, owner.id, COMPLETE, NOW);
    const second = await createDraft(
      db,
      owner.id,
      { ...EMPTY_POSITION, title: "Hanya judul" },
      LATER,
    );
    expect((await readJob(second)).companyId).toBe(
      (await readJob(first)).companyId,
    );
  });

  it("copies into a draft without the dates", async () => {
    const id = await createDraft(
      db,
      owner.id,
      { ...COMPLETE, title: "x".repeat(100), deadline: "2027-01-10" },
      NOW,
    );
    await publishPosition(db, owner.id, id, NOW);
    expect(
      await copyPosition(db, owner.id, id, (title) => `${title} (Salinan)`),
    ).toBe(true);
    const copy = (await db.select().from(jobs)).find((job) => job.id !== id);
    expect(copy).toMatchObject({
      status: "draft",
      postedAt: null,
      deadline: null,
      salaryMin: COMPLETE.salaryMin,
    });
    expect(copy?.titleId).toMatch(/^x+ \(Salinan\)$/);
    expect(copy?.titleId).toHaveLength(100);
  });

  it("lets a draft be incomplete, but not a published position", () => {
    const draft = { ...EMPTY_POSITION, title: "Hanya judul" };
    expect(checkPosition(draft, { publish: false })).toEqual({});
    expect(Object.keys(checkPosition(draft, { publish: true })).sort()).toEqual(
      ["city", "description", "salaryMin", "skills", "workAddress"],
    );
    expect(checkPosition(COMPLETE, { publish: true })).toEqual({});
  });

  it.each([
    ["title", { title: "<b>Dev</b>" }],
    ["companyName", { companyName: "" }],
    ["city", { city: "Kota Surabaya" }],
    ["salaryMin", { salaryMin: 20_000_000 }],
    ["skills", { skills: Array.from({ length: 11 }, (_, i) => `skill ${i}`) }],
    ["description", { description: `<p>${"a".repeat(5001)}</p>` }],
    ["deadline", { deadline: "besok" }],
  ])("rejects a wrong %s even in a draft", (field, change) => {
    const errors = checkPosition(
      { ...COMPLETE, ...change },
      { publish: false, needsCompany: true },
    );
    expect(Object.keys(errors)).toEqual([field]);
  });

  it("accepts today as the deadline, not yesterday", () => {
    const check = (deadline: string) =>
      checkPosition(
        { ...COMPLETE, deadline },
        { publish: true, day: "2026-12-25" },
      );
    expect(check("2026-12-25")).toEqual({});
    expect(check("2026-12-24")).toEqual({ deadline: "errorDeadline" });
  });

  it("reads amounts, duplicate skills and unsafe HTML from the form", () => {
    const form = new FormData();
    form.set("title", "  Dev  ");
    form.set("salaryMin", "9.000.000");
    for (const skill of ["SQL", "sql", " ", "Git"]) form.append("skill", skill);
    form.set("description", '<p onclick="x()">Hai<script>x()</script></p>');
    expect(readPosition(form)).toMatchObject({
      title: "Dev",
      salaryMin: 9_000_000,
      skills: ["sql", "Git"],
      description: "<p>Hai</p>",
    });
  });
});

describe("sanitizeDescription", () => {
  const image = "/company-logos/employer/0a-1b.png";
  it("keeps the editor's formatting", () => {
    const html = `<h3>A</h3><p><strong>b</strong> <em>c</em><br></p><ol><li>d</li></ol><img src="${image}" alt="e">`;
    expect(sanitizeDescription(html)).toBe(html);
    const link = sanitizeDescription(
      '<a href="https://a.id/?b=1&amp;c=2">x</a>',
    );
    expect(link).toBe(
      '<a target="_blank" rel="noopener nofollow" href="https://a.id/?b=1&amp;c=2">x</a>',
    );
    expect(sanitizeDescription(link)).toBe(link);
  });

  it.each([
    '<a href="javascript:alert(1)">x</a>',
    '<a href="java&#115;cript:alert(1)">x</a>',
    '<img src="https://evil.example/a.png" onerror="alert(1)">',
    '<img src="data:image/png;base64,AAAA">',
    '<img alt="x" src=x onerror=alert(1)>',
    '<svg onload="alert(1)"></svg><iframe src="https://evil.example"></iframe>',
    '<p style="position:fixed" onmouseover="alert(1)">x</p>',
    `<img src="${image}" alt='" onerror="alert(1)'>`,
  ])("removes what could run or track: %s", (html) => {
    const clean = sanitizeDescription(html);
    expect(clean).not.toMatch(
      /<[^>]*(?:javascript|script:|evil|data:|style=)/i,
    );
    // No event handler outside a quoted attribute value.
    expect(clean.replace(/"[^"]*"/g, "")).not.toMatch(/\son\w+=/i);
  });
});

async function apply(jobId: string, id: string, resume: ResumeContent) {
  await db.insert(users).values({
    id,
    email: `${id}@example.com`,
    createdAt: NOW,
    updatedAt: NOW,
  });
  await db.insert(resumeVersions).values({
    id: `v-${id}`,
    userId: id,
    number: 1,
    content: JSON.stringify(resume),
    completeness: 80,
    change: "{}",
    createdAt: NOW,
  });
  await db.insert(applications).values({
    id: `app-${id}`,
    userId: id,
    jobId,
    resumeVersionId: `v-${id}`,
    createdAt: NOW,
    updatedAt: NOW,
  });
}

function resume(
  fullName: string,
  city: string,
  degree: "highSchool" | "masterSDegree",
  end: string | null,
  skills: string[],
): ResumeContent {
  return {
    ...EMPTY_RESUME,
    basicInformation: {
      fullName,
      city,
      province: "DKI Jakarta",
      whatsapp: "+6281234567890",
      linkedinUrl: `https://linkedin.com/in/${fullName.toLowerCase()}`,
    },
    education: {
      none: false,
      entries: [
        {
          institution: "UI",
          degree,
          major: "CS",
          start: "2020-01",
          end,
          gpa: null,
        },
      ],
    },
    professionalSkills: {
      none: false,
      entries: skills.map((name) => ({ name, level: "advanced" as const })),
    },
  };
}

const NO_FILTERS = {
  job: "",
  province: "",
  city: "",
  education: "",
  status: "",
  skills: [] as string[],
};
const ONLINE: Interview = {
  scheduledAt: LATER,
  zone: "WIB",
  format: "online",
  meetingLink: "https://meet.example.com/a",
  address: null,
  contactNote: null,
  message: "Bring your portfolio",
};
const REQUEST = "11111111-1111-4111-8111-111111111111";
const REQUEST_2 = "22222222-2222-4222-8222-222222222222";

describe("applicants", () => {
  let jobId: string;

  beforeEach(async () => {
    jobId = await postJob();
    await apply(
      jobId,
      "ana",
      resume("Ana", "Jakarta Selatan", "masterSDegree", "2024-01", [
        "JavaScript",
        "SQL",
      ]),
    );
    await apply(
      jobId,
      "budi",
      resume("Budi", "Jakarta Pusat", "highSchool", "2024-01", ["Java"]),
    );
    // Still studying, so the master's degree does not count yet.
    await apply(
      jobId,
      "citra",
      resume("Citra", "Jakarta Pusat", "masterSDegree", null, ["SQL"]),
    );
  });

  const names = async (filters: Partial<typeof NO_FILTERS>, employer = owner) =>
    (await listApplicants(db, employer.id, { ...NO_FILTERS, ...filters }))
      .map((a) => a.name)
      .sort();

  it("filters by position, region, education, skills and status", async () => {
    expect(await names({})).toEqual(["Ana", "Budi", "Citra"]);
    expect(await names({ job: jobId })).toHaveLength(3);
    expect(await names({ job: "another" })).toEqual([]);
    expect(await names({ province: "DKI Jakarta" })).toHaveLength(3);
    expect(await names({ province: "Jawa Barat" })).toEqual([]);
    expect(await names({ city: "Jakarta Pusat" })).toEqual(["Budi", "Citra"]);
    expect(await names({ education: "bachelorSDegree" })).toEqual(["Ana"]);
    expect(await names({ skills: ["JS", "sql"] })).toEqual(["Ana"]);
    expect(await names({ skills: ["java"] })).toEqual(["Budi"]);
    await rejectApplicant(db, owner.id, "app-budi", "");
    expect(await names({ status: "not_suitable" })).toEqual(["Budi"]);
    expect(await names({ status: "delivered" })).toEqual(["Ana", "Citra"]);
  });

  it("reads filters from the URL and drops what does not fit", () => {
    const parse = (query: string) =>
      parseApplicantFilters(new URLSearchParams(query));
    expect(
      parse(
        "province=DKI Jakarta&city=Jakarta Pusat&skill=SQL&skill=sql&skill=",
      ),
    ).toMatchObject({ city: "Jakarta Pusat", skills: ["SQL"] });
    expect(parse("province=Jawa Barat&city=Jakarta Pusat").city).toBe("");
    expect(parse("status=hired&education=toString")).toMatchObject({
      status: "",
      education: "",
    });
    expect(
      parse("skill=a1&skill=a2&skill=a3&skill=a4&skill=a5&skill=a6").skills,
    ).toHaveLength(5);
  });

  it("hides applicants from other employers", async () => {
    expect(await names({}, stranger)).toEqual([]);
    expect(await getApplicant(db, stranger.id, "app-ana")).toBeNull();
    expect(await unlockContact(db, stranger.id, "app-ana")).toBe("not_found");
    expect(await rejectApplicant(db, stranger.id, "app-ana", "")).toBe(false);
    expect(
      await inviteToInterview(db, stranger.id, "app-ana", ONLINE, REQUEST),
    ).toBe(false);
    expect(await db.select().from(messages)).toEqual([]);
    await inviteToInterview(db, owner.id, "app-ana", ONLINE, REQUEST);
    expect((await interviewsOf(stranger)).rows).toEqual([]);
  });

  it("sends only masked contact details until they are unlocked", async () => {
    const locked = JSON.stringify(await getApplicant(db, owner.id, "app-ana"));
    expect(locked).toContain("+62 812-****-7890");
    expect(locked).toContain("a***@example.com");
    expect(locked).not.toContain("81234567890");
    expect(locked).not.toContain("ana@example.com");
    expect(locked).not.toContain("linkedin.com");

    // A double click is charged once.
    await Promise.all([
      unlockContact(db, owner.id, "app-ana"),
      unlockContact(db, owner.id, "app-ana"),
    ]);
    expect(await getPoints(db, owner.id)).toBe(STARTING_POINTS - UNLOCK_COST);
    expect((await getApplicant(db, owner.id, "app-ana"))?.contact).toEqual({
      unlocked: true,
      phone: "+6281234567890",
      email: "ana@example.com",
      linkedinUrl: "https://linkedin.com/in/ana",
    });
    expect(
      (await getApplicant(db, owner.id, "app-budi"))?.contact.unlocked,
    ).toBe(false);
  });

  it("does not unlock without enough points", async () => {
    await db
      .insert(employerPoints)
      .values({ employerUserId: owner.id, balance: UNLOCK_COST - 1 });
    expect(await unlockContact(db, owner.id, "app-ana")).toBe(
      "not_enough_points",
    );
    expect(await getPoints(db, owner.id)).toBe(UNLOCK_COST - 1);
    expect(
      (await getApplicant(db, owner.id, "app-ana"))?.contact.unlocked,
    ).toBe(false);
  });

  const interviewsOf = (employer: EmployerUserRecord, query = "") =>
    listInterviews(
      db,
      employer.id,
      parseInterviewFilters(new URLSearchParams(query)),
    );

  it("invites once per form, and a new form replaces the schedule", async () => {
    const invite = (interview: Interview, request: string) =>
      inviteToInterview(db, owner.id, "app-ana", interview, request);
    expect(await invite(ONLINE, REQUEST)).toBe(true);
    expect(await invite(ONLINE, REQUEST)).toBe(true);
    expect((await getApplicant(db, owner.id, "app-ana"))?.status).toBe(
      "interview_invited",
    );
    expect((await interviewsOf(owner)).rows).toMatchObject([
      { name: "Ana", state: "scheduled", format: "online" },
    ]);
    const sent = await db.select().from(messages);
    expect(sent.map((m) => m.type).sort()).toEqual([
      "application_progress",
      "interview",
    ]);
    expect(sent.find((m) => m.type === "interview")).toMatchObject({
      userId: "ana",
      payload: {
        time: "30 Dec 2026, 07:00 WIB",
        format: "online",
        details: "Bring your portfolio",
        link: "https://meet.example.com/a",
      },
    });

    await invite(
      { ...ONLINE, format: "onSite", meetingLink: null, address: "Jl. A" },
      REQUEST_2,
    );
    expect((await interviewsOf(owner)).rows).toMatchObject([
      { state: "rescheduled", format: "onSite" },
    ]);
    expect(await db.select().from(messages)).toHaveLength(3);
  });

  it("filters interviews and counts every tab", async () => {
    await inviteToInterview(db, owner.id, "app-ana", ONLINE, REQUEST);
    await inviteToInterview(
      db,
      owner.id,
      "app-budi",
      // 23:00 UTC is already the next day in Jakarta.
      { ...ONLINE, scheduledAt: new Date("2026-12-28T23:00:00.000Z") },
      REQUEST_2,
    );
    const found = async (query: string) =>
      (await interviewsOf(owner, query)).rows.map((r) => r.name);
    expect(await found("")).toEqual(["Ana", "Budi"]);
    expect(await found("q=bud")).toEqual(["Budi"]);
    expect(await found("from=2026-12-29&to=2026-12-29")).toEqual(["Budi"]);
    expect(await found("tab=passed")).toEqual([]);

    await rejectApplicant(db, owner.id, "app-budi", "");
    expect(await found("tab=cancelled")).toEqual(["Budi"]);
    expect(await found("tab=scheduled")).toEqual(["Ana"]);
    expect((await interviewsOf(owner, "tab=passed")).tabs).toContainEqual({
      tab: "all",
      count: 2,
    });
  });

  it("rejects once, tells the seeker why, and blocks later invitations", async () => {
    expect(await rejectApplicant(db, owner.id, "app-ana", "Thank you")).toBe(
      true,
    );
    expect(await rejectApplicant(db, owner.id, "app-ana", "Again")).toBe(false);
    expect(await db.select().from(messages)).toMatchObject([
      {
        userId: "ana",
        type: "application_progress",
        payload: { status: "not_suitable", reason: "Thank you" },
      },
    ]);
    expect(
      await inviteToInterview(db, owner.id, "app-ana", ONLINE, REQUEST),
    ).toBe(false);
  });

  it("does not invite for a closed position", async () => {
    await movePosition(db, owner.id, jobId, "closed");
    expect(
      await inviteToInterview(db, owner.id, "app-ana", ONLINE, REQUEST),
    ).toBe(false);
  });

  it("is closed while applicant access is off", async () => {
    await expect(
      requireApplicantAccess(
        new Request("https://employer.example.test/en/resumes"),
        { DB: createTestD1() },
        false,
      ),
    ).rejects.toMatchObject({ init: { status: 404 } });
  });
});

describe("parseInterview", () => {
  const parse = (overrides: Record<string, string> = {}) => {
    const form = new FormData();
    for (const [key, value] of Object.entries({
      date: "2026-12-28",
      time: "10:00",
      zone: "WIB",
      format: "online",
      link: "https://meet.example.com/a",
      ...overrides,
    }))
      form.set(key, value);
    return parseInterview(form, NOW);
  };

  it("reads the time in its own zone and keeps only the chosen format's field", () => {
    expect(parse({ address: "ignored" })).toEqual({
      ok: true,
      value: {
        scheduledAt: new Date("2026-12-28T03:00:00.000Z"),
        zone: "WIB",
        format: "online",
        meetingLink: "https://meet.example.com/a",
        address: null,
        contactNote: null,
        message: null,
      },
    });
    expect(parse({ format: "onSite", address: "Jl. A" })).toMatchObject({
      value: { address: "Jl. A", meetingLink: null },
    });
  });

  it("needs at least 30 minutes of notice", () => {
    // NOW is 07:00 WIB and 09:00 WIT.
    const today = { date: "2026-12-25" };
    expect(parse({ ...today, time: "07:30" }).ok).toBe(true);
    expect(parse({ ...today, time: "07:29" }).ok).toBe(false);
    expect(parse({ ...today, time: "08:00", zone: "WIT" }).ok).toBe(false);
  });

  it.each<Record<string, string>>([
    { time: "" },
    { date: "2026-13-40" },
    { zone: "toString" },
    { format: "Phone" },
    { link: "" },
    { link: "javascript:alert(1)" },
    { link: `https://a.id/${"x".repeat(300)}` },
    { format: "onSite" },
    { format: "onSite", address: "x".repeat(251) },
    { contact: "x".repeat(101) },
    { message: "x".repeat(501) },
  ])("rejects %o", (overrides) => {
    expect(parse(overrides).ok).toBe(false);
  });
});

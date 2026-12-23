import { createDb } from "@employment-star/db";
import { companies, jobs } from "@employment-star/db/schema";
import { createTestD1 } from "./d1";

export async function createTestJobCatalog() {
  const d1 = createTestD1();
  const db = createDb(d1);
  const provenance = {
    sourceUrl: "https://source.example/catalog",
    collector: "Internal collector",
    collectedOn: "2026-01-10",
  };
  const primary = {
    ...provenance,
    id: "CMP-001",
    name: "PT Telkom Contoh",
    industry: "Telekomunikasi",
    size: "Large",
    descriptionId: "Perusahaan telekomunikasi.",
    descriptionEn: "Telecommunications company.",
    logoKey: "company-logos/cmp_example.png",
    province: "DKI Jakarta",
    city: "Jakarta Pusat",
  };
  const other = {
    ...provenance,
    id: "CMP-002",
    name: "PT Awan Kode",
    industry: "Teknologi",
    province: "DI Yogyakarta",
    city: "Yogyakarta",
  };
  await db.insert(companies).values([primary, other]);

  const base: Omit<typeof jobs.$inferInsert, "id" | "titleId"> = {
    ...provenance,
    collectedOn: "2026-01-08",
    companyId: primary.id,
    province: primary.province,
    city: "Jakarta Selatan",
    jobType: "fullTime",
    workType: "onSite",
    responsibilitiesId: "Mendukung kegiatan operasional.",
    requirementsId: "Teliti.",
  };
  await db.insert(jobs).values([
    {
      ...base,
      id: "JOB-001",
      titleId: "Analis Data Junior",
      titleEn: "Junior Data Analyst",
      responsibilitiesId: "Mengolah <strong>data</strong> operasional.",
      responsibilitiesEn: "Process operational data.",
      requirementsId: "Menguasai SQL.",
      requirementsEn: "Knowledge of SQL.",
      city: primary.city,
      collectedOn: provenance.collectedOn,
      workType: "offSite",
      educationLevels: ["generalDiploma", "bachelorSDegree"],
      languageRequirements: [
        { language: "id", level: "native" },
        { language: "en", level: "businessProficiency" },
      ],
      experienceMinYears: 1,
      experienceMaxYears: 2,
      headcount: 2,
      salaryMin: 8_000_000,
      salaryMax: 10_000_000,
    },
    {
      ...base,
      id: "JOB-002",
      titleId: "Magang Administrasi",
      postedAt: "2026-01-02",
      jobType: "internship",
      workType: "hybrid",
      salaryMin: 5_000_000,
      salaryPeriod: "month",
    },
    {
      ...base,
      id: "JOB-003",
      titleId: "Pengembang Aplikasi",
      city: other.city,
      province: other.province,
      companyId: other.id,
      collectedOn: "2026-01-09",
      jobType: "contract",
      workType: "remote",
    },
    {
      ...base,
      id: "JOB-004",
      titleId: "Staf Operasional",
      city: primary.city,
      postedAt: "2025-01-02",
      jobType: "partTime",
      salaryMax: 7_000_000,
      salaryPeriod: "month",
    },
    ...Array.from({ length: 8 }, (_, index): typeof jobs.$inferInsert => {
      const number = index + 5;
      return {
        ...base,
        id: `JOB-${String(number).padStart(3, "0")}`,
        titleId: `Staf Dukungan ${number}`,
        status: number === 5 ? "closed" : null,
        salaryMax: number === 6 ? 98_000_000 : null,
        salaryPeriod: number === 6 ? "year" : null,
      };
    }),
  ]);
  return d1;
}

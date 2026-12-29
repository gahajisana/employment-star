import {
  DEMO_EMPLOYERS as DASHBOARD_EMPLOYERS,
  DEMO_JOBS as DASHBOARD_JOBS,
  type DemoJob as DashboardJob,
} from "../data/home-demo";
import {
  DEMO_EMPLOYERS as HOME_EMPLOYERS,
  DEMO_JOBS as HOME_JOBS,
  EDUCATION_LABELS,
  type DemoJob as HomeJob,
} from "../home/demo";
import type { JobDetail, JobSummary } from "./jobs.contracts";
import type { EducationLevel } from "./types";

type SampleJob = HomeJob | DashboardJob;

function summarize(job: SampleJob): JobSummary {
  const name = "employerId" in job ? job.companyName : job.company;
  const employer =
    "employerId" in job
      ? HOME_EMPLOYERS.find((item) => item.id === job.employerId)
      : DASHBOARD_EMPLOYERS.find((item) => item.name === name);

  const education: EducationLevel | null =
    "employerId" in job
      ? job.education && EDUCATION_LABELS[job.education]
      : job.education;
  return {
    id: job.id,
    title: job.title,
    titleEn: null,
    company: {
      id: "employerId" in job ? job.employerId : name,
      name,
      industry: employer?.industry ?? null,
      size: null,
      logoUrl: null,
    },
    city: job.city,
    province: job.province,
    jobType: job.jobType,
    workType:
      "workType" in job ? job.workType : job.remote ? "remote" : "onSite",
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryPeriod: "month",
    educationLevels: education ? [education] : [],
    languageRequirements: ("languages" in job
      ? job.languages
      : [job.language]
    ).map((language) => ({ language, level: null })),
    postedAt: new Date(Date.now() - job.postedDaysAgo * 86_400_000)
      .toISOString()
      .slice(0, 10),
    status: null,
  };
}

// These exact Home fixture links still render as demos, never as API results.
export function getDemoJobDetail(id: string) {
  const homeJob = HOME_JOBS.find((job) => job.id === id);
  const sample = homeJob ?? DASHBOARD_JOBS.find((job) => job.id === id);
  if (!sample) return null;

  const catalog: readonly SampleJob[] = homeJob ? HOME_JOBS : DASHBOARD_JOBS;
  const score = (job: SampleJob) =>
    2 * Number(job.jobType === sample.jobType) +
    Number(job.province === sample.province);
  const similarJobs = catalog
    .filter((job) => job.id !== id)
    .sort((a, b) => score(b) - score(a) || a.postedDaysAgo - b.postedDaysAgo)
    .slice(0, 3)
    .map(summarize);
  const employer =
    homeJob && HOME_EMPLOYERS.find((item) => item.id === homeJob.employerId);
  const detail: JobDetail = {
    job: summarize(sample),
    similarJobs,
    responsibilities: homeJob?.responsibilities ?? "",
    responsibilitiesEn: null,
    requirements: homeJob?.requirements ?? "",
    requirementsEn: null,
    description: null,
    experience: null,
    workAddress: null,
    headcount: null,
    companyDescription: employer?.description ?? null,
    companyDescriptionEn: null,
  };
  return {
    detail,
    demo: {
      companyVerified: employer?.verified ?? false,
      skills: homeJob?.skills ?? [],
    },
  };
}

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

type SampleJob = HomeJob | DashboardJob;

function summarize(job: SampleJob) {
  const name = "employerId" in job ? job.companyName : job.company;
  const employer =
    "employerId" in job
      ? HOME_EMPLOYERS.find((item) => item.id === job.employerId)
      : DASHBOARD_EMPLOYERS.find((item) => item.name === name);

  return {
    id: job.id,
    title: job.title,
    company: {
      name,
      initials:
        employer && "initials" in employer
          ? employer.initials
          : name.replace(/^PT\.?\s+/, "").charAt(0),
      industry: employer?.industry,
      description:
        employer && "description" in employer
          ? employer.description
          : undefined,
      verified: employer && "verified" in employer ? employer.verified : false,
    },
    city: job.city,
    province: job.province,
    jobType: job.jobType,
    workType:
      "workType" in job ? job.workType : job.remote ? "remote" : "onSite",
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    postedDaysAgo: job.postedDaysAgo,
  };
}

export type JobSummary = ReturnType<typeof summarize>;

// Keep both home fixture sets working until they can share a real jobs source.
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

  return {
    job: summarize(sample),
    similarJobs,
    education:
      "employerId" in sample
        ? sample.education && EDUCATION_LABELS[sample.education]
        : sample.education,
    languages: "languages" in sample ? sample.languages : [sample.language],
    description: homeJob
      ? {
          responsibilities: homeJob.responsibilities,
          requirements: homeJob.requirements,
          skills: homeJob.skills,
        }
      : null,
  };
}

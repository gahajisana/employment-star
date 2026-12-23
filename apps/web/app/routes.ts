import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/lang-redirect.tsx"),
  route("login", "routes/login-redirect.tsx"),
  route("api/auth/send-code", "routes/api/auth/send-code.ts"),
  route("api/auth/verify", "routes/api/auth/verify.ts"),
  route("api/auth/logout", "routes/api/auth/logout.ts"),
  route("api/auth/session", "routes/api/auth/session.ts"),
  route("api/jobs", "routes/api/jobs/index.ts"),
  route("api/jobs/:jobId", "routes/api/jobs/detail.ts"),
  route("api/resume", "routes/api/resume/index.ts"),
  route("api/resume/job-intention", "routes/api/resume/job-intention.ts"),
  route("api/resume/apply-check", "routes/api/resume/apply-check.ts"),
  route(
    "api/resume/sections/:section",
    "routes/api/resume/sections.$section.ts",
  ),
  route("api/resume/versions", "routes/api/resume/versions.ts"),
  route("api/resume/versions/:number", "routes/api/resume/versions.$number.ts"),
  route(
    "api/resume/versions/:number/restore",
    "routes/api/resume/versions.$number.restore.ts",
  ),
  route("api/recommendations", "routes/api/recommendations.ts"),
  route("api/classes", "routes/api/classes/index.ts"),
  route("api/classes/:classId", "routes/api/classes/detail.ts"),
  route(
    "api/classes/:classId/chapters/:chapter/progress",
    "routes/api/classes/progress.ts",
  ),
  route("api/docs", "routes/api/docs.ts"),
  route("company-logos/*", "routes/company-logo.ts"),
  route(":lang", "routes/lang-layout.tsx", [
    index("routes/home.tsx"),
    route("login", "routes/login.tsx"),
    route("profile", "routes/profile.tsx"),
    route("saved-jobs", "routes/saved-jobs-redirect.tsx"),
    // The workspace (section rail + preview) wraps each section editor.
    route("cv-editor", "routes/cv-editor.tsx", [
      route(":section", "routes/cv-editor.$section.tsx"),
    ]),
    route("cv-editor/preview", "routes/cv-editor.preview.tsx"),
    route("cv-editor/history", "routes/cv-editor.history.tsx"),
    route("cv-editor/history/:number", "routes/cv-editor.history.$number.tsx"),
    route("jobs", "routes/jobs.tsx"),
    route("jobs/:jobId", "routes/job-detail.tsx"),
    route("jobs/:jobId/apply", "routes/job-apply.tsx"),
    route("companies", "routes/companies.tsx"),
    route("companies/:companyId", "routes/company-detail.tsx"),
    route("classes", "routes/classes.tsx"),
    route("classes/:classId", "routes/class-redirect.tsx"),
    route("classes/:classId/:chapter", "routes/class-chapter.tsx"),
    route("applications", "routes/applications-redirect.tsx"),
    route("messages", "routes/messages.tsx"),
    route("messages/:messageId", "routes/message-redirect.tsx"),
    // shortcut: one "coming soon" page per menu item until each feature is built.
    ...["employer"].map((path) =>
      route(path, "routes/coming-soon.tsx", { id: `coming-soon-${path}` }),
    ),
    route("*", "routes/not-found.tsx"),
  ]),
] satisfies RouteConfig;

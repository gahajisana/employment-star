import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/lang-redirect.tsx"),
  route("login", "routes/login-redirect.tsx"),
  route("api/auth/send-code", "routes/api/auth/send-code.ts"),
  route("api/auth/verify", "routes/api/auth/verify.ts"),
  route("api/auth/logout", "routes/api/auth/logout.ts"),
  route("api/auth/session", "routes/api/auth/session.ts"),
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
  route("api/docs", "routes/api/docs.ts"),
  route(":lang", "routes/lang-layout.tsx", [
    index("routes/home.tsx"),
    route("login", "routes/login.tsx"),
    route("profile", "routes/profile.tsx"),
    route("cv-editor", "routes/cv-editor.tsx"),
    route("cv-editor/preview", "routes/cv-editor.preview.tsx"),
    route("cv-editor/history", "routes/cv-editor.history.tsx"),
    route("cv-editor/history/:number", "routes/cv-editor.history.$number.tsx"),
    route("cv-editor/:section", "routes/cv-editor.$section.tsx"),
    // shortcut: one "coming soon" page per menu item until each feature is built.
    route("jobs/:jobId", "routes/coming-soon.tsx", {
      id: "coming-soon-job-detail",
    }),
    ...[
      "jobs",
      "companies",
      "classes",
      "messages",
      "growth-record",
      "recommendations",
      "applications",
      "saved-jobs",
      "employer",
    ].map((path) =>
      route(path, "routes/coming-soon.tsx", { id: `coming-soon-${path}` }),
    ),
  ]),
] satisfies RouteConfig;

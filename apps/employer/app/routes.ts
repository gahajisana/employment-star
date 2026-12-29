import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("positions", "routes/positions.tsx"),
  route(":lang/resumes", "routes/resumes.tsx"),
  route(":lang/resumes/:applicationId", "routes/resume.tsx"),
  route(":lang/interviews", "routes/interviews.tsx"),
  route(":lang/interviews/invite/:applicationId", "routes/invite.tsx"),
  route("api/health", "routes/api/health.ts"),
  route("company-logos/*", "routes/company-logo.ts"),
] satisfies RouteConfig;

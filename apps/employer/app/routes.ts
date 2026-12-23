import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("api/health", "routes/api/health.ts"),
  route("company-logos/*", "routes/company-logo.ts"),
] satisfies RouteConfig;

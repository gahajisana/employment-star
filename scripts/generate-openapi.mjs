import assert from "node:assert/strict";
import { copyFile, mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import SwaggerParser from "@apidevtools/swagger-parser";
import swaggerUiPath from "swagger-ui-dist/absolute-path.js";

import {
  authContracts,
  SESSION_COOKIE_NAME,
} from "../app/lib/auth/auth.contracts.ts";
import { resumeContracts } from "../app/resume/resume.contracts.ts";
import { SECTION_IDS } from "../app/resume/types.ts";
import routeConfig from "../app/routes.ts";

const schemas = {};
const json = "application/json";
const inputMediaTypes = [
  json,
  "application/x-www-form-urlencoded",
  "multipart/form-data",
];

function schemaRef(name, schema) {
  schemas[name] = schema.toJsonSchema();
  return { $ref: `#/components/schemas/${name}` };
}

function requestBody(name, contract, mediaTypes = inputMediaTypes) {
  const schema = schemaRef(name, contract);
  return {
    required: true,
    content: Object.fromEntries(
      mediaTypes.map((media) => [media, { schema }]),
    ),
  };
}

function jsonResponse(description, name, contract, headers) {
  return {
    description,
    ...(headers && { headers }),
    content: { [json]: { schema: schemaRef(name, contract) } },
  };
}

function redirectResponse(description, cookieHeaders) {
  return {
    description,
    headers: {
      ...cookieHeaders,
      Location: {
        description: "Application path to navigate to after success.",
        schema: { type: "string" },
      },
    },
  };
}

function sessionCookieHeader(description) {
  return { "Set-Cookie": { description, schema: { type: "string" } } };
}

const sessionCreated = sessionCookieHeader("Sets the browser session cookie.");
const sessionCleared = sessionCookieHeader(
  "Clears the browser session cookie.",
);
const optionalSession = [{ sessionCookie: [] }, {}];
const { sendCode, verify, logout, session } = authContracts;

// Résumé endpoints take JSON only and always need the session cookie.
const requiredSession = [{ sessionCookie: [] }];
const resumeDescriptions = {
  200: "Success.",
  400: "Validation failed; `errors` holds field error keys.",
  401: "No signed-in session.",
  404: "Not found.",
  409: "`baseVersion` is stale; reload and retry.",
};

function resumeOperation(operationId, summary, name, contract, extra = {}) {
  const { request, responses } = contract;
  return {
    tags: ["Résumé"],
    operationId,
    summary,
    security: requiredSession,
    ...extra,
    ...(request && {
      requestBody: requestBody(`${name}Request`, request, [json]),
    }),
    responses: Object.fromEntries(
      Object.entries(responses).map(([status, schema]) => [
        status,
        jsonResponse(
          resumeDescriptions[status],
          `${name}${status === "200" ? "Result" : `Error${status}`}`,
          schema,
        ),
      ]),
    ),
  };
}

const sectionParam = {
  name: "section",
  in: "path",
  required: true,
  description: "Résumé section id.",
  schema: { type: "string", enum: [...SECTION_IDS] },
};
const numberParam = {
  name: "number",
  in: "path",
  required: true,
  description: "Version number, starting at 1.",
  schema: { type: "integer", minimum: 1 },
};

const spec = {
  openapi: "3.1.0",
  info: {
    title: "Employment Star API",
    version: "1.0.0",
    description:
      "For JSON responses from the auth actions, send `Accept: application/json`.",
  },
  servers: [{ url: "/" }],
  tags: [
    { name: "Auth", description: "Email sign-in and browser sessions." },
    { name: "Résumé", description: "Online CV, versions and the apply check." },
  ],
  paths: {
    "/api/auth/send-code": {
      post: {
        tags: ["Auth"],
        operationId: "sendAuthCode",
        summary: "Send an email sign-in code",
        requestBody: requestBody("SendCodeRequest", sendCode.request),
        responses: {
          200: jsonResponse(
            "Code sent.",
            "SendCodeResult",
            sendCode.responses[200],
          ),
          400: jsonResponse(
            "Invalid email address.",
            "SendCodeBadRequest",
            sendCode.responses[400],
          ),
          429: jsonResponse(
            "Resend cooldown or rate limit reached.",
            "SendCodeRateLimited",
            sendCode.responses[429],
          ),
          502: jsonResponse(
            "Email delivery failed.",
            "SendCodeDeliveryFailed",
            sendCode.responses[502],
          ),
        },
      },
    },
    "/api/auth/verify": {
      post: {
        tags: ["Auth"],
        operationId: "verifyAuthCode",
        summary: "Verify an email code and start a session",
        description:
          "On success, requests that do not ask for JSON receive a redirect.",
        requestBody: requestBody("VerifyCodeRequest", verify.request),
        responses: {
          200: jsonResponse(
            "Session created.",
            "VerifyCodeResult",
            verify.responses[200],
            sessionCreated,
          ),
          302: redirectResponse(
            "Session created; redirect to the destination.",
            sessionCreated,
          ),
          400: jsonResponse(
            "Invalid email, invalid code, or expired code.",
            "VerifyCodeBadRequest",
            verify.responses[400],
          ),
          429: jsonResponse(
            "Too many verification attempts.",
            "VerifyCodeRateLimited",
            verify.responses[429],
          ),
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"],
        operationId: "logout",
        summary: "End the current browser session",
        description:
          "Send `{}` for a JSON logout. If the request does not ask for JSON, redirect to `redirectTo` or fall back to `/login`.",
        security: optionalSession,
        requestBody: requestBody("LogoutRequest", logout.request),
        responses: {
          200: jsonResponse(
            "Session cookie cleared.",
            "LogoutResult",
            logout.responses[200],
            sessionCleared,
          ),
          302: redirectResponse(
            "Session cookie cleared; redirect to the destination.",
            sessionCleared,
          ),
        },
      },
    },
    "/api/auth/session": {
      get: {
        tags: ["Auth"],
        operationId: "getAuthSession",
        summary: "Get the current browser session",
        security: optionalSession,
        responses: {
          200: jsonResponse(
            "Authenticated user or guest.",
            "SessionResult",
            session.responses[200],
            {
              "Cache-Control": {
                schema: { type: "string", const: "no-store" },
              },
            },
          ),
        },
      },
    },
    "/api/resume": {
      get: resumeOperation(
        "getResume",
        "Get the current résumé",
        "GetResume",
        resumeContracts.getResume,
      ),
    },
    "/api/resume/sections/{section}": {
      put: resumeOperation(
        "saveResumeSection",
        "Save one résumé section",
        "SaveResumeSection",
        resumeContracts.saveSection,
        { parameters: [sectionParam] },
      ),
    },
    "/api/resume/job-intention": {
      put: resumeOperation(
        "saveJobIntention",
        "Save the job intention",
        "SaveJobIntention",
        resumeContracts.saveJobIntention,
      ),
    },
    "/api/resume/versions": {
      get: resumeOperation(
        "listResumeVersions",
        "List résumé versions",
        "ListResumeVersions",
        resumeContracts.listVersions,
      ),
    },
    "/api/resume/versions/{number}": {
      get: resumeOperation(
        "getResumeVersion",
        "Get one résumé version",
        "GetResumeVersion",
        resumeContracts.getVersion,
        { parameters: [numberParam] },
      ),
    },
    "/api/resume/versions/{number}/restore": {
      post: resumeOperation(
        "restoreResumeVersion",
        "Restore an earlier version as a new version",
        "RestoreResumeVersion",
        resumeContracts.restoreVersion,
        { parameters: [numberParam] },
      ),
    },
    "/api/resume/apply-check": {
      get: resumeOperation(
        "getApplyCheck",
        "Check whether the résumé is complete enough to apply",
        "GetApplyCheck",
        resumeContracts.applyCheck,
      ),
    },
  },
  components: {
    schemas,
    securitySchemes: {
      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: SESSION_COOKIE_NAME,
        description:
          "Browser session cookie set by code verification. Swagger UI uses the browser's existing same-origin session rather than setting the Cookie header directly.",
      },
    },
  },
};

// Check coverage against the route config without loading any route handlers.
function apiPaths(routes, parent = "") {
  return routes.flatMap(({ path, children }) => {
    const fullPath = path?.startsWith("/")
      ? path
      : path
        ? `${parent.replace(/\/$/, "")}/${path}`
        : parent;
    return [
      ...(path && /^\/api\/(auth|resume)(\/|$)/.test(fullPath)
        ? [fullPath.replace(/:(\w+)/g, "{$1}")]
        : []),
      ...apiPaths(children ?? [], fullPath),
    ];
  });
}

assert.deepEqual(
  Object.keys(spec.paths).sort(),
  apiPaths(routeConfig).sort(),
  "OpenAPI paths must match the /api/auth/ and /api/resume/ routes in app/routes.ts",
);

// Validation dereferences its input in place. Keep the published spec's refs.
await SwaggerParser.validate(structuredClone(spec), {
  resolve: { external: false },
});

const output = fileURLToPath(new URL("../public/api/docs/", import.meta.url));
const assets = join(output, "assets");
const vendor = swaggerUiPath();
await mkdir(assets, { recursive: true });
await Promise.all(
  [
    "swagger-ui.css",
    "swagger-ui-bundle.js",
    "swagger-ui-bundle.js.LICENSE.txt",
    "LICENSE",
    "NOTICE",
  ].map((name) => copyFile(join(vendor, name), join(assets, name))),
);

const specPath = join(output, "openapi.json");
const tempPath = `${specPath}.${process.pid}.tmp`;
await writeFile(tempPath, JSON.stringify(spec, null, 2) + "\n");
await rename(tempPath, specPath);
console.log("Generated and validated public/api/docs/openapi.json");

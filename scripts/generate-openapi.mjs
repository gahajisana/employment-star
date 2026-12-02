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

function requestBody(name, contract) {
  const schema = schemaRef(name, contract);
  return {
    required: true,
    content: Object.fromEntries(
      inputMediaTypes.map((media) => [media, { schema }]),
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

const spec = {
  openapi: "3.1.0",
  info: {
    title: "Employment Star API",
    version: "1.0.0",
    description:
      "For JSON responses from the auth actions, send `Accept: application/json`.",
  },
  servers: [{ url: "/" }],
  tags: [{ name: "Auth", description: "Email sign-in and browser sessions." }],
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
function authPaths(routes, parent = "") {
  return routes.flatMap(({ path, children }) => {
    const fullPath = path?.startsWith("/")
      ? path
      : path
        ? `${parent.replace(/\/$/, "")}/${path}`
        : parent;
    return [
      ...(path && fullPath.startsWith("/api/auth/") ? [fullPath] : []),
      ...authPaths(children ?? [], fullPath),
    ];
  });
}

assert.deepEqual(
  Object.keys(spec.paths).sort(),
  authPaths(routeConfig).sort(),
  "OpenAPI paths must match the /api/auth/ routes in app/routes.ts",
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

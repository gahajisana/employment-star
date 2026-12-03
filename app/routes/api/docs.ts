import { env } from "cloudflare:workers";

export function loader() {
  const submitMethods =
    import.meta.env.DEV && String(env.EMAIL_PROVIDER) === "console"
      ? ["get", "post", "put"]
      : [];

  return new Response(
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Employment Star API docs</title>
    <link rel="stylesheet" href="/api/docs/assets/swagger-ui.css">
  </head>
  <body>
    <div id="swagger-ui"></div>
    <noscript><a href="/api/docs/openapi.json">Download the OpenAPI spec</a></noscript>
    <script src="/api/docs/assets/swagger-ui-bundle.js"></script>
    <script>
      SwaggerUIBundle({
        dom_id: "#swagger-ui",
        url: "/api/docs/openapi.json",
        validatorUrl: null,
        queryConfigEnabled: false,
        supportedSubmitMethods: ${JSON.stringify(submitMethods)},
      });
    </script>
  </body>
</html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

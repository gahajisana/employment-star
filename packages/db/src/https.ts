const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Redirects plain HTTP to HTTPS; null when the request can continue. */
export function httpsRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.protocol !== "http:" || LOCAL_HOSTS.has(url.hostname)) return null;
  url.protocol = "https:";
  // 308 keeps the method and body, so a form post is not turned into a GET.
  return new Response(null, {
    status: 308,
    headers: { Location: url.href },
  });
}

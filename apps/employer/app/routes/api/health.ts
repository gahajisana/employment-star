import { env } from "cloudflare:workers";

import { createDb } from "@employment-star/db";

import { getEmployerStats } from "../../lib/employer.server";

export async function loader() {
  const stats = await getEmployerStats(createDb(env.DB));
  return Response.json(
    {
      ok: true,
      worker: "employment-star-employer",
      database: stats,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

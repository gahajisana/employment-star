import { httpsRedirect } from "@employment-star/db/https";
import { createRequestHandler } from "react-router";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  async fetch(request) {
    return httpsRedirect(request) ?? requestHandler(request);
  },
} satisfies ExportedHandler<Env>;

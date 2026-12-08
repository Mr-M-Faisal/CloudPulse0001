import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";
import { publicStatusSlug } from "./status-page-schema.js";
import { readPublicStatus } from "./status-pages.server.js";
export const publicStatusPage = createServerFn({ method: "GET" })
  .validator(publicStatusSlug)
  .handler(({ data }) => {
    setResponseHeaders(new Headers({ "Cache-Control": "no-store" }));
    return readPublicStatus(data);
  });

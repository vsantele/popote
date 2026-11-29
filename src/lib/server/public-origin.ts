import { paraglideMiddleware } from "#lib/paraglide/server.js";
import type { Locale } from "#lib/paraglide/runtime.js";
import { PUBLIC_ORIGIN } from "#lib/public-origin.js";

const publicOrigin = new URL(PUBLIC_ORIGIN);

type Resolve = (args: {
  request: Request;
  locale: Locale;
}) => Response | Promise<Response>;

export function getPublicRequestUrl(request: Request) {
  const url = new URL(request.url);
  url.protocol = publicOrigin.protocol;
  url.host = publicOrigin.host;
  url.username = "";
  url.password = "";
  return url;
}

export function paraglideMiddlewareWithPublicOrigin(
  request: Request,
  resolve: Resolve,
) {
  return paraglideMiddleware(request, resolve, {
    effectiveRequestUrl: getPublicRequestUrl,
  });
}

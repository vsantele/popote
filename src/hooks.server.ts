import { sequence, type Handle } from "@sveltejs/kit/hooks";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { SpanStatusCode, trace } from "@opentelemetry/api";
import { building, dev } from "$app/env";
import * as env from "$app/env/private";
import { waitUntil } from "cloudflare:workers";
import { createAuth } from "#lib/server/auth.js";
import {
  ensureCloudflareTelemetry,
  flushCloudflareTelemetry,
} from "#lib/server/telemetry.js";
import { paraglideMiddleware } from "#lib/paraglide/server.js";
import type { Locale } from "#lib/paraglide/runtime.js";
import {
  getTextDirection,
  overwriteServerAsyncLocalStorage,
} from "#lib/paraglide/runtime.js";
import { paraglideMiddlewareWithPublicOrigin } from "#lib/server/public-origin.js";
import { AsyncLocalStorage } from "node:async_hooks";

// Paraglide's generated middleware does `await import("async_hooks")` (a bare
// specifier). On the Cloudflare/Void Workers runtime that does not resolve to
// the real module, so `AsyncLocalStorage` is undefined -> "is not a
// constructor". Pre-seed paraglide's storage here using the `node:`-prefixed
// import (which IS provided by the runtime under nodejs_compat/nodejs_als) so
// the middleware's guard is already satisfied and it never runs that import.
overwriteServerAsyncLocalStorage(
  new AsyncLocalStorage() as Parameters<
    typeof overwriteServerAsyncLocalStorage
  >[0],
);

const paraglideHandle: Handle = ({ event, resolve }) => {
  const resolveLocalizedRequest = ({
    request: localizedRequest,
    locale,
  }: {
    request: Request;
    locale: Locale;
  }) =>
    resolve(
      { ...event, request: localizedRequest },
      {
        transformPageChunk: ({ html }) => {
          return html
            .replace("%lang%", locale)
            .replace("%dir%", getTextDirection(locale));
        },
      },
    );

  return dev
    ? paraglideMiddleware(event.request, resolveLocalizedRequest)
    : paraglideMiddlewareWithPublicOrigin(
        event.request,
        resolveLocalizedRequest,
      );
};

const authHandle: Handle = async ({ event, resolve }) => {
  const auth = createAuth();
  event.locals.auth = auth;

  let session = await auth.api.getSession({ headers: event.request.headers });

  if (!session && !event.url.pathname.startsWith("/api/auth")) {
    try {
      await auth.api.signInAnonymous({ headers: event.request.headers });
      const cookieHeader = event.cookies
        .getAll()
        .map((c) => `${c.name}=${c.value}`)
        .join("; ");
      const headers = new Headers(event.request.headers);
      headers.set("cookie", cookieHeader);
      session = await auth.api.getSession({ headers });
    } catch (err) {
      console.error("Failed to sign in anonymously:", err);
    }
  }

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

const appHandle = sequence(paraglideHandle, authHandle);

function getRequestAttributes(event: Parameters<Handle>[0]["event"]) {
  return {
    "http.request.method": event.request.method,
    "url.full": event.url.toString(),
    "url.path": event.url.pathname,
    ...(event.url.search ? { "url.query": event.url.search.slice(1) } : {}),
  };
}

export const handle: Handle = async ({ event, resolve }) => {
  // SvelteKit 3 exposes Cloudflare bindings through `cloudflare:workers` and
  // `$app/env/*`, not `event.platform` (adapter-cloudflare no longer populates
  // it). Telemetry therefore reads its config from the same source as
  // `src/instrumentation.server.js`, and `waitUntil` keeps the OTLP export
  // alive after the response is returned.
  const provider = await ensureCloudflareTelemetry(env);
  const tracer = trace.getTracer("popote.server");

  return tracer.startActiveSpan(
    "sveltekit.request",
    {
      attributes: getRequestAttributes(event),
    },
    async (span) => {
      try {
        const response = await appHandle({ event, resolve });
        span.setAttribute("http.response.status_code", response.status);
        return response;
      } catch (error) {
        span.recordException(
          error instanceof Error ? error : new Error(String(error)),
        );
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        span.end();
        if (provider) {
          flushCloudflareTelemetry(waitUntil);
        }
      }
    },
  );
};

import { describe, expect, it } from "vite-plus/test";
import { getUrlOrigin } from "#lib/paraglide/runtime.js";
import {
  getPublicRequestUrl,
  paraglideMiddlewareWithPublicOrigin,
} from "#lib/server/public-origin.js";

describe("public origin behind a reverse proxy", () => {
  const createRequest = () =>
    new Request("https://popote.account.workers.dev/en/account?next=%2Fevent", {
      headers: {
        "x-forwarded-host": "attacker.example",
        "x-forwarded-proto": "http",
      },
    });

  it("reconstructs the public URL without losing the path or query", () => {
    expect(getPublicRequestUrl(createRequest()).href).toBe(
      "https://popote.vsantele.dev/en/account?next=%2Fevent",
    );
  });

  it("uses the public host for localized redirects, not forwarded headers", async () => {
    const request = createRequest();
    const response = await paraglideMiddlewareWithPublicOrigin(
      request,
      ({ locale }) => {
        expect(locale).toBe("en");
        const requestUrl = new URL(request.url);
        const redirectUrl = new URL(
          `${requestUrl.pathname}${requestUrl.search}`,
          getUrlOrigin(),
        );
        return Response.redirect(redirectUrl, 307);
      },
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://popote.vsantele.dev/en/account?next=%2Fevent",
    );
  });
});

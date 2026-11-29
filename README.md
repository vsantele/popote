# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
pnpm dlx sv@0.12.8 create --template minimal --types ts --add tailwindcss="plugins:typography" --install pnpm app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Production behind Nginx

The production hostname is `https://popote.vsantele.dev`. Keep DNS pointed at
the Nginx server and proxy requests to the full `workers.dev` URL. Nginx must
use the Worker hostname for the upstream `Host` header and TLS SNI, and serve a
valid certificate for `popote.vsantele.dev` to browsers.

`src/lib/public-origin.ts` is the canonical public origin used by production
SvelteKit, Better Auth, and localized server redirects. If the public hostname
changes, update that constant and redeploy. Production URLs are not derived
from `X-Forwarded-Host` or `X-Forwarded-Proto`; those headers must not be used
as a security boundary. Development continues to use the request origin, and
the `ORIGIN`/`BETTER_AUTH_URL` overrides are only honored in development.

After deploying, check that Nginx can reach the Worker over HTTPS and test
French/English localized navigation, sign-in/sign-out, form submissions, and
redirects through `https://popote.vsantele.dev`. The Worker `workers.dev` URL
remains reachable directly, so do not treat Nginx-only access controls as
protection for the app.

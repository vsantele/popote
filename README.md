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

## Automatic deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which installs the locked
dependencies and deploys the Worker with Void. In the repository's GitHub
Actions settings, add a secret named `CLOUDFLARE_API_TOKEN`. The token needs
Workers Scripts: Edit, read access to bound resources, and edit access to
products Void provisions.

Add these optional repository variables if they apply to your Cloudflare
account:

- `CLOUDFLARE_ACCOUNT_ID` when the token can access multiple accounts.
- `CLOUDFLARE_WORKERS_SUBDOMAIN` when the Worker has no preview URL; use the
  account's subdomain, with or without `.workers.dev`.

Set production app secrets on the Worker with Void before deploying. For
authentication, configure the required `BETTER_AUTH_SECRET`:

```sh
pnpm exec void secret put BETTER_AUTH_SECRET
```

GitHub Actions does not upload local `.env` values, and existing Worker secrets
are retained by subsequent deploys. `VAPID_PRIVATE_KEY` is optional and enables
web push when set; configure any other secrets your enabled features need the
same way.

Void applies pending committed SQL migrations in `db/migrations/` as part of a
deploy. Generate schema migrations before pushing:

```sh
pnpm exec void db generate
```

Review and commit the migration files. A code rollback does not undo a D1
migration; review the migration and recovery plan before deploying database
changes.

## Updating GitHub Actions

pnpm checks workflow action versions by default. Check for updates with
`pnpm outdated --include-github-actions`, then update selected actions to their
latest releases without changing application dependencies. This may include
major upgrades, so review the release notes before merging:

```sh
pnpm update --latest --include-github-actions \
  "actions/checkout" \
  "pnpm/setup" \
  "pullfrog/pullfrog"
```

pnpm pins updated actions to commit hashes and records their release tags in
comments in the workflow files.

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

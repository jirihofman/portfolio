# Working on the GitHub portfolio

Read the [quick start](../README.md#quick-start) for the first-time setup. Keep the public portfolio usable with a GitHub username and no application tokens.

## Local workflow

- Use Node.js 24 and `npm ci`. Start Next.js with `npm run dev`. Stop it before running a production build.
- Run `npm test` and `npm run build-only` to match [dependency checks](workflows/dependency-checks.yml). `npm run build` runs the same Next.js build. Use `npm start` to verify production behavior.
- Builds fetch public data from GitHub. Check the actual status before diagnosing an unknown login, rejected credential, outage or rate limit. Keep a valid empty project list distinct from a failed request.
- Keep test fixtures independent of the owner’s `data.json`. Use stubbed GitHub responses for repeatable tests.

## Configuration and data

- [next.config.mjs](../next.config.mjs) validates the login from [data.json](../data.json) or the explicit `PORTFOLIO_USERNAME` override. Changing the login or `TEMPLATE_SETUP_URL` requires a dev server restart or a new production build. Builds must leave configuration and the favicon intact.
- [app/data.js](../app/data.js) loads GitHub and Vercel data. Keep events and profile previews public-only. Only the verified owner's homepage may include private AI contribution totals with `INCLUDE_PRIVATE_CONTRIBUTIONS=true`. Keep the two scopes separate in the cache. Apply `projects.blacklist` only to the owner, including discovery and secondary data.
- `GH_TOKEN` enables optional GitHub features and never selects the owner. `VC_TOKEN` adds deployment details. Traffic and Dependabot aggregates can be public. Keep credentials server-side in ignored local files or host settings. See [.env.example](../.env.example).
- Only demo deployments set the public `TEMPLATE_SETUP_URL`. Check keyboard navigation from `/search` through a preview, its setup link and the exit. Personal deployments should have no setup promotion.

## Application structure

The Next.js App Router shares profile, contact and project components in `app/user/_components`. The lookup endpoint in `app/api/users/[username]/route.js` returns the GitHub ID. Test a new search before visiting any other dynamic route so a warm cache cannot hide a cold-start failure. Preserve the distinction between missing profiles and temporary failures. Custom routes under `/user/[username]` must keep their own titles and links and omit the owner's fallback email, Person JSON-LD and AI usage links.

When changing ownership or filtering, verify `/`, `/projects`, `/contact`, `/llms.txt` and `/api/projects/secondary` against the same login. Use `SITE_URL` for self-hosted discovery links.

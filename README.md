# GitHub portfolio

Publish your public GitHub profile, projects and contact links with Next.js. All you need to get started is a GitHub username. [See the live demo](https://portfolio-jirihofman.vercel.app/).

## Quick start

1. **Try the preview** (optional). Enter your username on [the demo search page](https://portfolio-jirihofman.vercel.app/search), replacing any example. Press Enter and open your preview. This creates no site or repository.
2. **Make your copy.** Open [the template on GitHub](https://github.com/Jirihofman/portfolio), choose **Use this template → Create a new repository** and [create your repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template).
3. **Choose your profile.** Edit [`data.json`](data.json) in **your repository**. Replace `octocat` in `githubUsername` with your GitHub login without `@`. Change `description` to your Projects introduction. Save and commit. You can edit on GitHub or [work locally](#run-locally).
4. **Publish.** [Import your repository on Vercel](https://vercel.com/docs/git), keep the Next.js defaults and deploy. Skip environment variables. Public profiles work without GitHub or Vercel API tokens.
5. **Verify the live site.** Check the username on the home page, the repositories or empty state on `/projects`, the GitHub link on `/contact` and your domain in `/llms.txt`. [Troubleshoot setup](#troubleshooting) if anything looks wrong.

## Run locally

Clone **your copy**, open its directory and edit `data.json` before starting. Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Next.js. Restart the dev server after changing the username or environment. Stop it before checking the production build.

```sh
npm test
npm run build
npm start
```

Commit and push your edits to your repository before deploying. For self-hosting, set `SITE_URL` to your public origin for both the build and the server. Both `npm run build` and the CI alias `npm run build-only` leave your profile and icon untouched.

Production builds embed the username and setup link. After changing `githubUsername`, `PORTFOLIO_USERNAME` or `TEMPLATE_SETUP_URL`, redeploy on Vercel. On your own server, run `npm run build` again before `npm start`.

## Personalize your portfolio

A minimal [`data.json`](data.json) can contain just these two fields. Replace the example login with yours.

```json
{
  "githubUsername": "octocat",
  "description": "Tools and experiments I share on GitHub."
}
```

| What you want to change | Where it comes from |
| --- | --- |
| Home heading, projects and GitHub contact | `githubUsername`. A host can explicitly override it with `PORTFOLIO_USERNAME`. |
| Name, avatar and bio | Home prefers the GitHub profile. `displayName` and `avatarUrl` are fallbacks. Use a GitHub-hosted avatar or put an image in `public/` and set `avatarUrl` to a path like `/avatar.png`. Edit your bio on GitHub. |
| Email | Contact uses your public GitHub email first, then `email` from the file. Leave it empty unless you want to publish a fallback address. |
| Project list | `description` sets the introduction. Only your public repositories appear. Forks and archived repositories are hidden unless you pin them. A GitHub token enables pins and puts them first. |
| Hidden projects | Add `"projects": { "blacklist": ["repo-name"] }` to hide specific repository names on your site and in `/llms.txt`. This does not affect other profiles’ previews. |
| Site icon and hosting region | Replace [`public/favicon.ico`](public/favicon.ico). Review the function region in [`vercel.json`](vercel.json) for proximity to visitors and upstream APIs. |

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Wrong account or invalid username | Check `githubUsername` and any `PORTFOLIO_USERNAME` override. Use a login without `@`, spaces or a URL. Restart the dev server or rebuild for production. |
| GitHub returns 404 | Check the spelling with [profile search](https://portfolio-jirihofman.vercel.app/search). A valid profile with no eligible repositories shows “No public projects to display.” |
| GitHub returns 401 | Remove or replace `GH_TOKEN` locally and on the host, then restart or redeploy. |
| GitHub rate limit (403 or 429) | Wait for the reported retry or reset time and try again. A cold build needs access to GitHub. See [optional settings](#optional-settings) for higher limits. |
| Missing pins, organizations or deployment details | These need optional credentials. A temporary GitHub outage can also leave profile details unavailable. Retry once service recovers. |

## Optional settings

Use [`.env.example`](.env.example) as a reference. Put secrets in the ignored `.env.local` or your host’s server-side settings. Never commit them or use a `NEXT_PUBLIC_` prefix. Restart the dev server or rebuild for production after changing settings.

- **GitHub.** Review what becomes public before adding a token. If permissions allow, visitors can see traffic totals and Dependabot counts on project cards and at `/api/projects/secondary`. The home page shows [public organization memberships](https://docs.github.com/en/rest/orgs/orgs#list-organizations-for-a-user) and counts published releases from public repositories, excluding drafts. Use the selected account’s `GH_TOKEN` for [higher rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), pins and these optional features. Grant only the access you want to publish. The token never selects the profile.
- **Vercel.** `VC_TOKEN` adds deployment details for linked projects. Repository analysis also uses GitHub access. Deploying your own site needs neither token.
- **Template demos.** Set `TEMPLATE_SETUP_URL` to a public guide such as `https://github.com/Jirihofman/portfolio#quick-start` to show **Create my portfolio** on the home page, successful searches and profile previews. Leave it unset on personal sites.

### Include private contributions

The homepage counts public contributions by default. To include private work, set `INCLUDE_PRIVATE_CONTRIBUTIONS=true` alongside the portfolio owner's `GH_TOKEN` and redeploy. On Vercel, choose **Production** to apply this only to the live site. GitHub must confirm that the token belongs to the configured username. If verification fails, the site keeps searches public.

**Anyone can see the combined totals** for Copilot, Codex and Claude on `/`. They include matches across repositories the token can access. The summary shows no repository names, commit messages or pull request details. Recent activity, projects and all `/user/…` previews stay public-only, so visitors can compare the owner's preview with the homepage to infer private counts.

Remove the setting or set it to `false` and redeploy to return to public totals. Previously published deployments may still show their original counts.

### Upgrading an existing site

1. If your site took its username from a token, set `PORTFOLIO_USERNAME` in Preview and Production **before upgrading**, or change `githubUsername` in the same release as this update. The override changes only the login. Review the description, fallback name, avatar, email and exclusions in `data.json` too.
2. If an old build could see `jirihofman` in the file, set `IS_TEMPLATE=false` before it runs to protect the profile and icon. Remove this legacy flag once all builds use the new version.
3. Before promoting a fresh preview, verify the heading, browser title, GitHub contact link, projects, Person JSON-LD, `/api/projects/secondary` and `/llms.txt` against the intended owner. Use the new deployment URL to avoid stale cached responses. Repeat in production and restore the previous deployment if the owner changed unexpectedly.

## How it works

The site uses [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/) and [React Icons](https://react-icons.github.io/react-icons/). See [package.json](package.json) for versions. The design builds on [chronark’s site](https://chronark.com/) and [leerob/leerob.io](https://github.com/leerob/leerob.io).

Project cards link to repositories and show their description, creation date and stars. Optional details include visitor counts, Dependabot severity totals, merged pull requests, framework and Node.js versions, Next.js router and Turbopack detection, upgrade suggestions and UI libraries. The home page summarizes public activity and contributions involving Copilot, Codex and Claude.

## Portfolio discovery

The homepage includes Schema.org Person JSON-LD for the portfolio owner. `/robots.txt` points crawlers to `/sitemap.xml` and asks them to skip API and custom GitHub profile routes. The sitemap lists the homepage, projects, contact, and AI usage when enabled.

`/llms.txt` links to the same pages and the owner's GitHub profile. It includes the public bio, up to six repositories in portfolio order (pinned first), and their primary languages. It uses the existing GitHub cache and links to the contact page without copying email addresses. If GitHub is unavailable, the route still serves the available links and skips CDN caching for incomplete profile or project data.

Set `SITE_URL` to the public origin (for example, `https://portfolio.example.com`) before building and running a self-hosted site. On Vercel the production domain is used automatically unless you override it with `SITE_URL`. Local development defaults to `http://localhost:3000`.

## AI usage (optional)

Set `OPENROUTER_MANAGEMENT_KEY` in `.env.local` and restart the dev server to enable `/ai-usage` and its navigation links on the main portfolio. Without a key, the page returns 404 and the links are hidden. Other GitHub profiles never display the owner's AI usage links.

Use an OpenRouter **management key**, not a standard inference key. The [activity API](https://openrouter.ai/docs/api/api-reference/analytics/get-user-activity) requires it and returns the last 30 completed UTC days. The key is used server-side for the activity endpoint and an aggregate analytics query for cached input tokens. Never use a `NEXT_PUBLIC_` variable or commit a key.

The public page shows model names, daily request counts, input/output/reasoning token counts, model shares, and active days. It excludes prompts, conversations, account/member details, endpoint and key identifiers, and all spending data. Reasoning tokens are already part of output tokens. Cached input tokens are shown when the analytics API provides a complete result; unavailable cache data is omitted, not reported as zero. Cached tokens are already included in input tokens. Only allowlisted aggregates are cached for six hours, with revalidation on a subsequent request; an already open page does not poll. The timestamp shows when the displayed data was fetched, without a cache-duration label. Activity API failures show a neutral unavailable state; analytics failures omit the cached-token row while keeping the rest of the page available. No additional key or browser setup is needed.

### Vercel configuration

Add `OPENROUTER_MANAGEMENT_KEY` in the portfolio project's **Settings → Environment Variables** before deploying this feature. Use a Sensitive variable for Production and Preview. Preview scope enables live statistics in PR deployments; omit that scope if previews should not access the account. Keep the value server-only and use the same management key as local development. Development can continue using the ignored `.env.local` file.

Environment changes apply to new deployments. Redeploy the relevant environment after adding, replacing, or removing the key so navigation and the page use the new configuration. Removing the variable disables the feature; it does not revoke the key at OpenRouter.

### Verification

Run `node --test lib/ai-usage.test.mjs` for date boundaries, aggregation, privacy filtering, and cached-token parsing (including zero, missing, invalid, and partial results). Run `npm run build` to validate the production build. With the dev server running, open `/ai-usage` and check the daily totals and token breakdown; without a key, expect a 404.

### Homepage model preference

When the OpenRouter key is configured, the main profile can show a short sentence directly below the Copilot/Codex/Claude contribution summary, linking to AI usage. It uses the same six-hour cached aggregates for the last 30 completed UTC days, without another API request or any prompt data. Custom GitHub profiles never show this sentence.

With at least 10 total requests, the sentence shows the most-used model and its share of requests, and says when that model tied for first. It says “I use [model] a lot on OpenRouter lately” when the leading model has at least 100 requests, at least 60% of all requests, and a lead of at least 20 percentage points. Missing or inconsistent data produces no sentence. Model versions are retained, and unfamiliar model IDs are displayed as supplied.

Run `node --test lib/model-preference.test.mjs` to check these thresholds and naming behavior.

## GitHub request controls

GitHub reads share a bounded queue (four active requests per credential, up to 64 waiting for at most two seconds). Rate-limit responses establish a cooldown using GitHub's response headers; REST search, REST core, and GraphQL have separate primary budgets, while secondary throttling pauses all three. Safe reads retry transient failures once with jitter. Throttling and upstream errors do not replace successful cached data. GraphQL and owner-only endpoints are skipped when no GitHub token is configured.

The optional release summary reads up to ten pages from GitHub per refresh, including both repository and release lists. If it cannot finish, the site keeps the last complete count when available or omits the summary.

For multiple server instances or deployments using the same GitHub token, configure `GITHUB_REDIS_REST_URL` and `GITHUB_REDIS_REST_TOKEN` with a shared Redis REST database. The existing `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` names are also accepted. Atomic Redis leases coordinate concurrency and cooldowns across instances; keys contain a credential hash, never the token. A configured but unavailable coordinator fails closed. Without Redis, controls apply within each process only; they cannot enforce a token-wide limit across instances. No Redis service is provisioned automatically.

Profile searches and profile pages share a normalized, credential-scoped data cache. Concurrent misses and refreshes for the same arguments share one in-flight load within a process; rejected work is discarded. Actual profile cache loads are admitted at most 30 times per minute per credential (shared across instances when Redis is configured), including requests for previously unseen usernames. Cached profile reads do not consume this admission allowance. A real missing user is cached briefly; outages are shown as temporarily unavailable.

Authenticated REST revalidation retains bounded, process-local ETag validators and JSON representations. Unchanged responses reuse the saved body and pagination links while the scheduler still observes live rate-limit headers. Validators are isolated by credential, URL, media type, and API version, capped at 256 entries of 256 KiB each, and lost on process restart. The persistent Next data cache remains the primary cache. Conditional requests do not apply to GraphQL POSTs.

The secondary-project endpoint marks transiently incomplete snapshots and returns them with `Cache-Control: no-store`. A browser with a successful snapshot keeps it without renewing its age; a cold browser can display partial data without persisting it. Explicit permission-related unavailability is treated separately from throttling or outages. Persistent data-cache keys include both credential scope and the loader implementation, preserving invalidation when a loader changes.

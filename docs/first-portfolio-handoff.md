# From GitHub preview to a portfolio of your own

> Historical engineering handoff for [`f9764c0`](https://github.com/Jirihofman/portfolio/tree/f9764c09feca775af0e569aa2639f49733c4ce5e). The findings and workarounds below describe that revision. For new portfolios, use the [current quick start](../README.md#quick-start).

**Make one GitHub username enough to publish.** Public profiles work without tokens. Visitors lack a path from preview to ownership, and a token can silently change whose profile they publish. Fix the guide first, stabilize the owner, then connect the demo.

## Setup at the time of the audit

1. **Preview.** Enter your GitHub username on [the demo](https://portfolio-jirihofman.vercel.app/search), replacing any example. Press Enter and follow the preview link. This optional step creates no site or repository.
2. **Make a copy.** Open [the template](https://github.com/Jirihofman/portfolio) and choose [Use this template → Create a new repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template). Edit on GitHub or clone **your copy**.
3. **Personalize it.** In [`data.json`](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/data.json), replace `octocat` in `githubUsername` with your username without `@`. Put your Projects introduction in `description`. Keep the rest, including `projects.blacklist`. Leave `email` blank unless you want to publish a fallback address. Skip `.env.local` and `npm run setup`. Leave `GH_TOKEN` unset locally and on the host. It can override your username.
4. **Check locally if desired.** Use Node 24, run `npm ci` then `npm run dev`, and open the printed URL. Restart after changing the username. Check the pages listed below. Stop the server and run `npm run build-only`.
5. **Publish.** Replace [the favicon](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/public/favicon.ico) if desired. Commit the edit and push it if working locally. [Import your repository on Vercel](https://vercel.com/docs/git) without application tokens. To match the local check, set [Build Command](https://vercel.com/docs/builds/configure-a-build#build-command) to `npm run build-only`. This bypasses the reset for the exact username `jirihofman`.

For self-hosting, run `npm ci` under Node 24 and set [`SITE_URL`](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/lib/portfolio-discovery.mjs#L1-L11) to the public origin for both `npm run build-only` and `npm start`.

**Check the live site.** Verify your username on `/`, your projects or the empty state on `/projects`, the GitHub link on `/contact` and the domain in `/llms.txt`. If the build failed, use [the recovery steps](#5-distinguish-optional-features-from-setup-errors).

## Implementation order

**Fix public activity counts independently, before recommending tokens.** With sufficient owner permissions, the [activity loader](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L542-L548) can receive [private events](https://docs.github.com/en/rest/activity/events#list-events-for-the-authenticated-user). Switch to [`/users/{username}/events/public`](https://docs.github.com/en/rest/activity/events#list-public-events-for-a-user). In a temporary check, the stub for `/users/{username}/events` returned a public and a private review. [Public output](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/components/recent-activity.jsx#L20-L34) counted both. The public endpoint stub returned only the public review and the same component counted one.

The [five account-wide searches](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L206-L244) also feed [public totals](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/components/recent-activity.jsx#L99-L145) on home and preview pages. They can count private work visible to the token. Add `is:public` to both [pull request](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests#filter-by-repository-visibility) and [commit](https://docs.github.com/en/search-github/searching-on-github/searching-commits#filter-by-repository-visibility) queries. Verify that private matches never increase the displayed counts.

### 1. Ship one quick start

The [deploy button and clone command](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/README.md#L1-L84) both target the original repository. Vercel’s New Project page prefilled `GH_TOKEN` and `VC_TOKEN` via [the `env` parameter](https://vercel.com/docs/deploy-button/environment-variables). Dropping just that parameter would still publish `octocat` by default.

- Replace the button, [local setup](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/README.md#L48-L84) and [fork instructions](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/README.md#L94-L129) with the quick start before the feature list. Include recovery steps, adjust relative links for the repository root and keep [discovery](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/README.md#L86-L92) and [region advice](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/vercel.json). Link [`.env.example`](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/.env.example) relatively. The `main` link returned 404. This repository uses `master`.
- Retire the [removal prompt](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/.github/prompts/remove-template.prompt.md) and broken manual link. [Copilot guidance](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/.github/copilot-instructions.md) says tokens are required and no tests exist. Align it with the guide and [CI](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/.github/workflows/dependency-checks.yml#L15-L22).

**Accept when** a newcomer follows the README alone, deploys a fresh copy on Vercel without app tokens and verifies the live pages.

### 2. Keep the chosen owner stable and builds read-only

[Next config](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/next.config.mjs#L7-L49) prefers the token’s login when lookup succeeds. A mocked build combined one person’s repositories and [GitHub contact link](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/contact-page.jsx#L15-L36) with another’s project introduction and fallback email. Editing the login while developing left the old owner beside the new introduction until restart.

[`npm run build`](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/package.json#L5-L14) invokes [setup](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/lib/setup.mjs#L14-L45). Setup leaves `octocat` and ordinary logins alone. Only `jirihofman` triggers a reset unless `IS_TEMPLATE=false`. Setup deletes the icon and rewrites profile fields, or fails with `ENOENT` if the icon is missing. It never edits layout metadata.

- Use the file login unless overridden by a proposed `PORTFOLIO_USERNAME`. Reject [invalid logins](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_lib/username.js), including bad overrides, with a field-specific build error. Use tokens only for API access.
- Remove the reset, `IS_TEMPLATE` and the now-unused `dotenv`. Keep both builds read-only. Update `.env.example` and Copilot guidance together. Retire the README’s token override warning and build workaround.
- **Existing hosts** that rely on token detection should set the override before upgrading or ship the file edit together with reset removal. If the old build could see `jirihofman` in the file, set `IS_TEMPLATE=false` on that host first.
- **Before merging**, confirm the demo owner (`jirihofman` in public HTML, `octocat` in the file). If confirmed, set `PORTFOLIO_USERNAME=jirihofman` for demo Production and Preview. Keep `IS_TEMPLATE=false` until the reset is gone.
- Redeploy Preview with the override and check the heading, title, contact, repositories, [secondary data](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L929-L942), JSON-LD and [`/llms.txt`](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/llms.txt/route.js) before merging. Repeat in production and restore the previous deployment if identity changes unexpectedly.

**Accept when** credentials never change the selected login, even if a 401 stops the build. Test mismatched credentials with and without the override. In a disposable copy, set `githubUsername` to `jirihofman` with `IS_TEMPLATE` unset and the favicon present. Confirm `npm run build` leaves both prepared files unchanged.

### 3. Connect the demo to the quick start

[Try yourself](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/landing-page.jsx#L61-L72) opens [search](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/search/page.jsx) prefilled with `jirihofman`. The [result](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/components/search-input.jsx#L115-L145) leads to a preview whose switcher only offers cancellation. The public Octocat preview inherited the [owner’s page title](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/layout.jsx#L5-L15).

On all hosts, replace **Try yourself** with **Preview my GitHub profile**, start `/search` empty and offer **Exit preview**. Use the preview login in an [absolute title](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#title). In the root title template, fall back to the owner login when `displayName` is blank.

Set the proposed `TEMPLATE_SETUP_URL` to the published quick start on demo Production and Preview. Link **Create my portfolio** there from home, a successful search and the preview. Show “Previewing @alex. Set `githubUsername` to `alex` in your copy.” Substitute the validated login.

**Accept when** a demo visitor can preview, open the guide and exit by keyboard. At 375 px, the [heading](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/landing-page.jsx#L107-L116) must show a full 39-character login without horizontal scrolling. Without `TEMPLATE_SETUP_URL`, personal copies must show no setup links. Preserve distinct search errors and keep owner fallback email, Person JSON-LD and AI usage off previews.

### 4. Make customization predictable

| Setting | What to fix or explain |
| --- | --- |
| Profile fields | [Home](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/landing-page.jsx#L22-L57) prefers GitHub name and avatar. Contact prefers GitHub email. Label `displayName`, `avatarUrl` and `email` as fallbacks on those pages. [Projects](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/projects-page.jsx#L15-L22) uses `description`. The home bio comes from GitHub. |
| `projects.heroNames` | Remove this unused setting from the starter and instructions. [Featured projects](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L858-L875) come from [pins with a token](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L911-L926). Explain why unpinned forks and archived repositories are absent. |
| `projects.blacklist` | With only login and description, [the filter](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L858-L862) crashed on a nonempty repository list. Default missing exclusions to an empty list. Apply them only to the owner. |

**Accept when** a minimal profile builds and an exclusion hides a repository from the owner’s projects and discovery while another user’s repository of the same name stays visible. Extend the [existing filter case](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/tests/projects-data.test.mjs#L201-L217) with that second login and a profile omitting `projects` entirely. Give the [test harness](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/tests/projects-data.test.mjs#L13-L28) a fixed owner and empty blacklist. Setting only the real blacklist to `["demo"]` broke six tests by removing their fixture. Isolating it restored all 109 in a disposable copy.

### 5. Distinguish optional features from setup errors

| Observation | Recovery or implementation |
| --- | --- |
| No tokens | Public cards rendered despite three [local 401 traces](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L57-L61) and a [misleading Vercel log](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L350-L354). Skip token-only [GraphQL activity](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/components/recent-activity.jsx#L99-L106) quietly. Keep REST activity and real failures visible. Explain that pins and organizations need `GH_TOKEN` and `VC_TOKEN` adds deployment details. |
| Rejected token, 401 | Remove `GH_TOKEN`, then restart or redeploy. Falling back to the file login still sends the configured token. |
| Missing profile, 404 | Verify the spelling with search. Keep the [empty state](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/projects/projects.jsx#L24-L32) for a valid profile with no eligible repositories. |
| GitHub rate limit | A simulated rate-limit 403 stopped a cold `/projects` build with a 429 from the scheduler. Retry after the reported delay. |
| Only the profile request fails | With a simulated 503 and no fallback avatar, [the home page](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/user/_components/landing-page.jsx#L22-L34) rendered an image without a source. Omit the image when both sources are empty. |

**After both activity fixes**, offer the chosen account’s optional `GH_TOKEN` for [higher limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Explain first that [traffic totals and Dependabot counts](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/data.js#L959-L972) can appear on the public [secondary endpoint](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/app/api/projects/secondary/route.js#L22-L35). Keep secrets in [ignored local files](https://github.com/Jirihofman/portfolio/blob/f9764c09feca775af0e569aa2639f49733c4ce5e/.gitignore#L28-L30) or host settings.

## Evidence and limits

On Node 24.22.1, npm 11.19.1, Next 16.5.1 and React 19.3.1, clean installs, 109 baseline tests and token-free builds passed. Checked public demo HTML, local HTTP with GitHub data for `octocat` and `hubot`, and search via jsdom and the local API. Stubbed GitHub responses covered identity, restart, filters and failures. A 401 or missing profile stopped `/projects` prerendering. No browser session, new hosted deployment, real app credentials or user study.

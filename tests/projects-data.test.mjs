import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

// Exercise Next's real stale-cache behavior with an in-memory storage backend.
globalThis.AsyncLocalStorage = AsyncLocalStorage;
const { unstable_cache } = await import('next/cache.js');
const { workAsyncStorage } = await import('next/dist/server/app-render/work-async-storage.external.js');
const appDataUrl = new URL('../app/data.js', import.meta.url);
const source = await readFile(appDataUrl, 'utf8');
const config = { githubUsername: 'octocat', projects: { blacklist: [] } };
let harnessId = 0;

async function harness(fetch, env = {}, moduleSource = source, portfolio = config) {
    const entries = new Map();
    const context = vm.createContext({
        fetch, Headers, URL, AbortSignal, structuredClone,
        process: { env: { GH_TOKEN: `cache-test-token-${++harnessId}`, ...env } },
        console: { log() {}, error() {} },
    });
    const module = new vm.SourceTextModule(moduleSource, { context });
    await module.link(async (specifier) => {
        const exports = specifier === 'next/cache'
            ? { unstable_cache }
            : specifier === '../data.json'
                ? { default: portfolio }
                : await import(new URL(specifier, appDataUrl));
        return new vm.SyntheticModule(Object.keys(exports), function () {
            for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
        }, { context });
    });
    await module.evaluate();
    const incrementalCache = {
        generateSimpleCacheKey: async (key) => key,
        get: async (key) => entries.get(key),
        set: async (key, value) => entries.set(key, { value, isStale: false }),
    };
    return {
        data: module.namespace,
        entries,
        async run(callback) {
            const store = { incrementalCache, isStaticGeneration: true };
            return workAsyncStorage.run(store, async () => {
                const result = await callback(module.namespace);
                await Promise.all(Object.values(store.pendingRevalidates || {}));
                return result;
            });
        },
    };
}

const repo = { name: 'demo', full_name: 'octocat/demo', owner: { login: 'octocat' } };
const json = (value, options) => Response.json(value, options);

for (const [name, response] of [
    ['timeout', () => { throw new DOMException('Timed out', 'TimeoutError'); }],
    ['rate limit', () => json({ message: 'Rate limited' }, { status: 403 })],
    ['server error', () => json({}, { status: 502 })],
    ['invalid JSON', () => new Response('{', { headers: { 'content-type': 'application/json' } })],
    ['non-JSON response', () => new Response('<html>error</html>')],
    ['unexpected payload', () => json({ message: 'Unexpected' })],
]) {
    test(`${name} is rejected, not cached as an empty list`, async () => {
        const h = await harness(response);
        await assert.rejects(h.run((data) => data.getRepos('octocat')));
        assert.equal(h.entries.size, 0);
    });
}

test('a failed later page does not cache partial repositories', async () => {
    const h = await harness((url) => {
        if (new URL(url).searchParams.get('page') === '2') throw new Error('timeout');
        return json([repo], { headers: { link: '<https://api.github.com/users/octocat/repos?page=2>; rel="next"' } });
    });
    await assert.rejects(h.run((data) => data.getRepos('octocat')));
    assert.equal(h.entries.size, 0);
});

test('successful pagination and genuinely empty lists are cacheable', async () => {
    const h = await harness((url) => new URL(url).searchParams.get('page') === '2'
        ? json([{ ...repo, name: 'second' }])
        : json([repo], { headers: { link: '<https://api.github.com/users/octocat/repos?page=2>; rel="next"' } }));
    assert.equal((await h.run((data) => data.getRepos('octocat'))).length, 2);
    assert.equal(h.entries.size, 1);
    const empty = await harness(() => json([]));
    assert.equal((await empty.run((data) => data.getRepos('octocat'))).length, 0);
    assert.equal(empty.entries.size, 1);
});

test('failed revalidation retains the successful list and later recovers', async () => {
    let fail = false;
    let repositories = [repo];
    const h = await harness(() => {
        if (fail) throw new Error('timeout');
        return json(repositories);
    });
    await h.run((data) => data.getRepos('octocat'));
    const entry = [...h.entries.values()][0];
    entry.isStale = true;
    fail = true;
    const previousError = console.error;
    console.error = () => {};
    try {
        const stale = await h.run((data) => data.getRepos('octocat'));
        assert.equal(stale[0].name, 'demo');
        assert.equal([...h.entries.values()][0], entry);
    } finally {
        console.error = previousError;
    }
    fail = false;
    repositories = [{ ...repo, name: 'updated' }];
    // The request triggering revalidation may still receive the stale result.
    // run() waits for the refresh; the next read must see the recovered data.
    await h.run((data) => data.getRepos('octocat'));
    const recovered = await h.run((data) => data.getRepos('octocat'));
    assert.equal(recovered[0].name, 'updated');
    assert.equal([...h.entries.values()][0].isStale, false);
});

test('cold-cache repository failures reach the page and secondary endpoint', async () => {
    const h = await harness(() => { throw new Error('timeout'); });
    await assert.rejects(h.run((data) => data.getProjectsPageData('octocat')));
    await assert.rejects(h.run((data) => data.getOwnerProjectSecondaryData()));
});

test('optional pinned-repository failure does not hide projects', async () => {
    const h = await harness((url) => {
        if (url.endsWith('/graphql')) throw new Error('timeout');
        return json([repo]);
    });
    const result = await h.run((data) => data.getProjectsPageData('octocat'));
    assert.equal(result.sorted[0].name, 'demo');
});

const toPlain = (value) => JSON.parse(JSON.stringify(value));
const gql = (data) => json({ data });

async function loadLlmsRoute(data) {
    const url = new URL('../app/llms.txt/route.js', import.meta.url);
    const context = vm.createContext({ Response, process: { env: { GITHUB_USERNAME: 'octocat' } } });
    const route = new vm.SourceTextModule(await readFile(url, 'utf8'), { context });
    const imports = {
        '../data': data,
        '../../data.json': { default: config },
        '../ai-usage/data': { isAiUsageEnabled: () => false },
        '../../lib/portfolio-discovery.mjs': await import('../lib/portfolio-discovery.mjs'),
    };
    await route.link((specifier) => {
        const values = imports[specifier];
        return new vm.SyntheticModule(Object.keys(values), function () {
            for (const [name, value] of Object.entries(values)) this.setExport(name, value);
        }, { context });
    });
    await route.evaluate();
    return route.namespace.GET;
}

test('llms.txt skips caching when pins fail and restores pinned projects on recovery', async () => {
    let failed = true;
    const h = await harness((url) => {
        if (url.endsWith('/graphql')) return failed
            ? json({ errors: [{ message: 'Unavailable' }] })
            : gql({ user: { pinnedItems: { nodes: [{ nameWithOwner: 'octocat/pinned' }] } } });
        if (url.includes('/repos?')) return json([repo, { ...repo, name: 'pinned', full_name: 'octocat/pinned', fork: true }]);
        return json({ id: 1, login: 'octocat' });
    });
    const get = await loadLlmsRoute(h.data);
    const fallback = await h.run(get);
    assert.equal(fallback.status, 200);
    assert.equal(fallback.headers.get('cache-control'), 'no-store');
    const text = await fallback.text();
    assert.match(text, /\[demo\]/);
    assert.doesNotMatch(text, /\[pinned\]/);

    failed = false;
    const recovered = await h.run(get);
    assert.match(recovered.headers.get('cache-control'), /s-maxage=3600/);
    assert.match(await recovered.text(), /\[pinned\].*\n- \[demo\]/);
});

test('llms.txt remains cacheable when pins are empty or disabled', async () => {
    for (const enabled of [true, false]) {
        let lookups = 0;
        const h = await harness((url) => {
            if (url.endsWith('/graphql')) {
                lookups++;
                return gql({ user: { pinnedItems: { nodes: [] } } });
            }
            if (url.includes('/repos?')) return json([repo]);
            return json({ id: 1, login: 'octocat' });
        }, enabled ? {} : { GH_TOKEN: '' });
        const response = await h.run(await loadLlmsRoute(h.data));
        assert.equal(lookups, enabled ? 1 : 0);
        assert.match(response.headers.get('cache-control'), /s-maxage=3600/);
        assert.match(await response.text(), /\[demo\]/);
    }
});

test('pinned projects respect repository identity, visibility and only the owner’s exclusions', async () => {
    const repositories = [
        { ...repo, name: 'pinned', language: 'TypeScript', visibility: 'public' },
        { ...repo, name: 'private', private: true },
        { ...repo, name: 'internal', visibility: 'internal' },
        { ...repo, name: 'hidden' },
        { ...repo, name: 'widget', fork: true },
        { ...repo, name: 'recent' },
    ];
    const fetchProjects = (url, options) => {
        if (url.endsWith('/graphql')) {
            const { query, variables: { username } } = JSON.parse(options.body);
            assert.match(query, /\bnameWithOwner\b/);
            const nodes = ['pinned', 'private', 'internal', 'hidden'].map(name => ({
                nameWithOwner: `${username.toUpperCase()}/${name}`,
            }));
            nodes.push({ nameWithOwner: 'upstream/widget' });
            return gql({ user: { pinnedItems: { nodes } } });
        }
        const login = new URL(url).pathname.split('/')[2];
        return json(repositories.map(project => ({ ...project, owner: { login }, full_name: `${login}/${project.name}` })));
    };
    const h = await harness(fetchProjects, {}, source, { ...config, projects: { blacklist: ['hidden'] } });
    const { heroes, sorted } = await h.run((data) => data.getProjectsPageData('Octocat'));
    assert.deepEqual(toPlain(heroes.map(({ name }) => name)), ['pinned']);
    assert.equal(heroes[0].language, 'TypeScript');
    assert.deepEqual(toPlain(sorted.map(({ name }) => name)), ['recent']);

    const preview = await h.run((data) => data.getProjectsPageData('hubot'));
    assert.deepEqual(toPlain(preview.heroes.map(repo => repo.full_name)), ['hubot/pinned', 'hubot/hidden']);

    const minimal = await harness(fetchProjects, {}, source, { githubUsername: 'octocat' });
    const unfiltered = await minimal.run((data) => data.getProjectsPageData('octocat'));
    assert.deepEqual(toPlain(unfiltered.heroes.map(repo => repo.name)), ['pinned', 'hidden']);
});

test('recent activity stays on the public feed through numeric user pagination', async () => {
    const h = await harness((url) => {
        const { pathname } = new URL(url);
        if (pathname === '/users/octocat/events/public') {
            return json([{ id: 'first' }], {
                headers: { link: '<https://api.github.com/user/583231/events/public?page=2>; rel="next"' },
            });
        }
        assert.equal(pathname, '/user/583231/events/public');
        return json([{ id: 'second' }]);
    });
    const events = await h.run((data) => data.getRecentUserActivity('octocat'));
    assert.deepEqual(toPlain(events), [{ id: 'first' }, { id: 'second' }]);
});

function contributionFixture(env = {}, viewer = 'Octocat') {
    const searches = [];
    let viewerRequests = 0;
    const fetch = (url, options) => {
        const graphql = url.endsWith('/graphql') && JSON.parse(options.body);
        if (graphql && graphql.query.includes('ContributionViewer')) {
            viewerRequests++;
            return viewer ? gql({ viewer: { login: viewer } }) : json({ errors: [{ message: 'Unknown viewer' }] });
        }
        const query = graphql ? graphql.variables.q : new URL(url).searchParams.get('q');
        searches.push(query);
        const count = query.startsWith('is:public ') ? 1 : 2;
        return graphql ? gql({ search: { issueCount: count } }) : json({ total_count: count });
    };
    return harness(fetch, env).then(h => ({
        searches, entries: h.entries, get viewerRequests() { return viewerRequests; },
        counts: (username, options) => h.run(data => Promise.all([
            data.getCopilotPRsAccountWide(username, options),
            data.getCodexLabeledPRsAccountWide(username, options),
            data.getClaudeLabeledPRsAccountWide(username, options),
            data.getCodexCoauthoredCommitsAccountWide(username, options),
            data.getClaudeCoauthoredCommitsAccountWide(username, options),
        ])),
    }));
}

const ownerPage = { ownerPage: true };
const includePrivate = { INCLUDE_PRIVATE_CONTRIBUTIONS: 'true' };
const publicCounts = [1, 1, 1, 1, 1];
const combinedCounts = [2, 2, 2, 2, 2];

test('authenticated home page counts stay public unless explicitly enabled', async () => {
    for (const setting of [undefined, 'false', '1']) {
        const h = await contributionFixture({ INCLUDE_PRIVATE_CONTRIBUTIONS: setting });
        assert.deepEqual(await h.counts('octocat', ownerPage), publicCounts);
        assert.equal(h.viewerRequests, 0);
    }
});

test('only the verified owner home page includes private work, even with a warm preview cache', async () => {
    const h = await contributionFixture({ ...includePrivate, GITHUB_USERNAME: 'Hubot' }, 'hubot');
    assert.deepEqual(await h.counts('octocat', ownerPage), publicCounts);
    assert.deepEqual(await h.counts('hubot'), publicCounts);
    assert.equal(h.viewerRequests, 0);
    assert.deepEqual(await h.counts('HUBOT', ownerPage), combinedCounts);
    assert.equal(h.viewerRequests, 1);
    assert.deepEqual(h.searches.filter(q => !q.startsWith('is:public ')).sort(), [
        'author:hubot "Co-authored-by: Claude"',
        'author:hubot "Co-authored-by: Codex"',
        'is:pr is:merged author:copilot-swe-agent[bot] involves:hubot',
        'is:pr is:merged author:hubot label:claude',
        'is:pr is:merged author:hubot label:codex',
    ]);
    assert.deepEqual(await h.counts('Hubot', { ownerPage: false }), publicCounts);
    assert.equal(h.searches.length, 15);
});

test('disabling private counts cannot reuse combined counts from an earlier deployment', async () => {
    const env = { GH_TOKEN: 'same-token-between-deployments' };
    const enabled = await contributionFixture({ ...env, ...includePrivate });
    assert.deepEqual(await enabled.counts('octocat', ownerPage), combinedCounts);
    const disabled = await contributionFixture(env);
    for (const [key, entry] of enabled.entries) disabled.entries.set(key, entry);
    assert.deepEqual(await disabled.counts('octocat', ownerPage), publicCounts);
    assert.equal(disabled.viewerRequests, 0);
});

test('missing, mismatched and unverified credentials keep searches public', async () => {
    const anonymous = await contributionFixture({ ...includePrivate, GH_TOKEN: '' });
    assert.deepEqual(await anonymous.counts('octocat', ownerPage), [null, null, null, 1, 1]);
    assert.equal(anonymous.viewerRequests, 0);
    for (const viewer of ['hubot', null]) {
        const h = await contributionFixture(includePrivate, viewer);
        assert.deepEqual(await h.counts('octocat', ownerPage), publicCounts);
        assert.equal(h.viewerRequests, 1);
    }
});

const cacheCases = [
    {
        name: 'user profile',
        read: (data) => data.getUser('octocat'),
        success: () => json({ id: 1, login: 'octocat', name: 'Octocat' }),
    },
    {
        name: 'pinned repositories',
        read: (data) => data.getPinnedRepos('octocat'),
        success: () => gql({ user: { pinnedItems: { nodes: [{ nameWithOwner: 'octocat/demo' }] } } }),
    },
    {
        name: 'repository content',
        read: (data) => data.getRepositoryPackageJson('octocat', 'demo'),
        success: () => gql({ repository: { packageJson: { text: '{"name":"demo"}' } } }),
    },
    {
        name: 'traffic',
        read: (data) => data.getTrafficPageViews('octocat', 'demo'),
        success: () => json({ uniques: 12, views: [] }),
    },
    {
        name: 'Dependabot alerts',
        read: (data) => data.getDependabotAlerts('octocat', 'demo'),
        success: () => json([{ state: 'open', security_advisory: { severity: 'high' } }]),
    },
    {
        name: 'Codex coauthored commits',
        read: (data) => data.getCodexCoauthoredCommitsAccountWide('octocat'),
        success: () => json({ total_count: 7 }),
    },
    {
        name: 'Claude coauthored commits',
        read: (data) => data.getClaudeCoauthoredCommitsAccountWide('octocat'),
        success: () => json({ total_count: 4 }),
    },
];

for (const cacheCase of cacheCases) {
    test(`${cacheCase.name}: cold upstream failures do not create a fallback cache entry`, async () => {
        const h = await harness(() => json({ message: 'Temporarily unavailable' }, { status: 502 }));
        await assert.rejects(h.run(cacheCase.read));
        assert.equal(h.entries.size, 0);
    });

    test(`${cacheCase.name}: failed refresh keeps the previous successful value`, async () => {
        let fail = false;
        const h = await harness(() => fail
            ? json({ message: 'Rate limited' }, { status: 403 })
            : cacheCase.success());
        const initial = toPlain(await h.run(cacheCase.read));
        const savedEntries = [...h.entries.entries()];
        assert.ok(savedEntries.length > 0);
        for (const [, entry] of savedEntries) entry.isStale = true;
        fail = true;
        const previousError = console.error;
        console.error = () => {};
        try {
            assert.deepEqual(toPlain(await h.run(cacheCase.read)), initial);
        } finally {
            console.error = previousError;
        }
        for (const [key, entry] of savedEntries) {
            assert.equal(h.entries.get(key), entry, 'failed refresh must not replace the cache entry');
            assert.equal(entry.isStale, true);
        }
    });
}

test('only a genuine profile 404 is cached as a missing user', async () => {
    let calls = 0;
    const missing = await harness(() => {
        calls++;
        return json({ message: 'Not Found' }, { status: 404 });
    });
    assert.equal(await missing.run((data) => data.getUser('missing-user')), null);
    assert.equal(await missing.run((data) => data.getUser('missing-user')), null);
    assert.equal(calls, 1);
    assert.equal(missing.entries.size, 1);

    for (const status of [403, 429, 502]) {
        const unavailable = await harness(() => json({ message: 'Unavailable' }, { status }));
        await assert.rejects(unavailable.run((data) => data.getUser('octocat')));
        assert.equal(unavailable.entries.size, 0);
    }
});

test('invalid profile JSON and malformed successful profiles are not cached', async () => {
    for (const response of [
        () => new Response('{', { headers: { 'content-type': 'application/json' } }),
        () => json({ message: 'not a profile' }),
    ]) {
        const h = await harness(response);
        await assert.rejects(h.run((data) => data.getUser('octocat')));
        assert.equal(h.entries.size, 0);
    }
});

test('malformed GraphQL errors cannot cache otherwise valid partial results', async () => {
    const h = await harness(() => json({
        data: { user: { pinnedItems: { nodes: [{ nameWithOwner: 'octocat/partial' }] } } },
        errors: { message: 'Upstream failed' },
    }));
    await assert.rejects(h.run((data) => data.getPinnedRepos('octocat')));
    assert.equal(h.entries.size, 0);
});

test('missing pinned nodes are rejected instead of cached as an empty list', async () => {
    for (const payload of [{}, { user: null }, { user: { pinnedItems: {} } }]) {
        const h = await harness(() => gql(payload));
        await assert.rejects(h.run((data) => data.getPinnedRepos('octocat')), /incomplete pinned repositories/);
        assert.equal(h.entries.size, 0);
    }
});

test('an incomplete pinned response preserves previously cached pins', async () => {
    let incomplete = false;
    const h = await harness(() => gql({ user: { pinnedItems: incomplete ? {} : { nodes: [{ nameWithOwner: 'octocat/demo' }] } } }));
    const initial = toPlain(await h.run((data) => data.getPinnedRepos('octocat')));
    const entry = [...h.entries.values()][0];
    entry.isStale = true;
    incomplete = true;
    const previousError = console.error;
    console.error = () => {};
    try {
        assert.deepEqual(toPlain(await h.run((data) => data.getPinnedRepos('octocat'))), initial);
    } finally {
        console.error = previousError;
    }
    assert.equal([...h.entries.values()][0], entry);
    assert.equal(entry.isStale, true);
});

test('GraphQL HTTP-200 errors do not cache empty or partial pinned results', async () => {
    const h = await harness(() => json({
        data: { user: { pinnedItems: { nodes: [{ nameWithOwner: 'octocat/partial' }] } } },
        errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }],
    }));
    await assert.rejects(h.run((data) => data.getPinnedRepos('octocat')));
    assert.equal(h.entries.size, 0);
});

test('release counts skip drafts across pages and use read-only totals without extra requests', async () => {
    const h = await harness((url, options) => {
        const { query, variables } = JSON.parse(options.body);
        assert.match(query, /\bisDraft\b/);
        if (variables.id) {
            assert.deepEqual(variables, { id: 'large-repo', after: 'more' });
            return gql({ node: { releases: {
                nodes: [{ isDraft: false }, { isDraft: true }], pageInfo: { hasNextPage: false },
            } } });
        }
        assert.match(query, /\bviewerPermission\b/);
        assert.match(query, /\btotalCount\b/);
        return gql({ user: { repositories: {
            nodes: [
                { id: 'drafts', releases: { nodes: [{ isDraft: true }], pageInfo: { hasNextPage: false } } },
                { id: 'large-repo', viewerPermission: 'WRITE', releases: {
                    totalCount: 3, nodes: [{ isDraft: false }], pageInfo: { hasNextPage: true, endCursor: 'more' },
                } },
                { id: 'read-only', viewerPermission: 'READ', releases: {
                    totalCount: 5000, nodes: [{ isDraft: false }], pageInfo: { hasNextPage: true, endCursor: 'skip' },
                } },
            ],
            pageInfo: { hasNextPage: false },
        } } });
    });
    const summary = await h.run(data => data.getPublishedReleaseSummary('octocat'));
    assert.deepEqual(toPlain(summary), { releaseCount: 5002, repositoryCount: 2 });
});

test('a failure on a later release-summary page cannot cache a partial total', async () => {
    const h = await harness((url, options) => {
        const { variables } = JSON.parse(options.body);
        if (variables.after) {
            return json({ errors: [{ message: 'Upstream timeout' }] });
        }
        return gql({ user: { repositories: {
            nodes: [{ releases: { nodes: [{ isDraft: false }], pageInfo: { hasNextPage: false } } }],
            pageInfo: { hasNextPage: true, endCursor: 'next-page' },
        } } });
    });
    await assert.rejects(h.run((data) => data.getPublishedReleaseSummary('octocat')));
    assert.equal(h.entries.size, 0);
});

test('genuine empty and absent optional data remain cacheable', async () => {
    const cases = [
        {
            read: (data) => data.getPinnedRepos('octocat'),
            response: () => gql({ user: { pinnedItems: { nodes: null } } }),
            expected: [],
        },
        {
            read: (data) => data.getPinnedRepos('octocat'),
            response: () => gql({ user: { pinnedItems: { nodes: [] } } }),
            expected: [],
        },
        {
            read: (data) => data.getRepositoryPackageJson('octocat', 'demo'),
            response: () => gql({ repository: { packageJson: null } }),
            expected: null,
        },
        {
            read: (data) => data.getDependabotAlerts('octocat', 'demo'),
            response: () => json([]),
            expected: {},
        },
        {
            read: (data) => data.getCodexCoauthoredCommitsAccountWide('octocat'),
            response: () => json({ total_count: 0 }),
            expected: 0,
        },
    ];
    for (const cacheCase of cases) {
        let calls = 0;
        const h = await harness(() => {
            calls++;
            return cacheCase.response();
        });
        assert.deepEqual(toPlain(await h.run(cacheCase.read)), cacheCase.expected);
        assert.deepEqual(toPlain(await h.run(cacheCase.read)), cacheCase.expected);
        assert.equal(calls, 1);
    }
});

test('a failed later Vercel page does not cache partial projects', async () => {
    const h = await harness((url) => {
        if (new URL(url).searchParams.get('until') === 'next-page') return json({}, { status: 503 });
        return json({ projects: [{ id: 'project-1', name: 'demo' }], pagination: { next: 'next-page' } });
    }, { VC_TOKEN: 'test-vercel-token' });
    await assert.rejects(h.run((data) => data.getVercelProjects()));
    assert.equal(h.entries.size, 0);
});

test('a Vercel outage preserves previously cached project links', async () => {
    let fail = false;
    const h = await harness(() => fail
        ? json({}, { status: 503 })
        : json({ projects: [{ id: 'project-1', name: 'demo' }] }), { VC_TOKEN: 'test-vercel-token' });
    const initial = toPlain(await h.run((data) => data.getVercelProjects()));
    const entry = [...h.entries.values()][0];
    entry.isStale = true;
    fail = true;
    const previousError = console.error;
    console.error = () => {};
    try {
        assert.deepEqual(toPlain(await h.run((data) => data.getVercelProjects())), initial);
    } finally {
        console.error = previousError;
    }
    assert.equal([...h.entries.values()][0], entry);
});

test('concurrent case variants share one upstream user load and one cache entry', async () => {
    let calls = 0;
    const h = await harness(async (url) => {
        calls++;
        assert.equal(new URL(url).pathname, '/users/octocat');
        return json({ id: 1, login: 'octocat' });
    });
    const users = await h.run((data) => Promise.all([
        data.getUser('Octocat'), data.getUser('octocat'), data.getUser('OCTOCAT'),
    ]));
    assert.ok(users.every((user) => user.id === 1));
    assert.equal(calls, 1);
    assert.equal(h.entries.size, 1);
    await h.run((data) => data.getUser('Octocat'));
    assert.equal(calls, 1);
});

test('concurrent framework lookups reuse one release query', async () => {
    let calls = 0;
    const h = await harness(() => {
        calls++;
        return json({ data: { repository: { latestRelease: { tagName: 'v1.0.0' } } } });
    });
    await h.run((data) => Promise.all(Array.from({ length: 5 }, () => data.getAstroLatestRelease())));
    assert.equal(calls, 1);
});

function projectResponse(url, options, repositories, batch) {
    if (url.includes('/users/octocat/repos')) return json(repositories);
    if (url.includes('/traffic/views')) return json({ uniques: 0, views: [] });
    if (url.includes('/dependabot/alerts')) return json([]);
    const body = JSON.parse(options.body);
    if (body.query.includes('GetPinnedRepos')) return json({ data: { user: { pinnedItems: { nodes: [] } } } });
    if (body.query.includes('BatchProjectAgentCounts')) return batch(body);
    throw new Error(`Unexpected mock request: ${url}`);
}
const batchResult = (body) => json({ data: Object.fromEntries(
    Object.keys(body.variables).map((key) => [key, { issueCount: 0 }]),
) });

test('traffic starts while agent counts are still pending', async () => {
    let releaseBatch;
    const gate = new Promise((resolve) => { releaseBatch = resolve; });
    let trafficStarted;
    const traffic = new Promise((resolve) => { trafficStarted = resolve; });
    const h = await harness((url, options) => {
        if (url.includes('/traffic/views')) trafficStarted();
        return projectResponse(url, options, [repo], async (body) => {
            await gate;
            return batchResult(body);
        });
    }, { GITHUB_USERNAME: 'octocat' });
    const work = h.run((data) => data.getOwnerProjectSecondaryData());
    try {
        await Promise.race([traffic, new Promise((_, reject) => setTimeout(() => reject(new Error('Traffic was blocked by agent counts')), 500))]);
    } finally {
        releaseBatch();
    }
    assert.equal((await work).repositories['octocat/demo'].ownerMetrics.copilotPRCount, 0);
});

test('batch cache survives changed display order and repository metadata', async () => {
    let repositories = [
        { ...repo, updated_at: '2026-01-02' },
        { ...repo, name: 'second', full_name: 'octocat/second', updated_at: '2026-01-01' },
    ];
    let batchCalls = 0;
    const h = await harness((url, options) => projectResponse(url, options, repositories, (body) => {
        batchCalls++;
        return batchResult(body);
    }), { GITHUB_USERNAME: 'octocat' });
    await h.run((data) => data.getOwnerProjectSecondaryData());
    repositories = repositories.map((project, index) => ({ ...project, updated_at: index ? '2026-02-01' : project.updated_at, stargazers_count: 99 }));
    for (const [key, entry] of h.entries) if (key.includes('getRepos-success-v3')) entry.isStale = true;
    await h.run((data) => data.getRepos('octocat'));
    await h.run((data) => data.getOwnerProjectSecondaryData());
    assert.equal(batchCalls, 1);
});

test('large project lists bound active agent batches independently of repository workers', async () => {
    let active = 0;
    let peak = 0;
    let calls = 0;
    const repositories = Array.from({ length: 45 }, (_, index) => ({ ...repo, name: `repo${index}`, full_name: `octocat/repo${index}` }));
    const h = await harness((url, options) => projectResponse(url, options, repositories, async (body) => {
        calls++;
        peak = Math.max(peak, ++active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active--;
        return batchResult(body);
    }), { GITHUB_USERNAME: 'octocat' });
    await h.run((data) => data.getOwnerProjectSecondaryData());
    assert.equal(calls, 5);
    assert.ok(peak <= 2, `Expected at most two active batches, got ${peak}`);
});

test('Dependabot counts include all open-alert cursor pages with server-side filtering', async () => {
    const urls = [];
    const h = await harness((url) => {
        urls.push(url);
        const parsed = new URL(url);
        assert.equal(parsed.searchParams.get('state'), 'open');
        assert.equal(parsed.searchParams.get('per_page'), '100');
        assert.equal(parsed.searchParams.has('page'), false);
        if (parsed.searchParams.has('after')) {
            assert.equal(parsed.searchParams.get('after'), 'cursor-two');
            return json([{ state: 'open', security_advisory: { severity: 'critical' } }]);
        }
        return json([{ state: 'open', security_advisory: { severity: 'high' } }], {
            headers: { link: '<https://api.github.com/repos/octocat/demo/dependabot/alerts?state=open&per_page=100&after=cursor-two>; rel="next"' },
        });
    });
    const alerts = await h.run((data) => data.getDependabotAlerts('octocat', 'demo'));
    assert.equal(alerts.high, 1);
    assert.equal(alerts.critical, 1);
    assert.equal(urls.length, 2);
});

test('a failed later Dependabot page cannot cache a partial alert total', async () => {
    const h = await harness((url) => new URL(url).searchParams.has('after')
        ? json({}, { status: 502 })
        : json([{ state: 'open', security_advisory: { severity: 'high' } }], {
            headers: { link: '<https://api.github.com/repos/octocat/demo/dependabot/alerts?after=next>; rel="next"' },
        }));
    await assert.rejects(h.run((data) => data.getDependabotAlerts('octocat', 'demo')));
    assert.equal(h.entries.size, 0);
});

test('unexpected pagination targets and repeated cursors are rejected without caching', async () => {
    for (const target of [
        'https://example.test/stolen',
        'https://api.github.com/users/octocat/repos?per_page=100',
        'http://api.github.com/user/1/repos?page=2',
        'https://user:password@api.github.com/user/1/repos?page=2',
        'https://api.github.com/user/1/events?page=2',
        'https://api.github.com/user/1/events/public?page=2',
        'https://api.github.com/user/not-a-number/repos?page=2',
        'https://api.github.com/users/another-user/repos?page=2',
    ]) {
        let calls = 0;
        const h = await harness(() => {
            calls++;
            return json([repo], { headers: { link: `<${target}>; rel="next"` } });
        });
        await assert.rejects(h.run((data) => data.getRepos('octocat')));
        assert.equal(calls, 1);
        assert.equal(h.entries.size, 0);
    }
});

test('repository pagination follows numeric-user aliases and keeps the canonical path', async () => {
    const urls = [];
    const h = await harness((url) => {
        urls.push(url);
        const page = Number(new URL(url).searchParams.get('page') || 1);
        const count = page === 3 ? 1 : 100;
        const repositories = Array.from({ length: count }, (_, index) => ({ ...repo, name: `repo-${(page - 1) * 100 + index}` }));
        return json(repositories, page < 3 ? {
            headers: { link: `<https://api.github.com/user/583231/repos?per_page=100&page=${page + 1}>; rel="next"` },
        } : undefined);
    });
    const repositories = await h.run((data) => data.getRepos('octocat'));
    assert.equal(repositories.length, 201);
    assert.deepEqual(urls, [
        'https://api.github.com/users/octocat/repos?per_page=100',
        'https://api.github.com/user/583231/repos?per_page=100&page=2',
        'https://api.github.com/user/583231/repos?per_page=100&page=3',
    ]);
    await h.run((data) => data.getRepos('octocat'));
    assert.equal(urls.length, 3);
});

test('canonical user pagination cannot switch to a different numeric user', async () => {
    let calls = 0;
    const h = await harness(() => {
        const userId = ++calls === 1 ? '583231' : '1';
        return json([repo], { headers: { link: `<https://api.github.com/user/${userId}/repos?page=2>; rel="next"` } });
    });
    await assert.rejects(h.run((data) => data.getRepos('octocat')), /unexpected pagination target/);
    assert.equal(calls, 2);
    assert.equal(h.entries.size, 0);
});

test('expired authenticated profile data revalidates with ETag and keeps its body after 304', async () => {
    let calls = 0;
    const h = await harness((url, options) => {
        calls++;
        if (calls === 1) return json({ id: 1, login: 'octocat' }, { headers: { etag: '"profile-v1"' } });
        assert.equal(new Headers(options.headers).get('if-none-match'), '"profile-v1"');
        return new Response(null, { status: 304, headers: { etag: '"profile-v1"' } });
    });
    await h.run((data) => data.getUser('octocat'));
    [...h.entries.values()][0].isStale = true;
    await h.run((data) => data.getUser('octocat'));
    assert.equal((await h.run((data) => data.getUser('octocat'))).id, 1);
    assert.equal(calls, 2);
});

test('secondary snapshots distinguish transient failures from expected inaccessible metrics', async () => {
    for (const status of [403, 429, 502]) {
        const h = await harness((url, options) => {
            if (url.includes('/traffic/views')) return json({ message: status === 403 ? 'Resource not accessible' : 'Temporary failure' }, { status });
            return projectResponse(url, options, [repo], batchResult);
        }, { GITHUB_USERNAME: 'octocat' });
        const snapshot = await h.run((data) => data.getOwnerProjectSecondaryData());
        assert.equal(snapshot.complete, status === 403);
        assert.equal(snapshot.repositories['octocat/demo'].ownerMetrics.views, null);
    }
});

test('Vercel permission failures allow complete snapshots while transient failures do not', async () => {
    for (const status of [401, 403, 429, 502]) {
        const h = await harness((url, options) => {
            if (new URL(url).hostname === 'api.vercel.com') return json({ error: { code: 'unavailable' } }, { status });
            return projectResponse(url, options, [repo], (body) => json({ data: Object.fromEntries(
                Object.keys(body.variables).map((key) => [key, { issueCount: 4 }]),
            ) }));
        }, { GITHUB_USERNAME: 'octocat', VC_TOKEN: 'test-vercel-token' });
        await assert.rejects(h.run((data) => data.getVercelProjects()), (error) => error.status === status);
        const snapshot = await h.run((data) => data.getOwnerProjectSecondaryData());
        assert.equal(snapshot.complete, status === 401 || status === 403);
        assert.equal(snapshot.repositories['octocat/demo'].vercel, null);
        assert.equal(snapshot.repositories['octocat/demo'].ownerMetrics.copilotPRCount, 4);
    }
});

test('changing loader implementation invalidates the persistent cache despite single-flight wrappers', async () => {
    const env = { GH_TOKEN: 'same-credential-for-loader-version-test' };
    const first = await harness(() => json({ id: 1 }), env);
    await first.run((data) => data.getUser('octocat'));
    const updatedSource = source.replace("console.log('Fetching user data for', username);", "console.log('Loading updated user profile', username);");
    assert.notEqual(updatedSource, source);
    let loads = 0;
    const updated = await harness(() => { loads++; return json({ id: 2 }); }, env, updatedSource);
    for (const [key, entry] of first.entries) updated.entries.set(key, entry);
    assert.equal((await updated.run((data) => data.getUser('octocat'))).id, 2);
    assert.equal(loads, 1);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
import { isValidGitHubUsername } from '../app/user/_lib/username.mjs';

const source = await readFile(new URL('../app/api/users/[username]/route.js', import.meta.url), 'utf8');
async function route(getUser) {
    const context = vm.createContext({ Response });
    const module = new vm.SourceTextModule(source, { context });
    await module.link((specifier) => {
        const values = specifier.endsWith('/data') ? { getUser } : { isValidGitHubUsername };
        return new vm.SyntheticModule(Object.keys(values), function () {
            for (const [key, value] of Object.entries(values)) this.setExport(key, value);
        }, { context });
    });
    await module.evaluate();
    return module.namespace;
}

function lookup({ GET }, username) {
    const request = new Request(`https://example.test/api/users/${username}`);
    return GET(request, { params: Promise.resolve({ username }) });
}

test('lookup endpoint uses the shared profile service and exposes only its ID', async () => {
    const api = await route(async (username) => {
        assert.equal(username, 'Octocat');
        return { id: 1, login: 'octocat', email: 'not-returned@example.test' };
    });
    const res = await lookup(api, 'Octocat');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: 1 });
    assert.equal(res.headers.get('cache-control'), 'public, s-maxage=3600, stale-while-revalidate=86400');
});

test('only genuine absence becomes a briefly cacheable 404', async () => {
    const api = await route(async () => null);
    const res = await lookup(api, 'missing');
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'public, s-maxage=60');
});

test('throttling and outages are uncached and propagate retry hints', async () => {
    for (const status of [429, 503, 502]) {
        const api = await route(async () => { throw Object.assign(new Error('upstream'), { status, retryAfter: 30 }); });
        const res = await lookup(api, 'octocat');
        assert.equal(res.status, status);
        assert.equal(res.headers.get('cache-control'), 'no-store');
        assert.equal(res.headers.get('retry-after'), '30');
    }
});

test('invalid inputs and unsupported methods never perform a lookup', async () => {
    const api = await route(async () => { throw new Error('must not run'); });
    const invalid = await lookup(api, 'bad--user');
    assert.equal(invalid.status, 400);
    assert.equal(invalid.headers.get('cache-control'), 'no-store');
    const unsupported = api.POST();
    assert.equal(unsupported.status, 405);
    assert.equal(unsupported.headers.get('allow'), 'GET, HEAD');
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
	formatLlmsTxt,
	personJsonLd,
	portfolioPages,
	siteOrigin,
} from "./portfolio-discovery.mjs";

const origin = "https://portfolio.example";
const profile = { origin, username: "octocat", name: "The Octocat" };

test("absolute links prefer the configured origin, then production, deployment, and local URLs", () => {
	const deployment = { VERCEL_URL: "preview.example" };
	const production = { ...deployment, VERCEL_PROJECT_PRODUCTION_URL: "main.example" };
	assert.equal(siteOrigin({ ...production, SITE_URL: origin + "/" }), origin);
	assert.equal(siteOrigin(production), "https://main.example");
	assert.equal(siteOrigin(deployment), "https://preview.example");
	assert.equal(siteOrigin({ PORT: "3010" }), "http://localhost:3010");
	assert.equal(siteOrigin({}), "http://localhost:3000");
	assert.throws(() => siteOrigin({ SITE_URL: "https://user:pass@portfolio.example" }));
	assert.throws(() => siteOrigin({ SITE_URL: "file:///tmp/site" }));
});

test("the sitemap and llms.txt share only enabled portfolio pages", () => {
	for (const showAiUsage of [false, true]) {
		const paths = ["/", "/projects", "/contact"];
		if (showAiUsage) paths.push("/ai-usage");
		const pages = portfolioPages(origin, showAiUsage);
		assert.deepEqual(pages.map(({ url }) => url), paths.map((path) => origin + path));
		const text = formatLlmsTxt({ ...profile, showAiUsage, projects: [] });
		for (const { name, url } of pages) assert.ok(text.includes(`- [${name}](${url})`));
		assert.equal(text.includes("/ai-usage"), showAiUsage);
	}
});

test("Person JSON-LD preserves profile text without allowing a closing script tag", () => {
	const bio = "Maker </script><script>alert(1)</script>";
	const avatar = "https://avatars.githubusercontent.com/u/1";
	const json = personJsonLd({ ...profile, bio, avatar });
	assert.ok(!json.includes("<"));
	const person = JSON.parse(json);
	assert.equal(person["@type"], "Person");
	assert.equal(person.name, profile.name);
	assert.equal(person.alternateName, profile.username);
	assert.equal(person.url, origin + "/");
	assert.deepEqual(person.sameAs, ["https://github.com/octocat"]);
	assert.equal(person.subjectOf.url, origin + "/projects");
	assert.equal(person.description, bio);
	assert.equal(person.image, avatar);
});

test("fallback profile and discovery links work without GitHub data", () => {
	const owner = { origin, username: "octocat" };
	const person = JSON.parse(personJsonLd(owner));
	assert.equal(person.name, "octocat");
	assert.ok(!("image" in person || "description" in person));
	const text = formatLlmsTxt({ ...owner, projects: [] });
	assert.match(text, /^# octocat /);
	assert.ok(text.includes("[GitHub profile](https://github.com/octocat)"));
	assert.ok(text.includes("[Contact](https://portfolio.example/contact)"));
	assert.doesNotMatch(text, /Selected projects|Languages|undefined|null/);
});

test("llms.txt limits projects in portfolio order and keeps GitHub text on one line", () => {
	const projects = Array.from({ length: 7 }, (_, index) => ({
		name: `repo-${index}`,
		language: index === 6 ? "Rust" : "JavaScript",
		description: index ? "" : "An example\n## Extra\n[link](https://example.org)",
	}));
	const text = formatLlmsTxt({ ...profile, bio: "Makes\nthings", projects });
	assert.ok(text.startsWith("# The Octocat — GitHub portfolio\n\n> Makes things\n"));
	assert.ok(text.includes("Languages used in selected projects: JavaScript."));
	assert.ok(text.includes("An example ## Extra \\[link\\](https://example.org)"));
	assert.deepEqual([...text.matchAll(/\(https:\/\/github.com\/octocat\/(repo-\d)\)/g)].map((match) => match[1]),
		projects.slice(0, 6).map(({ name }) => name));
	assert.doesNotMatch(text, /Rust|repo-6|^## Extra/m);
});

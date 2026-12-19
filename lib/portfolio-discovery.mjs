export function siteOrigin(env = process.env) {
	const domain = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
	const url = new URL(
		env.SITE_URL?.trim() ||
			(domain ? `https://${domain}` : `http://localhost:${env.PORT || 3000}`),
	);
	if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
		throw new Error("SITE_URL must be an HTTP(S) URL without credentials.");
	}
	return url.origin;
}

export function portfolioPages(origin, showAiUsage) {
	return [
		{ name: "Profile", url: `${origin}/` },
		{ name: "Projects", url: `${origin}/projects` },
		{ name: "Contact", url: `${origin}/contact` },
		...(showAiUsage ? [{ name: "AI usage", url: `${origin}/ai-usage` }] : []),
	];
}

function githubUrl(username) {
	return `https://github.com/${encodeURIComponent(username)}`;
}

export function personJsonLd({ origin, username, name, bio, avatar }) {
	const person = {
		"@context": "https://schema.org",
		"@type": "Person",
		name: name || username,
		alternateName: username,
		url: `${origin}/`,
		sameAs: [githubUrl(username)],
		image: avatar || undefined,
		description: bio || undefined,
		subjectOf: {
			"@type": "CollectionPage",
			name: "Projects",
			url: `${origin}/projects`,
		},
	};
	// GitHub profile fields must never be able to close the script element.
	return JSON.stringify(person).replaceAll("<", "\\u003c");
}

function markdownText(value) {
	return (value || "").replace(/\s+/g, " ").trim().replace(/[\\`*_[\]<>]/g, "\\$&");
}

export function formatLlmsTxt({ origin, showAiUsage, username, name, bio, projects }) {
	const github = githubUrl(username);
	const selected = projects.slice(0, 6);
	const languages = [...new Set(selected.map((project) => project.language).filter(Boolean))];
	const lines = [
		`# ${markdownText(name || username)} — GitHub portfolio`,
		"",
		`> ${markdownText(bio) || `Public projects and contact information for @${username}.`}`,
		"",
	];
	if (languages.length) {
		lines.push(`Languages used in selected projects: ${languages.map(markdownText).join(", ")}.`, "");
	}
	lines.push(
		"## Portfolio",
		"",
		...portfolioPages(origin, showAiUsage).map(({ name, url }) => `- [${name}](${url})`),
		`- [GitHub profile](${github})`,
		"",
	);
	if (selected.length) {
		lines.push("## Selected projects", "");
		for (const project of selected) {
			const description = markdownText(project.description);
			const url = `${github}/${encodeURIComponent(project.name)}`;
			lines.push(`- [${markdownText(project.name)}](${url})${description ? `: ${description}` : ""}`);
		}
		lines.push("");
	}
	return lines.join("\n");
}

import data from "../../data.json";
import { formatLlmsTxt, siteOrigin } from "../../lib/portfolio-discovery.mjs";
import { isAiUsageEnabled } from "../ai-usage/data";
import { getOptionalValue, getProjectsPageData, getUser } from "../data";

export async function GET() {
	const username = process.env.GITHUB_USERNAME || data.githubUsername;
	const [user, projects] = await Promise.all([
		getOptionalValue(() => getUser(username), null, "profile"),
		getOptionalValue(() => getProjectsPageData(username), null, "projects"),
	]);

	const text = formatLlmsTxt({
		origin: siteOrigin(),
		showAiUsage: isAiUsageEnabled(),
		username,
		name: user?.name || data.displayName,
		bio: user?.bio,
		projects: projects ? [...projects.heroes, ...projects.sorted] : [],
	});
	return new Response(text, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": user && projects?.complete
				? "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
				: "no-store",
		},
	});
}

import { getUser } from "../../../data";
import { isValidGitHubUsername } from "../../../user/_lib/username";

// Keep this in the App Router so getUser has a cache context on the first request.
export async function GET(_request, { params }) {
	const { username } = await params;
	if (!isValidGitHubUsername(username)) {
		return Response.json(
			{ error: "A valid GitHub username is required." },
			{ status: 400, headers: { "Cache-Control": "no-store" } },
		);
	}

	try {
		const user = await getUser(username);
		if (!user) {
			return Response.json(
				{ error: "GitHub user not found." },
				{ status: 404, headers: { "Cache-Control": "public, s-maxage=60" } },
			);
		}
		return Response.json(
			{ id: user.id },
			{ headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
		);
	} catch (error) {
		const status = error.status === 429 || error.status === 503
			? error.status
			: error.name === "TimeoutError" ? 504 : 502;
		const headers = { "Cache-Control": "no-store" };
		if (error.retryAfter) headers["Retry-After"] = String(error.retryAfter);
		return Response.json(
			{ error: "GitHub profiles are temporarily unavailable." },
			{ status, headers },
		);
	}
}

function methodNotAllowed() {
	return Response.json(
		{ error: "Method not allowed." },
		{ status: 405, headers: { Allow: "GET, HEAD", "Cache-Control": "no-store" } },
	);
}

export {
	methodNotAllowed as POST,
	methodNotAllowed as PUT,
	methodNotAllowed as DELETE,
	methodNotAllowed as PATCH,
	methodNotAllowed as OPTIONS,
};

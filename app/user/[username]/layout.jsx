import { isValidGitHubUsername } from "../_lib/username";

export async function generateMetadata({ params }) {
	const { username } = await params;
	if (!isValidGitHubUsername(username)) return {};

	return {
		title: { absolute: `@${username} · Portfolio preview` },
		description: `Preview ${username}'s public GitHub profile and projects.`,
	};
}

export default function PreviewLayout({ children }) {
	return children;
}

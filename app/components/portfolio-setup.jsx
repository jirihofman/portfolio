import { GoArrowUpRight } from "react-icons/go";

export function PortfolioSetup({ username }) {
	const setupUrl = process.env.TEMPLATE_SETUP_URL;
	if (!setupUrl) return null;

	return (
		<div className="mt-6 flex flex-col items-center gap-3 text-center">
			{username && (
				<p className="max-w-full wrap-anywhere text-sm text-zinc-400">
					Previewing <strong className="text-zinc-200">@{username}</strong>.{" "}
					Set <code>githubUsername</code> to <code>{username}</code> in your copy.
				</p>
			)}
			<a
				href={setupUrl}
				className="inline-flex items-center gap-2 rounded-full bg-zinc-100 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
			>
				Create my portfolio <GoArrowUpRight aria-hidden="true" />
			</a>
		</div>
	);
}

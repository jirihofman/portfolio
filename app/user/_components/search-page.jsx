import Link from "next/link";
import { GoArrowLeft } from "react-icons/go";
import UserSearch from "../../components/search-input";
import { createUserPath } from "../_lib/username";

export function SearchPage({ initialUsername = "", isCustomUser = false }) {
	const backHref = isCustomUser
		? createUserPath(initialUsername) || "/"
		: "/";

	return (
		<main className="flex min-h-svh flex-col items-center bg-linear-to-tl from-black via-zinc-600/20 to-black">
			<div className="container mx-auto p-6">
				<Link
					href={backHref}
					className="inline-flex items-center gap-2 text-sm text-zinc-300 hover:text-white"
				>
					<GoArrowLeft className="size-5" aria-hidden="true" />
					{isCustomUser ? "Back to preview" : "Back to portfolio"}
				</Link>
			</div>
			<div className="my-auto w-full max-w-lg px-6 pt-8 pb-24 animate-fade-in">
				<h1 className="text-balance font-display text-4xl text-white sm:text-5xl">
					Preview a GitHub profile
				</h1>
				<p className="mt-3 mb-8 text-zinc-400">
					See how a public profile and its projects would look here.
					Previewing doesn’t create a site or change your profile.
				</p>
				<UserSearch user={initialUsername} />
			</div>
		</main>
	);
}

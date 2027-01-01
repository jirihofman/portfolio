import { ModelPreference } from "../../components/model-preference";
import { isAiUsageEnabled } from "../../ai-usage/data";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import data from "../../../data.json";
import { personJsonLd, siteOrigin } from "../../../lib/portfolio-discovery.mjs";
import LoadingIndicator from "../../components/loading-indicator";
import { PortfolioSetup } from "../../components/portfolio-setup";
import { ProfileOrganizations } from "../../components/orgs";
import {
	CopilotActivity,
	RecentActivity,
} from "../../components/recent-activity";
import { getUser, getOptionalValue } from "../../data";
import { createUserPath } from "../_lib/username";

const navigation = [
	{ name: "Projects", suffix: "/projects" },
	{ name: "Contact", suffix: "/contact" },
];

async function UserIcon({ promise, fallbackName, fallbackAvatar }) {
	const user = (await promise) || {};
	const avatar = user.avatar_url || fallbackAvatar;
	if (!avatar) return null;

	return (
		<Image
			alt={`${user.name || fallbackName}'s GitHub avatar`}
			width={100}
			height={100}
			src={avatar}
			className="shrink-0 rounded-full"
		/>
	);
}

async function UserText({ promise, fallbackName, ownerUsername }) {
	const user = (await promise) || {};
	const name = user.name || fallbackName;

	return (
		<>
			{ownerUsername && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: personJsonLd({
							origin: siteOrigin(),
							username: ownerUsername,
							name,
							bio: user.bio,
							avatar: user.avatar_url || data.avatarUrl,
						}),
					}}
				/>
			)}
			<p>Hi, my name is {name}. {user.bio}</p>
		</>
	);
}

export function LandingPage({ username, isCustomUser = false, user }) {
	const userPromise = user ? Promise.resolve(user) : getOptionalValue(() => getUser(username), {}, 'profile');
	const userPath = isCustomUser ? createUserPath(username) : null;
	const fallbackName = isCustomUser ? username : data.displayName || username;
	const fallbackAvatar = isCustomUser
		? `https://github.com/${encodeURIComponent(username)}.png`
		: data.avatarUrl;

	return (
		<main className="flex min-h-screen flex-col items-center justify-center overflow-x-clip bg-linear-to-tl from-black via-zinc-600/20 to-black">
			<nav className="my-10 flex flex-wrap items-center justify-center gap-4 px-4 animate-fade-in sm:my-16">
				{[
					...navigation,
					...(!isCustomUser && isAiUsageEnabled()
						? [{ name: "AI usage", suffix: "/ai-usage" }]
						: []),
				].map((item) => (
					<Link
						key={item.suffix}
						href={userPath ? `${userPath}${item.suffix}` : item.suffix}
						className="text-lg duration-200 text-zinc-400 hover:text-white"
					>
						<span className="inline-flex items-center">
							{item.name} <LoadingIndicator />
						</span>
					</Link>
				))}
				<Link
					href={isCustomUser ? "/" : "/search"}
					className="rounded-full border border-zinc-600 px-4 py-2 text-sm text-zinc-200 transition-colors hover:border-zinc-300 hover:text-white"
				>
					{isCustomUser ? "Exit preview" : "Preview my GitHub profile"}
				</Link>
			</nav>
			<div className="hidden w-screen h-px animate-glow md:block animate-fade-left bg-linear-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />

			<h1 className="flex max-w-full flex-wrap items-center justify-center gap-4 p-5 text-center font-display text-[clamp(2.25rem,9vw,8rem)] leading-tight text-white text-edge-outline animate-title">
				<span className="max-w-full wrap-anywhere">{username}</span>
				<Suspense fallback={null}>
					<UserIcon
						promise={userPromise}
						fallbackName={fallbackName}
						fallbackAvatar={fallbackAvatar}
					/>
				</Suspense>
			</h1>

			<div className="hidden w-screen h-px animate-glow md:block animate-fade-right bg-linear-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />
			<div className="my-10 max-w-3xl px-5 text-center text-lg text-zinc-400 wrap-anywhere animate-fade-in sm:my-16">
				<div className="w-full min-h-28">
					<Suspense fallback={<p>Loading profile...</p>}>
						<UserText
							promise={userPromise}
							fallbackName={fallbackName}
							ownerUsername={isCustomUser ? undefined : username}
						/>
					</Suspense>
					<Suspense fallback={null}>
						<ProfileOrganizations username={username} />
					</Suspense>
					<Suspense fallback={null}>
						<RecentActivity username={username} />
					</Suspense>
					<Suspense fallback={null}>
						<CopilotActivity username={username} ownerPage={!isCustomUser} />
					</Suspense>
					{!isCustomUser && isAiUsageEnabled() && (
						<Suspense fallback={null}>
							<ModelPreference />
						</Suspense>
					)}
				</div>
				<PortfolioSetup username={isCustomUser ? username : undefined} />
			</div>
		</main>
	);
}

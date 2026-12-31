"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GoArrowRight, GoSearch } from "react-icons/go";
import { PortfolioSetup } from "./portfolio-setup";
import {
	createUserPath,
	isValidGitHubUsername,
} from "../user/_lib/username";

const UserSearch = ({ user = "" }) => {
	const [username, setUsername] = useState(user);
	const [resolvedUsername, setResolvedUsername] = useState("");
	const [status, setStatus] = useState("idle");
	const [loading, setLoading] = useState(false);
	const activeSearch = useRef(null);

	useEffect(
		() => () => {
			activeSearch.current?.abort();
		},
		[],
	);

	const handleUsernameChange = (event) => {
		activeSearch.current?.abort();
		activeSearch.current = null;
		setUsername(event.target.value);
		setResolvedUsername("");
		setStatus("idle");
		setLoading(false);
	};

	const handleSearch = async (event) => {
		event.preventDefault();
		if (loading) return;
		const candidate = username.trim();

		if (!isValidGitHubUsername(candidate)) {
			setResolvedUsername("");
			setStatus("invalid");
			return;
		}

		activeSearch.current?.abort();
		const controller = new AbortController();
		activeSearch.current = controller;
		setUsername(candidate);
		setLoading(true);
		setResolvedUsername("");
		setStatus("idle");

		try {
			const response = await fetch(
				`/api/users/${encodeURIComponent(candidate)}`,
				{ signal: controller.signal },
			);
			if (!response.ok && response.status !== 404) throw new Error("Profile lookup unavailable");
			const userData = response.ok ? await response.json() : null;
			if (activeSearch.current !== controller || controller.signal.aborted) return;
			const found = Boolean(userData?.id);

			setResolvedUsername(found ? candidate : "");
			setStatus(found ? "found" : "not-found");
		} catch (error) {
			if (!controller.signal.aborted) {
				setResolvedUsername("");
				setStatus("unavailable");
			}
		} finally {
			if (activeSearch.current === controller) {
				activeSearch.current = null;
				setLoading(false);
			}
		}
	};

	const previewHref =
		status === "found" ? createUserPath(resolvedUsername) : null;

	return (
		<form onSubmit={handleSearch}>
			<label
				className="mb-2 block text-sm font-medium text-zinc-200"
				htmlFor="username"
			>
				GitHub username
			</label>
			<div className="flex justify-end items-center relative">
				<input
					id="username"
					placeholder="e.g. octocat"
					type="text"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					aria-describedby="search-result"
					aria-invalid={status === "invalid"}
					className="w-full rounded-xl border border-zinc-500 bg-zinc-900 p-4 pe-16 text-white placeholder-zinc-400 focus:outline-2 focus:outline-offset-2 focus:outline-zinc-300"
					value={username}
					onChange={handleUsernameChange}
				/>
				<button
					type="submit"
					disabled={loading}
					className="absolute right-2 grid size-11 cursor-pointer place-items-center rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white disabled:cursor-wait"
					aria-label="Search GitHub users"
				>
					<GoSearch size={20} aria-hidden="true" />
				</button>
			</div>

			<div id="search-result" className="mt-4 min-h-8 wrap-anywhere text-sm text-zinc-400" aria-live="polite" aria-atomic="true">
				{loading ? (
					"Searching GitHub…"
				) : previewHref ? (
					<>
						<Link
							href={previewHref}
							className="flex items-center justify-between gap-4 rounded-xl border border-zinc-700 px-4 py-3 text-base text-zinc-100 transition-colors hover:border-zinc-400"
						>
							<span>Preview <strong>@{resolvedUsername}</strong></span>
							<GoArrowRight aria-hidden="true" className="size-5 shrink-0" />
						</Link>
						<PortfolioSetup />
					</>
				) : status === "invalid" ? (
					<span className="text-red-400">
						Enter a valid GitHub username without @ or a profile URL.
					</span>
				) : status === "unavailable" ? (
					"GitHub profiles are temporarily unavailable. Try again shortly."
				) : status === "not-found" ? (
					<span className="text-red-400">
						We couldn’t find <strong>@{username}</strong>. Check the spelling and try again.
					</span>
				) : (
					"Use the username without @ and press Enter to search."
				)}
			</div>
		</form>
	);
};

export default UserSearch;

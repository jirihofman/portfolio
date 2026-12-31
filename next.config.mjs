import data from "./data.json" with { type: "json" };
import { isValidGitHubUsername } from "./app/user/_lib/username.mjs";

const { PORTFOLIO_USERNAME, TEMPLATE_SETUP_URL } = process.env;
const githubUsername = PORTFOLIO_USERNAME ?? data.githubUsername;
if (!isValidGitHubUsername(githubUsername)) {
    const field = PORTFOLIO_USERNAME === undefined ? "data.json githubUsername" : "PORTFOLIO_USERNAME";
    throw new Error(`Invalid ${field}. Use a GitHub username without @ or a profile URL.`);
}

const setupUrl = URL.parse(TEMPLATE_SETUP_URL || "");
if (TEMPLATE_SETUP_URL && (!setupUrl || !["http:", "https:"].includes(setupUrl.protocol)
    || setupUrl.username || setupUrl.password)) {
    throw new Error("TEMPLATE_SETUP_URL must be a public HTTP(S) URL without credentials.");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
    pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
    experimental: {
        // Caching all page.jsx files on the client for 5 minutes.
        // Resulting in immediate navigation and no loading time.
        staleTimes: {
            dynamic: 300,
            static: 300
        }
    },
    env: {
        // Public build settings shared by the static home page and dynamic previews.
        GITHUB_USERNAME: githubUsername,
        TEMPLATE_SETUP_URL: setupUrl?.href ?? "",
    },
    images: {
        remotePatterns: [
            { protocol: 'https', hostname: '**.githubusercontent.com' },
            { protocol: 'https', hostname: '**.github.com' }
        ],
    },
    async headers() {
        const publicAssetCache = {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
        };

        return [
            {
                source: "/favicon.ico",
                headers: [publicAssetCache],
            },
            {
                source: "/:asset*.svg",
                headers: [publicAssetCache],
            },
        ];
    },
};

export default (nextConfig);

import { portfolioPages, siteOrigin } from "../lib/portfolio-discovery.mjs";
import { isAiUsageEnabled } from "./ai-usage/data";

/** @returns {import("next").MetadataRoute.Sitemap} */
export default function sitemap() {
	return portfolioPages(siteOrigin(), isAiUsageEnabled()).map(({ url }) => ({ url }));
}

import { siteOrigin } from "../lib/portfolio-discovery.mjs";

/** @returns {import("next").MetadataRoute.Robots} */
export default function robots() {
	return {
		rules: {
			userAgent: "*",
			allow: "/",
			disallow: ["/api/", "/user/"],
		},
		sitemap: `${siteOrigin()}/sitemap.xml`,
	};
}

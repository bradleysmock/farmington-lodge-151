// Builds the site into dist/: index.html from template.html + content/site.json, robots.txt and sitemap.xml.
// No dependencies; run with `node build.mjs`. The modules in lib/ do the work and are tested by `node --test`.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { render } from "./lib/template.mjs";
import { upcomingEvents } from "./lib/events.mjs";
import { structuredData, absoluteUrl } from "./lib/structured-data.mjs";

// The one public address of the site. Canonical link, robots.txt, sitemap and structured data all use it.
const SITE_URL = "https://farmingtonmasoniclodge.org/";

// Date of the last commit, so the sitemap's lastmod changes only when the site does.
function lastModified() {
  try {
    return execSync("git log -1 --format=%cs", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const robotsTxt = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`;

const sitemapXml = (lastmod) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>
</urlset>
`;

const content = JSON.parse(readFileSync("content/site.json", "utf8"));
const upcoming = upcomingEvents(content.events);
const ctx = {
  ...content,
  upcoming,
  site: {
    url: SITE_URL,
    image: absoluteUrl(SITE_URL, content.hero?.photo) ?? "",
    jsonld: structuredData(SITE_URL, content, upcoming),
  },
};

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", render(readFileSync("template.html", "utf8"), ctx));
writeFileSync("dist/robots.txt", robotsTxt());
writeFileSync("dist/sitemap.xml", sitemapXml(lastModified()));
if (existsSync("media")) cpSync("media", "dist/media", { recursive: true });
// Files served as-is from the site root, such as a search-engine verification file.
if (existsSync("static")) cpSync("static", "dist", { recursive: true });
console.log(`Built dist/ (${upcoming.length} upcoming event${upcoming.length === 1 ? "" : "s"})`);

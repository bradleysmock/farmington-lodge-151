// Renders template.html + content/site.json into dist/, along with robots.txt and sitemap.xml.
// No dependencies; run with `node build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// The one public address of the site. Canonical link, robots.txt and sitemap all use it.
const SITE_URL = "https://farmingtonmasoniclodge.org/";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const get = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);

// {{img path css-class}} -> <img> when a photo is set, otherwise the dashed placeholder box
const img = (src, cls) =>
  src ? `<img class="${cls}" src="${esc(src.replace(/^\//, ""))}" alt="" loading="lazy" style="aspect-ratio:4/3;object-fit:cover;width:100%">`
      : `<div class="${cls}"></div>`;

function render(tpl, ctx) {
  tpl = tpl.replace(/\{\{#each ([^\s}]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_, key, body) =>
    (get(ctx, key) ?? []).map((item) => render(body, item)).join(""));
  tpl = tpl.replace(/\{\{img ([^\s}]+) ([^\s}]+)\}\}/g, (_, key, cls) => img(get(ctx, key), cls));
  return tpl.replace(/\{\{(\S+?)\}\}/g, (_, key) => esc(get(ctx, key)));
}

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
const ctx = { ...content, site: { url: SITE_URL } };

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", render(readFileSync("template.html", "utf8"), ctx));
writeFileSync("dist/robots.txt", robotsTxt());
writeFileSync("dist/sitemap.xml", sitemapXml(lastModified()));
if (existsSync("media")) cpSync("media", "dist/media", { recursive: true });
// Files served as-is from the site root, such as a search-engine verification file.
if (existsSync("static")) cpSync("static", "dist", { recursive: true });
console.log("Built dist/index.html, robots.txt, sitemap.xml");

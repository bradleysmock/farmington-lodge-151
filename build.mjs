// Renders template.html + content/site.json into dist/, along with robots.txt and sitemap.xml.
// No dependencies; run with `node build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// The one public address of the site. Canonical link, robots.txt and sitemap all use it.
const SITE_URL = "https://farmingtonmasoniclodge.org/";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const get = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);

// {{img path css-class [alt-path]}} -> <img> when a photo is set, otherwise the dashed placeholder box
const img = (src, cls, alt) =>
  src ? `<img class="${cls}" src="${esc(src.replace(/^\//, ""))}" alt="${esc(alt)}" loading="lazy" style="aspect-ratio:4/3;object-fit:cover;width:100%">`
      : `<div class="${cls}"></div>`;

function render(tpl, ctx) {
  tpl = tpl.replace(/\{\{#each ([^\s}]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_, key, body) =>
    (get(ctx, key) ?? []).map((item) => render(body, item)).join(""));
  tpl = tpl.replace(/\{\{img ([^\s}]+) ([^\s}]+)(?: ([^\s}]+))?\}\}/g, (_, key, cls, alt) =>
    img(get(ctx, key), cls, alt && get(ctx, alt)));
  // {{{path}}} inserts a value unescaped: only for markup the build itself produces.
  tpl = tpl.replace(/\{\{\{(\S+?)\}\}\}/g, (_, key) => String(get(ctx, key) ?? ""));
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

// Absolute URL for a media path such as "/media/photo.jpg".
const absoluteUrl = (path) => (path ? new URL(path.replace(/^\//, ""), SITE_URL).href : "");

// "Farmington, Michigan 48336" -> locality, region and postal code; falls back to the whole string as locality.
function postalAddress({ street, city } = {}) {
  const m = /^(.+?),\s*(.+?)\s+(\d{5}(?:-\d{4})?)$/.exec(city ?? "");
  return {
    "@type": "PostalAddress",
    streetAddress: street,
    ...(m ? { addressLocality: m[1], addressRegion: m[2], postalCode: m[3] } : { addressLocality: city }),
    addressCountry: "US",
  };
}

// schema.org description of the lodge, so search engines can tell it apart from other Farmington lodges.
function organizationJsonLd(content) {
  const address = postalAddress(content.address);
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}#lodge`,
    name: "Farmington Lodge No. 151, F. & A. M.",
    alternateName: ["Farmington Masonic Lodge No. 151", "Farmington Masonic Lodge", "Farmington Lodge No. 151"],
    url: SITE_URL,
    logo: `${SITE_URL}favicon.svg`,
    image: absoluteUrl(content.hero?.photo) || undefined,
    description: content.seo?.description,
    foundingDate: "1865",
    address,
    location: { "@type": "Place", name: "Farmington Masonic Temple", address },
    areaServed: ["Farmington, Michigan", "Farmington Hills, Michigan"],
    memberOf: { "@type": "Organization", name: "Grand Lodge of Michigan, F. & A. M.", url: "https://michiganmasons.org" },
  };
  // "<" is escaped so no value can close the surrounding <script> element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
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
const ctx = {
  ...content,
  site: { url: SITE_URL, image: absoluteUrl(content.hero?.photo), jsonld: organizationJsonLd(content) },
};

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", render(readFileSync("template.html", "utf8"), ctx));
writeFileSync("dist/robots.txt", robotsTxt());
writeFileSync("dist/sitemap.xml", sitemapXml(lastModified()));
if (existsSync("media")) cpSync("media", "dist/media", { recursive: true });
// Files served as-is from the site root, such as a search-engine verification file.
if (existsSync("static")) cpSync("static", "dist", { recursive: true });
console.log("Built dist/index.html, robots.txt, sitemap.xml");

// schema.org JSON-LD for the homepage: the lodge, the website and its upcoming events, as one @graph.

// "Farmington, Michigan 48336" -> locality, region and postal code; falls back to the whole string as locality.
export function postalAddress({ street, city } = {}) {
  const m = /^(.+?),\s*(.+?)\s+(\d{5}(?:-\d{4})?)$/.exec(city ?? "");
  return {
    "@type": "PostalAddress",
    streetAddress: street,
    ...(m ? { addressLocality: m[1], addressRegion: m[2], postalCode: m[3] } : { addressLocality: city }),
    addressCountry: "US",
  };
}

// Absolute URL for a media path such as "/media/photo.jpg".
export const absoluteUrl = (siteUrl, path) => (path ? new URL(path.replace(/^\//, ""), siteUrl).href : undefined);

function organization(siteUrl, content, temple) {
  return {
    "@type": "Organization",
    "@id": `${siteUrl}#lodge`,
    name: "Farmington Lodge No. 151, F. & A. M.",
    alternateName: ["Farmington Masonic Lodge No. 151", "Farmington Masonic Lodge", "Farmington Lodge No. 151"],
    url: siteUrl,
    logo: `${siteUrl}favicon.svg`,
    image: absoluteUrl(siteUrl, content.hero?.photo),
    description: content.seo?.description,
    foundingDate: "1865",
    address: temple.address,
    location: temple,
    areaServed: ["Farmington, Michigan", "Farmington Hills, Michigan"],
    memberOf: { "@type": "Organization", name: "Grand Lodge of Michigan, F. & A. M.", url: "https://michiganmasons.org" },
  };
}

// Google reads the site name it shows in results from this.
const website = (siteUrl) => ({
  "@type": "WebSite",
  "@id": `${siteUrl}#website`,
  name: "Farmington Masonic Lodge No. 151",
  alternateName: ["Farmington Lodge No. 151", "farmingtonmasoniclodge.org"],
  url: siteUrl,
  inLanguage: "en-US",
  publisher: { "@id": `${siteUrl}#lodge` },
});

const event = (siteUrl, e, temple, fallbackImage) => ({
  "@type": "Event",
  name: e.title,
  description: e.text || undefined,
  startDate: e.startIso,
  endDate: e.endIso,
  eventStatus: "https://schema.org/EventScheduled",
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  location: temple,
  image: absoluteUrl(siteUrl, e.photo) ?? fallbackImage,
  organizer: { "@id": `${siteUrl}#lodge` },
  url: `${siteUrl}#events`,
});

// `events` are the prepared upcoming events from lib/events.mjs.
export function structuredData(siteUrl, content, events = []) {
  const temple = { "@type": "Place", name: "Farmington Masonic Temple", address: postalAddress(content.address) };
  const lodgeImage = absoluteUrl(siteUrl, content.hero?.photo);
  const graph = [
    organization(siteUrl, content, temple),
    website(siteUrl),
    ...events.map((e) => event(siteUrl, e, temple, lodgeImage)),
  ];
  // "<" is escaped so no value can close the surrounding <script> element.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

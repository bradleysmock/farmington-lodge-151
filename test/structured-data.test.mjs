import { test } from "node:test";
import assert from "node:assert/strict";
import { structuredData, postalAddress } from "../lib/structured-data.mjs";

const SITE = "https://example.org/";
const content = {
  seo: { description: "A lodge." },
  hero: { photo: "/media/lodge.jpg" },
  address: { street: "1 Main St", city: "Farmington, Michigan 48336" },
};

test("postalAddress splits city, state and ZIP, and keeps the whole string when it can't", () => {
  assert.deepEqual(postalAddress(content.address), {
    "@type": "PostalAddress", streetAddress: "1 Main St", addressLocality: "Farmington",
    addressRegion: "Michigan", postalCode: "48336", addressCountry: "US",
  });
  assert.equal(postalAddress({ street: "1 Main St", city: "Farmington" }).addressLocality, "Farmington");
});

test("the graph holds the lodge, the website and one Event per upcoming event", () => {
  const events = [{ title: "Breakfast", text: "Pancakes", startIso: "2027-03-13T08:00:00-05:00" }];
  const { "@graph": graph } = JSON.parse(structuredData(SITE, content, events));
  assert.deepEqual(graph.map((g) => g["@type"]), ["Organization", "WebSite", "Event"]);
  const [lodge, site, event] = graph;
  assert.equal(site.publisher["@id"], lodge["@id"]);
  assert.equal(event.organizer["@id"], lodge["@id"]);
  assert.equal(event.location.address.postalCode, "48336");
  assert.equal(event.image, "https://example.org/media/lodge.jpg");
  assert.equal(event.startDate, "2027-03-13T08:00:00-05:00");
});

test("no value can close the surrounding <script> element", () => {
  const json = structuredData(SITE, { ...content, seo: { description: "</script><b>" } });
  assert.ok(!json.includes("<"));
  assert.equal(JSON.parse(json)["@graph"][0].description, "</script><b>");
});

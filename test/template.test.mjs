import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "../lib/template.mjs";

test("escapes values and leaves {{{raw}}} alone", () => {
  assert.equal(render("{{a}}|{{{b}}}", { a: "<b>&", b: "<i>" }), "&lt;b&gt;&amp;|<i>");
});

test("#each renders items with paths relative to the item", () => {
  assert.equal(render("{{#each xs}}[{{n}}]{{/each}}", { xs: [{ n: 1 }, { n: 2 }] }), "[1][2]");
});

test("#if drops its body for missing values and empty lists", () => {
  const tpl = "a{{#if xs}}<{{#each xs}}{{n}}{{/each}}>{{/if}}b";
  assert.equal(render(tpl, { xs: [] }), "ab");
  assert.equal(render(tpl, {}), "ab");
  assert.equal(render(tpl, { xs: [{ n: 7 }] }), "a<7>b");
});

test("img falls back to a placeholder and escapes alt text", () => {
  assert.equal(render("{{img p c a}}", {}), '<div class="c"></div>');
  assert.match(render("{{img p c a}}", { p: "/media/x.jpg", a: 'A "quote"' }), /src="media\/x.jpg" alt="A &quot;quote&quot;"/);
});

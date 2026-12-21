// A deliberately small template language for template.html:
//   {{path}}                      escaped value
//   {{{path}}}                    raw value: only for markup the build itself produces
//   {{img path css-class [alt]}}  <img>, or the dashed placeholder box when no photo is set
//   {{#each path}}…{{/each}}      repeat for each item; inside, paths are relative to the item
//   {{#if path}}…{{/if}}          keep only when the value is truthy and not an empty list (no nesting)

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const get = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);

const present = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

const img = (src, cls, alt) =>
  src
    ? `<img class="${cls}" src="${esc(src.replace(/^\//, ""))}" alt="${esc(alt)}" loading="lazy" style="aspect-ratio:4/3;object-fit:cover;width:100%">`
    : `<div class="${cls}"></div>`;

export function render(tpl, ctx) {
  tpl = tpl.replace(/\{\{#each ([^\s}]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_, key, body) =>
    (get(ctx, key) ?? []).map((item) => render(body, item)).join(""));
  tpl = tpl.replace(/\{\{#if ([^\s}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, body) =>
    (present(get(ctx, key)) ? body : ""));
  tpl = tpl.replace(/\{\{img ([^\s}]+) ([^\s}]+)(?: ([^\s}]+))?\}\}/g, (_, key, cls, alt) =>
    img(get(ctx, key), cls, alt && get(ctx, alt)));
  tpl = tpl.replace(/\{\{\{(\S+?)\}\}\}/g, (_, key) => String(get(ctx, key) ?? ""));
  return tpl.replace(/\{\{(\S+?)\}\}/g, (_, key) => esc(get(ctx, key)));
}

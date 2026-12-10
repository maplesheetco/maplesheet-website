import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, pathToFileURL } from "node:url";

const DATA_FILE = fileURLToPath(new URL("./src/data.js", import.meta.url));

// Keeps the guides' full text out of the JavaScript every page downloads.
//
// src/data.js stays the one place articles are written (nothing changes for
// whoever adds a guide). When the site is built for the browser, this plugin:
//   1. removes each article's `body` and `faq` from the browser copy of
//      data.js (about a third of the site's JavaScript), and
//   2. writes them as one small file per guide, /article-content/<slug>.json,
//      which src/pages/Article.jsx loads only on that guide's page.
// The build-time page renderer (dist-ssr, used by scripts/prerender-meta.mjs)
// and `npm run dev` still see the full data.js, so every guide's HTML keeps
// its whole text for Google.
function articleContentSplit() {
  let isSsr = false;
  return {
    name: "article-content-split",
    apply: "build",
    configResolved(config) {
      isSsr = !!config.build.ssr;
    },
    async generateBundle() {
      if (isSsr) return;
      const { RESOURCES } = await import(`${pathToFileURL(DATA_FILE).href}?t=${Date.now()}`);
      for (const r of RESOURCES) {
        if (r.type !== "article" || !r.slug || (!r.body && !r.faq)) continue;
        this.emitFile({
          type: "asset",
          fileName: `article-content/${r.slug}.json`,
          source: JSON.stringify({ slug: r.slug, body: r.body ?? null, faq: r.faq ?? null }),
        });
      }
    },
    transform(code, id) {
      if (isSsr || id !== DATA_FILE) return null;
      const ast = this.parse(code);
      const decl = ast.body
        .filter((n) => n.type === "ExportNamedDeclaration" && n.declaration?.type === "VariableDeclaration")
        .flatMap((n) => n.declaration.declarations)
        .find((d) => d.id.name === "RESOURCES");
      if (!decl || decl.init?.type !== "ArrayExpression") {
        throw new Error("article-content-split: couldn't find `export const RESOURCES = [...]` in src/data.js");
      }
      const cuts = [];
      for (const item of decl.init.elements) {
        if (item?.type !== "ObjectExpression") continue;
        for (const prop of item.properties) {
          const key = prop.key?.name ?? prop.key?.value;
          if (key !== "body" && key !== "faq") continue;
          let end = prop.end;
          while (/\s/.test(code[end])) end++;
          if (code[end] === ",") end++;
          cuts.push([prop.start, end]);
        }
      }
      let out = code;
      for (const [start, end] of cuts.sort((a, b) => b[0] - a[0])) {
        out = out.slice(0, start) + out.slice(end);
      }
      return { code: out, map: null };
    },
  };
}

export default defineConfig({ plugins: [react(), articleContentSplit()] });

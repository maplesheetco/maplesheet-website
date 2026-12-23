// ─── Page titles, descriptions & sitemap — one source of truth ──
// Used in three places, so a page's title/description can never drift
// between them:
//   1. In the browser, by each page's usePageMeta() call.
//   2. At build time, by scripts/prerender-meta.mjs, which writes a copy of
//      index.html per page with that page's own title/description/preview
//      image baked in — so link previews (Facebook, Reddit, iMessage…) and
//      search engines that don't run JavaScript see the right page.
//   3. By api/sitemap.js, which builds sitemap.xml fresh on request.
// Plain JS (no JSX) on purpose: Node imports this file directly.
import { PRODUCTS, RESOURCES } from "./data.js";
import { CATALOG, cardImage } from "./trackerPages.js";
import { PROVINCES, provinceMeta, PROVINCES_HUB_META, CALC_SLUG, CALC_META, RRSP_CALC_SLUG, RRSP_CALC_META, RATE_CALC_SLUG, RATE_CALC_META, FHSA_CALC_SLUG, FHSA_CALC_META } from "./provinces.js";

export const SITE_URL = "https://www.maplesheet.ca";
export const DEFAULT_OG_IMAGE = "/og.png";

// Fixed pages. Keys are the URL path.
export const STATIC_META = {
  "/": {
    title: "MapleSheet Co. | TFSA, RRSP & FHSA Tracker Spreadsheets",
    description: "Google Sheets trackers for Canadian TFSA, RRSP, FHSA, RESP & margin accounts. Room, ACB and dividends done for you. One-time price, no subscription.",
    image: "/resources/home-banner-ultimate-tracker.jpg",
  },
  "/trackers": {
    title: "TFSA, RRSP, RESP, FHSA & Margin Trackers | MapleSheet Co.",
    description: `${PRODUCTS.length} Google Sheets trackers for TFSA, RRSP, RESP, FHSA & Margin accounts, for investors anywhere in Canada. One-time purchase, no subscription.`,
  },
  "/tools": {
    title: "Free Canadian Investment Calculators | MapleSheet Co.",
    description: "Free TFSA, RRSP, RESP, ACB, and compound growth calculators for Canadians in every province, plus a free Goal Tracker spreadsheet.",
  },
  "/resources": {
    title: "Canadian Investing Guides: TFSA, RRSP, RESP & FHSA",
    description: "Plain-English guides to TFSA vs. RRSP, RESP & CESG grants, and the FHSA — written for Canadian investors who want to stop guessing and start tracking.",
  },
  "/about": {
    title: "About MapleSheet Co. — Built by a Canadian, for Canadians",
    description: "Why MapleSheet Co. exists: investment trackers built for the CRA system from the ground up, not adapted from American spreadsheets. Meet the founder.",
  },
  "/contact": {
    title: "Contact MapleSheet Co.",
    description: "Questions about a tracker, a bug, or a bulk order? Reach MapleSheet Co. directly — real answers from a real person, no support ticket queue.",
  },
  "/disclaimer": {
    title: "Disclaimer — MapleSheet Co.",
    description: "MapleSheet Co.'s trackers and guides are educational tools, not financial, tax, or legal advice. Read this before relying on any figure for a real decision.",
  },
  "/review": {
    title: "Review your tracker | MapleSheet Co.",
    description: "Bought a MapleSheet tracker? Tell us how it's working for you. Honest reviews from real buyers help other Canadian investors choose.",
    noindex: true,
  },
  "/privacy": {
    title: "Privacy Policy — MapleSheet Co.",
    description: "What information MapleSheet Co. collects when you buy a tracker or contact us, how it's used, who it's shared with, and your rights under Canadian privacy law.",
  },
};

export const NOT_FOUND_META = {
  title: "Page not found | MapleSheet Co.",
  description: "This page doesn't exist. Browse MapleSheet Co.'s Canadian investment trackers or free guides instead.",
};

// Google shows roughly 155-160 characters. Cut longer text at the last whole
// word and add "…", instead of chopping mid-word ("cross-reference by ha").
export function metaDescription(text, max = 158) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:—–-]+$/, "") + "…";
}

// Google cuts titles off around 60 characters, so long names drop the
// brand suffix rather than lose the end of the name.
const withBrand = (name) => (name.length <= 44 ? `${name} | MapleSheet Co.` : name);

// Search-friendly titles for trackers, which people find by searching
// "TFSA tracker spreadsheet" and similar. Trackers not listed here get one
// built from their name by searchTitle() below.
const TRACKER_TITLES = {
  "tfsa-rrsp-resp-multi-brokerage": "Family TFSA, RRSP & RESP Multi-Brokerage Tracker",
  "tfsa-rrsp-resp-margin": "TFSA + RRSP + RESP + Margin Tracker | Google Sheets",
  "ultimate-multi-brokerage": "Ultimate Multi-Brokerage Tracker Spreadsheet — 6 Accounts",
  "tfsa-tracker": "TFSA Tracker Spreadsheet for Google Sheets | MapleSheet",
  "rrsp-tracker": "RRSP Tracker Spreadsheet for Google Sheets | MapleSheet",
  "fhsa-tracker": "FHSA Tracker Spreadsheet for Google Sheets | MapleSheet",
  "resp-tracker": "RESP & CESG Tracker Spreadsheet (Google Sheets) | MapleSheet",
  "margin-account-tracker": "Margin Account & ACB Tracker Spreadsheet | MapleSheet",
};

// Dates of the last real change to each kind of page, for <lastmod> in the
// sitemap. Bump the matching date when you change those pages' content.
// Articles use their own `updated` (or `date`) field instead.
export const PAGES_UPDATED = {
  "/": "2026-12-23",
  "/trackers": "2026-11-30",
  trackerPages: "2026-12-21",
  provinces: "2026-12-23",
};

// "TFSA + RRSP Tracker" -> "TFSA + RRSP Tracker Spreadsheet | Google Sheets",
// dropping the ending when it would push the title past ~60 characters.
function searchTitle(name) {
  const base = name.replace(/Tracker/, "Tracker Spreadsheet");
  return [`${base} | Google Sheets`, `${base} (Google Sheets)`, base, name].find((t) => t.length <= 60) || name;
}

export function trackerMeta(product) {
  return {
    title: TRACKER_TITLES[product.slug] || searchTitle(product.name),
    description: metaDescription(product.longDescription || product.desc),
    image: cardImage(product) || DEFAULT_OG_IMAGE,
  };
}

export function articleMeta(article) {
  return {
    title: withBrand(article.title),
    description: metaDescription(article.summary),
    image: article.image || DEFAULT_OG_IMAGE,
    // `noindex: true` on an article keeps it on the site but out of Google
    // (and out of the sitemap), e.g. the short "Welcome" post.
    noindex: !!article.noindex,
  };
}

// Same "is it published yet?" rule the Resources page and Article page use:
// an article goes live automatically once its date arrives.
export function isLiveArticle(r, today = new Date()) {
  return r.type === "article" && r.slug && r.live !== false && new Date(r.date) <= today;
}

// Non-guide pages an article's `related` list can point to by path.
const RELATED_PAGES = {
  "/provinces": "Canadian tax guide by province (2026 & 2027)",
  "/tools": "Free TFSA, RRSP and RESP calculators",
};
const TOPICS = ["tfsa", "rrsp", "fhsa", "resp", "acb", "spousal", "invest"];
const topicsOf = (r) => TOPICS.filter((t) => `${r.slug} ${r.title}`.toLowerCase().includes(t));

// Up to 4 "Keep reading" links for an article: its own `related` list first
// (guide slugs, or a path from RELATED_PAGES), then live guides that share
// the most topics (TFSA, RRSP…), newest first.
export function relatedArticles(article, today = new Date(), max = 4) {
  const live = RESOURCES.filter((r) => isLiveArticle(r, today) && r.slug !== article.slug && r.slug !== "welcome");
  const picked = [];
  for (const ref of article.related || []) {
    if (RELATED_PAGES[ref]) picked.push({ slug: ref, href: ref, title: RELATED_PAGES[ref] });
    else {
      const r = live.find((x) => x.slug === ref);
      if (r) picked.push(r);
    }
  }
  const mine = topicsOf(article);
  const rest = live
    .filter((r) => !picked.some((x) => x.slug === r.slug))
    .map((r) => ({ r, score: topicsOf(r).filter((t) => mine.includes(t)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || new Date(b.r.date) - new Date(a.r.date))
    .map((x) => x.r);
  return [...picked, ...rest].slice(0, max);
}

export const trackerPages = () => CATALOG.filter((p) => p.slug);
// Every article with a page, including ones scheduled for a future date —
// the build writes their page ahead of time so it's already there the day
// the article goes live (until then the page itself shows "Guide not found").
export const allArticles = () => RESOURCES.filter((r) => r.type === "article" && r.slug && r.live !== false);
export const liveArticles = (today = new Date()) => RESOURCES.filter((r) => isLiveArticle(r, today));

const newestArticleDate = (today) =>
  liveArticles(today).map((r) => r.updated || r.date).sort().pop();

// sitemap.xml contents. Built per request by api/sitemap.js, so a scheduled
// article shows up in the sitemap the day it goes live — no redeploy needed.
export function buildSitemapXml(today = new Date()) {
  const staticPages = [
    { loc: "/", lastmod: PAGES_UPDATED["/"], changefreq: "weekly", priority: "1.0" },
    { loc: "/trackers", lastmod: PAGES_UPDATED["/trackers"], changefreq: "weekly", priority: "0.9" },
    { loc: "/tools", changefreq: "monthly", priority: "0.8" },
    // The guides index changes whenever a guide goes live or is updated.
    { loc: "/resources", lastmod: newestArticleDate(today), changefreq: "weekly", priority: "0.8" },
    { loc: "/about", changefreq: "monthly", priority: "0.6" },
    { loc: "/contact", changefreq: "yearly", priority: "0.5" },
    { loc: "/disclaimer", changefreq: "yearly", priority: "0.3" },
    { loc: "/privacy", changefreq: "yearly", priority: "0.3" },
  ];
  // Every tracker with a slug (in data.js or src/trackerPages.js) has its
  // own /trackers/:slug page.
  const productPages = trackerPages().map((p) => ({
    loc: `/trackers/${p.slug}`,
    lastmod: PAGES_UPDATED.trackerPages,
    changefreq: "monthly",
    priority: p.tag === "Flagship" ? "0.75" : "0.7",
  }));
  const articlePages = liveArticles(today).filter((r) => !r.noindex).map((r) => ({
    loc: `/resources/${r.slug}`,
    lastmod: r.updated || r.date,
    changefreq: "monthly",
    priority: r.slug === "tfsa-vs-rrsp-vs-fhsa-vs-resp" ? "0.8" : "0.75",
  }));

  const provincePages = [
    { loc: "/provinces", lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.7" },
    { loc: `/provinces/${CALC_SLUG}`, lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.7" },
    { loc: `/provinces/${RRSP_CALC_SLUG}`, lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.7" },
    { loc: `/provinces/${RATE_CALC_SLUG}`, lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.7" },
    { loc: `/provinces/${FHSA_CALC_SLUG}`, lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.7" },
    ...PROVINCES.map((p) => ({ loc: `/provinces/${p.slug}`, lastmod: PAGES_UPDATED.provinces, changefreq: "yearly", priority: "0.6" })),
  ];

  const entries = [...staticPages, ...productPages, ...articlePages, ...provincePages].map((p) => [
    "  <url>",
    `    <loc>${SITE_URL}${p.loc}</loc>`,
    ...(p.lastmod ? [`    <lastmod>${p.lastmod}</lastmod>`] : []),
    `    <changefreq>${p.changefreq}</changefreq>`,
    `    <priority>${p.priority}</priority>`,
    "  </url>",
  ].join("\n"));

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
}

// Province guides (src/provinces.js): the hub plus one page per province.
export const provincePages = () => [
  ["/provinces", PROVINCES_HUB_META],
  [`/provinces/${CALC_SLUG}`, CALC_META],
  [`/provinces/${RRSP_CALC_SLUG}`, RRSP_CALC_META],
  [`/provinces/${RATE_CALC_SLUG}`, RATE_CALC_META],
  [`/provinces/${FHSA_CALC_SLUG}`, FHSA_CALC_META],
  ...PROVINCES.map((p) => [`/provinces/${p.slug}`, provinceMeta(p)]),
];

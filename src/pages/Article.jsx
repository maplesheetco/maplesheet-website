import React from "react";
import { useParams, Link } from "react-router-dom";
import { B, RESOURCES } from "../data.js";
import { PageHead, usePageMeta, useJsonLd, Reveal, Picture } from "../ui.jsx";
import { articleMeta, relatedArticles, SITE_URL } from "../seo.js";
import { CATALOG } from "../trackerPages.js";
import { PROVINCES } from "../provinces.js";
import { NewsletterBox } from "./Resources.jsx";

// Who writes the guides (shown as a byline, an "About the author" box and
// in the Article structured data). Only facts from the About page.
const AUTHOR = {
  name: "Lino",
  role: "Founder of MapleSheet Co.",
  bio: "Lino is a Canadian DIY investor based in British Columbia, who built MapleSheet's Google Sheets trackers around CRA rules for TFSA, RRSP, FHSA, RESP and taxable accounts after finding most trackers were made for American investors. Guides are for education, not personal financial advice.",
};

function AuthorBox() {
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginTop: 22, padding: 18, borderRadius: 14, background: B.black3, border: `1px solid ${B.line}` }}>
      <img src="/logo.png" alt="" width="44" height="44" style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0 }} />
      <div>
        <div style={{ fontSize: 12, letterSpacing: "0.1em", color: B.redLink, fontWeight: 700, marginBottom: 4 }}>ABOUT THE AUTHOR</div>
        <div style={{ color: B.white, fontWeight: 700, fontSize: 15 }}>{AUTHOR.name}, {AUTHOR.role}</div>
        <p style={{ color: B.grayLight, fontSize: 13.5, lineHeight: 1.65, margin: "6px 0 8px" }}>{AUTHOR.bio}</p>
        <Link to="/about" style={{ color: B.redLink, fontWeight: 600, fontSize: 13.5, textDecoration: "none" }}>Read Lino's story →</Link>
      </div>
    </div>
  );
}

// Links that can earn MapleSheet a referral benefit.
const REFERRAL_LINK = /wealthsimple\.com\/invite|questrade\.com/i;

// Lightweight inline-markdown renderer: supports **bold**, *italic*, and
// [text](url) links inside a plain paragraph string. Anything else is left
// as-is. This keeps article bodies as simple JS string arrays in data.js
// while still allowing occasional emphasis/links without needing JSX there.
function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (!part) return null;
    const boldMatch = part.match(/^\*\*([^*]+)\*\*$/);
    if (boldMatch) return <strong key={key} style={{ color: B.white }}>{boldMatch[1]}</strong>;
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = linkMatch[2];
      // Internal links (starting with "/") use react-router's Link so they
      // navigate within the SPA instead of forcing a full page reload —
      // matters for pages like /trackers that guides link back to.
      if (href.startsWith("/")) {
        return (
          <Link key={key} to={href} style={{ color: B.red, fontWeight: 600 }}>
            {linkMatch[1]}
          </Link>
        );
      }
      // Referral links (Wealthsimple invite, Questrade) are marked
      // "sponsored", as Google's link rules ask for paid/referral links.
      const rel = REFERRAL_LINK.test(href) ? "sponsored noopener noreferrer" : "noreferrer";
      return (
        <a key={key} href={href} target="_blank" rel={rel} style={{ color: B.red, fontWeight: 600 }}>
          {linkMatch[1]}
        </a>
      );
    }
    const italicMatch = part.match(/^\*([^*]+)\*$/);
    if (italicMatch) return <em key={key}>{italicMatch[1]}</em>;
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

// Renders a single "block" string from article.body. Most blocks are plain
// paragraphs. A block that starts with a special prefix (and may contain
// internal "\n" line breaks) renders as a table, checklist, or bullet list.
function renderBlock(block, i) {
  if (block.startsWith("## ")) {
    return (
      <h2 key={i} style={{ fontSize: 16.5, fontWeight: 700, color: B.white, margin: i === 0 ? "0 0 10px" : "22px 0 10px" }}>
        {block.slice(3)}
      </h2>
    );
  }

  if (block.startsWith("### ")) {
    return (
      <h3 key={i} style={{ fontSize: 14.5, fontWeight: 700, color: B.white, margin: "18px 0 8px" }}>
        {block.slice(4)}
      </h3>
    );
  }

  if (block === "---") {
    return <hr key={i} style={{ border: "none", borderTop: `1px solid ${B.line}`, margin: "18px 0" }} />;
  }

  if (block.startsWith("| ") || block.startsWith("|")) {
    const rows = block.split("\n").filter((r) => r.trim().length > 0 && !/^\|[\s:|-]+\|$/.test(r.trim()));
    const cells = rows.map((r) => r.split("|").map((c) => c.trim()).filter((c) => c.length > 0));
    return (
      <div key={i} style={{ overflowX: "auto", margin: "0 0 14px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
          <tbody>
            {cells.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => {
                  const Tag = ri === 0 ? "th" : "td";
                  return (
                    <Tag key={ci} style={{
                      textAlign: "left", padding: "7px 10px", borderBottom: `1px solid ${B.line}`,
                      color: ri === 0 ? B.white : B.grayLight, fontWeight: ri === 0 ? 700 : 400,
                      whiteSpace: "nowrap",
                    }}>
                      {renderInline(cell, `${i}-${ri}-${ci}`)}
                    </Tag>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.startsWith("☐ ")) {
    const items = block.split("\n").filter((l) => l.trim().length > 0);
    return (
      <ul key={i} style={{ margin: "0 0 14px", padding: 0, listStyle: "none" }}>
        {items.map((item, ii) => (
          <li key={ii} style={{ color: B.grayLight, fontSize: 14.5, lineHeight: 1.75, margin: "0 0 6px" }}>
            {renderInline(item.replace(/^☐\s*/, "☐ "), `${i}-${ii}`)}
          </li>
        ))}
      </ul>
    );
  }

  if (block.startsWith("- ")) {
    const items = block.split("\n").filter((l) => l.trim().length > 0);
    return (
      <ul key={i} style={{ margin: "0 0 14px", paddingLeft: 20 }}>
        {items.map((item, ii) => (
          <li key={ii} style={{ color: B.grayLight, fontSize: 14.5, lineHeight: 1.75, margin: "0 0 6px" }}>
            {renderInline(item.replace(/^-\s*/, ""), `${i}-${ii}`)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <p key={i} style={{ color: B.grayLight, fontSize: 14.5, lineHeight: 1.75, margin: "0 0 14px" }}>
      {renderInline(block, i)}
    </p>
  );
}

// A guide's full text (`body` + `faq`). In the browser build these aren't
// in data.js (see articleContentSplit in vite.config.js): the guide's own
// HTML carries them in window.__ARTICLE_CONTENT__ (added by
// scripts/prerender-meta.mjs), and when a reader clicks through from another
// page they're fetched from /article-content/<slug>.json. In the build-time
// renderer and in `npm run dev`, data.js still has them.
function useArticleContent(article) {
  const fromData = article && (article.body || article.faq) ? { slug: article.slug, body: article.body, faq: article.faq } : null;
  const fromPage = typeof window !== "undefined" && article && window.__ARTICLE_CONTENT__?.slug === article.slug
    ? window.__ARTICLE_CONTENT__ : null;
  const [loaded, setLoaded] = React.useState(null);
  const ready = fromData || fromPage || (loaded?.slug === article?.slug ? loaded : null);
  React.useEffect(() => {
    if (!article || ready) return;
    let cancelled = false;
    fetch(`/article-content/${article.slug}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (!cancelled && data) setLoaded(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [article?.slug, !!ready]);
  return ready;
}

export default function Article() {
  const { slug } = useParams();
  // Same auto-publish gate as the Resources index: a slug only resolves once
  // its scheduled date arrives, so linking/sharing a draft early doesn't work.
  const today = new Date();
  const article = RESOURCES.find(
    (r) => r.type === "article" && r.slug === slug && r.live !== false && new Date(r.date) <= today
  );

  const content = useArticleContent(article);
  const faq = content?.faq;

  usePageMeta(article ? articleMeta(article) : {
    title: "Guide not found | MapleSheet Co.",
    description: "This guide couldn't be found.",
    noindex: true,
  });
  // Article schema — helps Google understand this is a dated, authored guide
  // (not just a generic page), which is what unlocks article-style rich
  // results and better relevance signals for the how-to/informational
  // keywords these guides are meant to rank for.
  useJsonLd(article ? {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary,
    image: article.image ? `https://www.maplesheet.ca${article.image}` : undefined,
    datePublished: article.date,
    dateModified: article.updated || article.date,
    // A named person behind the guide: Google looks for real, accountable
    // authors on money topics. Bio is shown in <AuthorBox> below.
    author: {
      "@type": "Person",
      name: AUTHOR.name,
      jobTitle: AUTHOR.role,
      url: `${SITE_URL}/about`,
      worksFor: { "@type": "Organization", name: "MapleSheet Co.", url: SITE_URL },
    },
    publisher: {
      "@type": "Organization",
      name: "MapleSheet Co.",
      logo: { "@type": "ImageObject", url: "https://www.maplesheet.ca/logo.png" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://www.maplesheet.ca/resources/${article.slug}` },
  } : null, "article-schema");
  // Breadcrumb trail (Home › Guides › this guide). Google can show it in
  // place of the bare URL in search results.
  useJsonLd(article ? {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}/resources` },
      { "@type": "ListItem", position: 3, name: article.title, item: `${SITE_URL}/resources/${article.slug}` },
    ],
  } : null, "breadcrumbs");
  // Optional `faq` field: [question, answer] pairs, shown at the end of the
  // guide and marked up as FAQPage. Answers are plain text and must say the
  // same thing as the guide itself.
  useJsonLd(article && faq?.length ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  } : null, "article-faq");

  if (!article) {
    return (
      <div className="ml-fade">
        <PageHead kicker="RESOURCES" title="Guide not found" />
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "10px 24px 60px", textAlign: "center" }}>
          <Link to="/resources" style={{ color: B.red, fontWeight: 600 }}>← Back to all guides</Link>
        </div>
      </div>
    );
  }

  // Optional `tracker` field on an article names the tracker that matches
  // its topic, shown as a call-to-action box at the end of the guide.
  const tracker = article.tracker ? CATALOG.find((p) => p.slug === article.tracker) : null;

  const raw = content?.body || article.summary;
  const blocks = Array.isArray(raw) ? raw : [raw];
  // The FAQ goes before the closing "---" + disclaimer, if the guide has one.
  const lastRule = blocks.lastIndexOf("---");
  const faqAt = lastRule >= blocks.length - 2 && lastRule > 0 ? lastRule : blocks.length;

  // A few other live guides to keep readers on the site once they finish
  // this one — same live/date gate as the main list, newest first, current
  // article excluded.
  const moreGuides = RESOURCES
    .filter((r) => r.type === "article" && r.slug !== article.slug && r.live !== false && new Date(r.date) <= today)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="ml-fade">
      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "52px 24px 0" }}>
        <Link to="/resources" style={{ color: B.gray, fontSize: 13.5, fontWeight: 600, textDecoration: "none" }}>
          ← All guides
        </Link>
      </div>
      <PageHead kicker="GUIDE" title={article.title} />
      {/* Two columns on wider screens — article on the left, newsletter +
          More Guides stacked in a sidebar on the right (sidebar sticks while
          scrolling a long guide). Collapses to one column under 860px via
          the .ml-article-grid rule in GlobalStyles, sidebar falling below
          the article in source order. */}
      <div className="ml-article-grid" style={{ maxWidth: 1040, margin: "0 auto", padding: "10px 24px 0" }}>
        <Reveal as="article" style={{
          background: B.black2, border: `1px solid ${B.line}`, borderRadius: 18,
          padding: "clamp(22px, 4vw, 32px)", marginBottom: 18,
        }}>
          <div style={{ fontSize: 12, color: B.gray, marginBottom: 8 }}>
            📝 By <Link to="/about" style={{ color: B.grayLight, fontWeight: 600 }}>{AUTHOR.name}</Link>, {AUTHOR.role} · {article.date}{article.updated ? ` · Updated ${article.updated}` : ""}
          </div>
          {article.image && (
            <Picture eager src={article.image} alt={article.title} style={{
              width: "100%", borderRadius: 12, marginBottom: 16, display: "block",
              border: `1px solid ${B.line}`, aspectRatio: "1200 / 630", objectFit: "cover",
            }} />
          )}
          {blocks.slice(0, faqAt).map((block, i) => renderBlock(block, i))}
          {faq?.length > 0 && <ArticleFaq faq={faq} />}
          {blocks.slice(faqAt).map((block, i) => renderBlock(block, faqAt + i))}
          {tracker && <TrackerCta product={tracker} />}
          <AuthorBox />
          <RelatedGuides guides={relatedArticles(article, today)} />
          {article.slug !== "welcome" && <ProvinceLinks />}
        </Reveal>

        <div className="ml-article-sidebar">
          <Reveal delay={100} style={{ marginBottom: 18 }}>
            <NewsletterBox sourcePage="article" />
          </Reveal>
          {moreGuides.length > 0 && (
            <Reveal delay={150} style={{
              background: B.black2, border: `1px solid ${B.line}`, borderRadius: 18,
              padding: "clamp(20px, 4vw, 28px)",
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: B.white, marginBottom: 14 }}>
                More Guides
              </div>
              <div
                className="ml-more-guides-list"
                style={{
                  display: "flex", flexDirection: "column", gap: 10, marginBottom: 16,
                  // Cap the height to roughly 5 links' worth of space, then let
                  // the rest scroll — so the sidebar card doesn't grow without
                  // bound as more guides get published, while every guide
                  // (not just the newest 3) stays reachable.
                  maxHeight: 230, overflowY: "auto", paddingRight: 6,
                }}
              >
                {moreGuides.map((g) => (
                  <Link
                    key={g.slug}
                    to={`/resources/${g.slug}`}
                    style={{ color: B.grayLight, fontSize: 14.5, fontWeight: 600, textDecoration: "none", lineHeight: 1.5 }}
                  >
                    {g.title}
                  </Link>
                ))}
              </div>
              <Link to="/resources" style={{ color: B.red, fontSize: 13.5, fontWeight: 600, textDecoration: "none" }}>
                ← Back to all guides
              </Link>
            </Reveal>
          )}
        </div>
      </div>
    </div>
  );
}

// Questions answered in a sentence or two. Kept visible (not an accordion)
// so the text matches the FAQPage markup.
function ArticleFaq({ faq }) {
  return (
    <section style={{ marginTop: 22 }}>
      <h2 style={{ fontSize: 16.5, fontWeight: 700, color: B.white, margin: "0 0 12px" }}>Frequently asked questions</h2>
      {faq.map(([q, a]) => (
        <div key={q} style={{ borderTop: `1px solid ${B.line}`, padding: "12px 0 4px" }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 700, color: B.white, margin: "0 0 6px" }}>{q}</h3>
          <p style={{ color: B.grayLight, fontSize: 14.5, lineHeight: 1.7, margin: "0 0 8px" }}>{renderInline(a, q)}</p>
        </div>
      ))}
    </section>
  );
}

// "Keep reading": guides on the same account, linked inside the article
// itself so every guide is reachable from several others (Google finds and
// values pages that other pages link to in context).
function RelatedGuides({ guides }) {
  if (!guides.length) return null;
  return (
    <nav aria-label="Related guides" style={{ marginTop: 26, paddingTop: 18, borderTop: `1px solid ${B.line}` }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: B.gray, marginBottom: 10 }}>KEEP READING</div>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {guides.map((g) => (
          <li key={g.slug} style={{ margin: "0 0 8px", lineHeight: 1.5 }}>
            <Link to={g.href || `/resources/${g.slug}`} style={{ color: B.red, fontWeight: 600, fontSize: 14.5 }}>{g.title}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Every guide links to all 13 province pages: tax savings depend on where
// you live, and these links are how Google finds and values those pages.
function ProvinceLinks() {
  return (
    <nav aria-label="Province guides" style={{ marginTop: 22 }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: B.gray, marginBottom: 10 }}>
        2026 TAX BRACKETS BY PROVINCE
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {PROVINCES.map((p) => (
          <Link key={p.slug} to={`/provinces/${p.slug}`} style={{
            fontSize: 12.5, color: B.grayLight, border: `1px solid ${B.line}`, borderRadius: 999,
            padding: "4px 11px", textDecoration: "none",
          }}>{p.name}</Link>
        ))}
      </div>
    </nav>
  );
}

// End-of-guide box pointing readers who just learned the rule to the tracker
// that does the bookkeeping for them.
function TrackerCta({ product }) {
  return (
    <div style={{
      marginTop: 26, padding: "20px 22px", borderRadius: 14,
      border: `1px solid ${B.red}`, background: "rgba(204, 0, 0, 0.06)",
    }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: B.redLink, marginBottom: 6 }}>
        TRACK THIS AUTOMATICALLY
      </div>
      <div style={{ fontSize: 17, fontWeight: 700, color: B.white, marginBottom: 6 }}>
        {product.name} · ${product.price} one-time
      </div>
      <p style={{ color: B.grayLight, fontSize: 15, lineHeight: 1.6, margin: "0 0 14px" }}>
        {product.desc}. A Google Sheets tracker built for Canadian investors: one-time purchase, no subscription.
      </p>
      <Link to={`/trackers/${product.slug}`} style={{
        display: "inline-block", background: B.red, color: "#fff", fontWeight: 700,
        fontSize: 14.5, padding: "10px 18px", borderRadius: 10, textDecoration: "none",
      }}>
        See the {product.name} →
      </Link>
    </div>
  );
}

import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { B, PRODUCTS, RESOURCES } from "../data.js";
import { isLiveArticle } from "../seo.js";
import { CATALOG } from "../trackerPages.js";
import { PageHead, RedWord, usePageMeta, useJsonLd, Reveal, Picture } from "../ui.jsx";
import { SITE_URL, NOT_FOUND_META } from "../seo.js";
import {
  PROVINCES, TAX_YEAR, NEXT_YEAR, FEDERAL_BRACKETS, FEDERAL_BRACKETS_NEXT, SAMPLE_INCOMES, RRSP_EXAMPLE,
  combinedRate, marginalBands, hasBands, topRate, provinceBySlug, provinceMeta, provinceFaqs, PROVINCES_HUB_META, money,
  HUB_INCOMES, topRateFrom, hubFaqs, DIVIDENDS, takeHome, payMarginal, CALC_SLUG, CALC_META, PAY,
  rrspSavings, RRSP_RULES, RRSP_CALC_SLUG, RRSP_CALC_META, FHSA_RULES, FHSA_CALC_SLUG, FHSA_CALC_META, taxRates, RATE_CALC_SLUG, RATE_CALC_META,
} from "../provinces.js";

// The /provinces hub and one guide per province/territory. Content lives in
// src/provinces.js; see the note at the top of that file.

const card = { background: B.black2, border: `1px solid ${B.line}`, borderRadius: 16, padding: "20px 20px" };
const h2 = { fontSize: "clamp(21px, 3vw, 26px)", fontWeight: 800, color: B.white, margin: "44px 0 14px", letterSpacing: "-0.02em" };
const para = { color: B.grayLight, fontSize: 15.5, lineHeight: 1.75, margin: "0 0 14px" };
const th = { textAlign: "left", padding: "10px 12px", color: B.grayLight, fontWeight: 600, fontSize: 13, borderBottom: `1px solid ${B.line}` };
const td = { padding: "10px 12px", borderBottom: `1px solid ${B.line}`, color: B.white, fontSize: 14.5, fontVariantNumeric: "tabular-nums" };
const pct = (n) => `${Number(n.toFixed(2))}%`;

function bracketRows(brackets) {
  let from = 0;
  return brackets.map(([upTo, rate]) => {
    const label = upTo === Infinity ? `Over ${money(from)}` : from === 0 ? `Up to ${money(upTo)}` : `${money(from + 1)} to ${money(upTo)}`;
    from = upTo;
    return [label, rate];
  });
}

function Table({ head, rows }) {
  return (
    <div style={{ ...card, padding: 0, overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 320 }}>
        <thead><tr>{head.map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} style={td}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 24px 0", fontSize: 13, color: B.gray }}>
      {items.map(([label, to], i) => (
        <span key={label}>
          {i > 0 && " › "}
          {to ? <Link to={to} style={{ color: B.grayLight, textDecoration: "none" }}>{label}</Link> : <span>{label}</span>}
        </span>
      ))}
    </nav>
  );
}

const breadcrumbLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
});

const faqLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

// FAQ answers stay visible (not an accordion) so they're in the page text
// Google reads, matching the FAQPage structured data.
function Faqs({ faqs }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {faqs.map(([q, a]) => (
        <div key={q} style={card}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: B.white, margin: "0 0 6px" }}>{q}</h3>
          <p style={{ ...para, fontSize: 14.5, margin: 0 }}>{a}</p>
        </div>
      ))}
    </div>
  );
}

// Guides linked from every province page: what a deduction is worth depends
// on the province's rate, so these are the natural next read. Provinces
// with their own RESP grant (BC, Quebec) get the RESP guide first.
const PROVINCE_GUIDES = [
  "tfsa-vs-rrsp", "rrsp-tax-refund-what-should-you-do-with-it", "fhsa-guide",
  "resp-cesg-explained", "rrsp-deduction-limit-vs-contribution-room", "tfsa-contribution-room-2026",
];
function provinceGuides(p) {
  const order = p.code === "BC" || p.code === "QC"
    ? ["resp-cesg-explained", ...PROVINCE_GUIDES.filter((s) => s !== "resp-cesg-explained")]
    : PROVINCE_GUIDES;
  return order.map((s) => RESOURCES.find((r) => r.slug === s)).filter((r) => r && isLiveArticle(r)).slice(0, 4);
}

// Every combined-rate band, 2026 and 2027 side by side (only provinces with
// confirmed 2027 brackets). Rates match line for line between the years, so
// one table with two income columns reads best.
function bandLabel(from, to) {
  if (to === Infinity) return `Over ${money(from)}`;
  return from === 0 ? `Up to ${money(to)}` : `${money(from + 1)} to ${money(to)}`;
}
function MarginalBands({ p }) {
  const now = marginalBands(p, TAX_YEAR);
  const next = marginalBands(p, NEXT_YEAR);
  const together = now.length === next.length && now.every((b, i) => b[2] === next[i][2]);
  if (!together) {
    return (
      <div className="ml-prov-2">
        {[[TAX_YEAR, now], [NEXT_YEAR, next]].map(([y, bands]) => (
          <Table key={y} head={[`${y} taxable income`, "Combined rate"]} rows={bands.map(([f, t, r]) => [bandLabel(f, t), pct(r)])} />
        ))}
      </div>
    );
  }
  return (
    <Table head={[`${TAX_YEAR} taxable income`, `${NEXT_YEAR} taxable income`, "Combined marginal rate"]}
      rows={now.map(([f, t, r], i) => [bandLabel(f, t), bandLabel(next[i][0], next[i][1]), pct(r)])} />
  );
}

// Shown right under the rate tables: the rate is only useful once it's
// applied to your own contributions, which is what the trackers do.
function TrackerBand({ p, picks }) {
  const main = picks.find((t) => t.accounts?.some((a) => a === "RRSP" || a === "FHSA")) || picks[0];
  if (!main) return null;
  const r80 = combinedRate(p, 80000);
  return (
    <div style={{ ...card, marginTop: 22, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between", borderColor: B.red }}>
      <div style={{ flex: "1 1 380px" }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: B.white, marginBottom: 6 }}>Put your {p.name} rate to work</div>
        <p style={{ ...para, fontSize: 14.5, margin: 0 }}>
          At about {pct(r80)}, every $1,000 you put in an RRSP or FHSA on an $80,000 income gives back about {money(r80 * 10)}. The {main.name} keeps your contribution room, deductions and holdings in one Google Sheet, so you always know how much room you have left before you contribute.
        </p>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "0 0 auto" }}>
        <Link to={`/trackers/${main.slug}`} style={{ background: B.red, color: B.white, fontWeight: 700, fontSize: 14.5, padding: "11px 18px", borderRadius: 10, textDecoration: "none", textAlign: "center" }}>
          See the {main.name.replace(/^Canadian /, "")} · CA${main.price.toFixed(2)}
        </Link>
        <Link to="/trackers" style={{ color: B.redLink, fontWeight: 600, fontSize: 13.5, textAlign: "center", textDecoration: "none" }}>Compare all trackers →</Link>
      </div>
    </div>
  );
}

function SetupSteps({ p }) {
  const step = { ...para, margin: "0 0 10px" };
  return (
    <div className="ml-prov-2">
      <div style={card}>
        <h3 style={{ fontSize: 17, fontWeight: 700, color: B.white, margin: "0 0 10px" }}>Set your province</h3>
        <ol style={{ paddingLeft: 20, margin: 0 }}>
          <li style={step}>Open your tracker and go to the <strong style={{ color: B.white }}>⚙️ Settings &amp; Goals</strong> tab.</li>
          <li style={step}>Find the <strong style={{ color: B.white }}>Province</strong> cell near the top (row 6 in most trackers).</li>
          <li style={step}>Type <strong style={{ color: B.white }}>{p.code}</strong> and press Enter.</li>
        </ol>
      </div>
      <div style={card}>
        <h3 style={{ fontSize: 17, fontWeight: 700, color: B.white, margin: "0 0 10px" }}>Enter your tax rate</h3>
        <ol style={{ paddingLeft: 20, margin: 0 }}>
          <li style={step}>Find your income in the <strong style={{ color: B.white }}>combined rate</strong> table above.</li>
          <li style={step}>If your tracker has a <strong style={{ color: B.white }}>Your Marginal Tax Rate</strong> cell (the Margin Multi-Brokerage trackers and the Ultimate Multi-Brokerage have one), type that rate in, e.g. <strong style={{ color: B.white }}>{pct(combinedRate(p, 80000))}</strong> at about $80,000.</li>
          <li style={step}>The tracker's after-tax figures, like the real cost of margin interest, then use your {p.name} rate.</li>
        </ol>
      </div>
    </div>
  );
}

function ProvStyles() {
  return (
    <style>{`
        .ml-prov-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; }
        .ml-prov-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .ml-prov-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .ml-calc-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
        .ml-prov-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 28px; }
        .ml-calc-inputs { display: grid; grid-template-columns: minmax(0, 360px); gap: 12px; }
        .ml-rate-inputs { display: grid; grid-template-columns: repeat(2, minmax(0, 300px)); gap: 12px; }
        @media (max-width: 640px) { .ml-rate-inputs { grid-template-columns: 1fr; } }
        .ml-rrsp-inputs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        @media (max-width: 760px) { .ml-rrsp-inputs { grid-template-columns: 1fr; } }
        @media (max-width: 860px) { .ml-prov-3 { grid-template-columns: 1fr; } }
        @media (max-width: 700px) { .ml-prov-2, .ml-prov-stats { grid-template-columns: 1fr; } }
      `}</style>
  );
}

// Visible heading of the /provinces hub. Kept here so it's one edit if Lino
// picks other wording (the Google title is PROVINCES_HUB_META).
const HUB_HEADING = { before: "Canadian Tax Guide", red: "by Province" };
const HUB_SUB = `See your ${TAX_YEAR} and ${NEXT_YEAR} tax rates, what an RRSP or FHSA saves you, and the tracker that fits. Your TFSA, RRSP, FHSA and RESP rules are the same everywhere in Canada. Your income tax isn't, and that's what decides how much each account is worth to you.`;

// One tracker per goal, shown as buttons on the hub.
const HUB_GOALS = [
  ["A bigger tax refund", "Track RRSP room, deductions and holdings across every brokerage, so you can contribute right up to your limit.", "rrsp-multi-brokerage"],
  ["Your first home", "RRSP and FHSA together: two deductions, plus the Home Buyers' Plan, in one sheet.", "rrsp-fhsa-multi-brokerage"],
  ["Your kids' education", "RESP contributions, the CESG and any provincial grant, per child.", "resp-multi-brokerage"],
  ["Tax-free and tax-deferred growth", "Both TFSA room and RRSP room, so you can pick the right account for each dollar.", "tfsa-rrsp-multi-brokerage"],
  ["A taxable (non-registered) account", "Adjusted cost base, capital gains and dividends, the income your province's rates apply to.", "margin-cash-multi-brokerage"],
  ["Everything in one place", "All six account types across every brokerage, in one Google Sheet.", "ultimate-multi-brokerage"],
];

// "Ways to save tax through investing": short cards, each linking the full
// guide (link shown only once that guide is live).
const SAVE_TIPS = [
  ["RRSP deduction", `Every dollar you contribute comes off your taxable income, so it saves your marginal rate from the table above. The limit is $33,810 for ${TAX_YEAR} (or 18% of last year's earned income, if lower), and contributions made in the first 60 days of ${NEXT_YEAR} still count for ${TAX_YEAR}.`, "rrsp-deduction-limit-vs-contribution-room", ["CRA: RRSPs and other registered plans (T4040)", "https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4040/rrsps-other-registered-plans-retirement.html"]],
  ["FHSA deduction", "If you're saving for your first home, the FHSA is deductible like an RRSP and tax-free when you withdraw for the purchase. $8,000 a year, $40,000 lifetime, and it must go in by December 31 to count for that year.", "fhsa-guide", ["CRA: First Home Savings Account", "https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account.html"]],
  ["TFSA tax-free growth", `No deduction, but interest, dividends and gains are never taxed, and withdrawals don't count as income. Room is $7,000 for ${TAX_YEAR} and $7,500 for ${NEXT_YEAR}, and unused room carries forward.`, "tfsa-contribution-room-2026", ["CRA: Tax-Free Savings Account", "https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account.html"]],
  ["RESP grants", "The federal CESG adds 20% on the first $2,500 a year per child (up to $500 a year, $7,200 lifetime). BC and Quebec add their own grants on top. It's free money rather than a tax saving, but few places pay a better return.", "resp-cesg-explained", ["Government of Canada: RESP grant amounts", "https://www.canada.ca/en/services/benefits/education/education-savings/estimating-amounts.html"]],
  ["Spousal RRSP", "The higher earner contributes and takes the deduction at their higher rate, and the money is later taxed in the lower-income spouse's hands. Withdrawals within three calendar years of a contribution are taxed back to the contributor.", "spousal-rrsp-income-splitting", ["CRA: RRSPs and other registered plans (T4040)", "https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4040/rrsps-other-registered-plans-retirement.html"]],
  ["Tax-loss selling", "Selling an investment at a loss in a taxable account lets you use that loss against capital gains this year, the past three years, or any future year. Don't buy it back within 30 days, or the superficial loss rule cancels the loss.", "tax-loss-selling-canada-superficial-loss-rule", ["CRA: Capital gains guide (T4037)", "https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4037/capital-gains.html"]],
  ["Deductible investing costs", "Interest on money borrowed to invest in a taxable account (to earn income) and fees for managing a non-registered account can be claimed as carrying charges. Fees and interest for a TFSA or RRSP can't.", "investments-tax-deductible-canada-rrsp-fhsa", ["CRA: Line 22100, carrying charges", "https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/tax-return/completing-a-tax-return/deductions-credits-expenses/line-22100-carrying-charges-interest-expenses.html"]],
  ["The right holding in the right account", "Because each kind of income is taxed differently, many investors hold interest-paying and US dividend investments in an RRSP, and Canadian dividend stocks in a taxable account, where the dividend tax credit applies.", "rrsp-vs-tfsa-taxes-investment-growth", ["CRA: Lines 12000 and 12010, dividends", "https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/tax-return/completing-a-tax-return/personal-income/line-12000-taxable-amount-dividends-eligible-other-than-eligible-taxable-canadian-corporations.html"]],
];

// Official sources (CRA first, as Lino asked). Shown under each card and as
// one list at the bottom of the hub.
const CRA = "https://www.canada.ca/en/revenue-agency/services";
const SRC = {
  rates: ["CRA: 2026 tax rates and income brackets", `${CRA}/tax/individuals/tax-rates-brackets/current-year.html`],
  t4127: ["CRA: Payroll Deductions Formulas (T4127), January 2027", `${CRA}/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan/t4127-jan-payroll-deductions-formulas-computer-programs.html`],
  capGains: ["CRA: Capital gains guide (T4037)", `${CRA}/forms-publications/publications/t4037/capital-gains.html`],
  dividends: ["CRA: Lines 12000 and 12010, dividends", `${CRA}/tax/individuals/topics/about-your-tax-return/tax-return/completing-a-tax-return/personal-income/line-12000-taxable-amount-dividends-eligible-other-than-eligible-taxable-canadian-corporations.html`],
  t4127now: ["CRA: Payroll Deductions Formulas (T4127), 2026 editions", `${CRA}/forms-publications/payroll/payroll-deductions-t4127-payroll-deductions-formulas/t4127-jan-122nd-edition-effective-january-1-2026/t4127-jan-payroll-deductions-formulas-computer-programs.html`],
  t4127jul: ["CRA: T4127 July 2026 changes (BC, NL, PEI)", `${CRA}/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jul/t4127-jul-payroll-deductions-formulas.html`],
  cpp: ["Canada.ca: CPP contribution rates and limits", "https://www.canada.ca/en/services/benefits/publicpensions/cpp/contributions.html"],
  rq: ["Revenu Québec: principal changes for 2026 (QPP, QPIP, Quebec tax)", "https://www.revenuquebec.ca/en/businesses/source-deductions-and-employer-contributions/employers-principal-changes-for-2027/employers-principal-changes-for-2026-1/"],
  rrspLimit: ["CRA: RRSP dollar limits (2026 and 2027)", `${CRA}/tax/registered-plans-administrators/pspa/mp-rrsp-dpsp-tfsa-limits-ympe.html`],
  rrspDeadline: ["CRA: How contributions affect your RRSP deduction limit (deadline, 18% rule)", `${CRA}/tax/individuals/topics/rrsps-related-plans/contributing-a-rrsp-prpp/contributions-affect-your-rrsp-prpp-deduction-limit.html`],
  fhsaRoom: ["CRA: Contributing to your FHSA (participation room, carry-forward)", `${CRA}/tax/individuals/topics/first-home-savings-account/contributing-your-fhsa.html`],
  fhsaDeduct: ["CRA: Tax deductions for FHSA contributions", `${CRA}/tax/individuals/topics/first-home-savings-account/tax-deductions-fhsa-contributions.html`],
  fhsaOpen: ["CRA: Opening your FHSA (who can open one)", `${CRA}/tax/individuals/topics/first-home-savings-account/opening-your-fhsas.html`],
  t4040: ["CRA: RRSPs and other registered plans (T4040)", `${CRA}/forms-publications/publications/t4040/rrsps-other-registered-plans-retirement.html`],
};
function SourceLink({ s: [label, url] }) {
  return <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: B.gray, textDecoration: "underline" }}>Source: {label} ↗</a>;
}

const cardTitle = { fontSize: 17, fontWeight: 700, color: B.white, margin: "0 0 8px" };
const linkCell = (p) => <Link key={p.slug} to={`/provinces/${p.slug}`} style={{ color: B.white, textDecoration: "none", fontWeight: 600 }}>{p.name}</Link>;


// Free take-home pay calculator: one income, three provinces side by side,
// then all 13. Numbers from takeHome() in src/provinces.js.
const CALC_DEFAULTS = ["british-columbia", "alberta", "ontario"];
const dollars = (n) => (n < 0 ? "−" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-CA");
const inputStyle = { background: B.black3, color: B.white, border: `1px solid ${B.line}`, borderRadius: 10, padding: "11px 12px", fontSize: 16, width: "100%", boxSizing: "border-box" };

function PayCalculator() {
  const [raw, setRaw] = useState("50,000");
  const [picks, setPicks] = useState(CALC_DEFAULTS);
  const income = Math.min(2000000, Number(String(raw).replace(/[^0-9.]/g, "")) || 0);
  const chosen = picks.map((slug) => provinceBySlug(slug));
  const results = chosen.map((p) => ({ p, r: takeHome(p, income), m: payMarginal(p, income) }));
  const best = Math.max(...results.map((x) => x.r.takeHome));
  const all = PROVINCES.map((p) => ({ p, r: takeHome(p, income) })).sort((a, b) => b.r.takeHome - a.r.takeHome);
  const line = (label, v) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: B.grayLight, padding: "5px 0", borderBottom: `1px solid ${B.line}` }}>
      <span>{label}</span><span style={{ color: B.white, fontVariantNumeric: "tabular-nums" }}>{v}</span>
    </div>
  );
  return (
    <div style={{ ...card, padding: "22px 20px", borderColor: B.red }}>
      <div className="ml-calc-inputs">
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          Your yearly salary (before tax)
          <input inputMode="numeric" value={raw} aria-label="Yearly salary"
            onChange={(e) => setRaw(e.target.value)}
            onBlur={() => setRaw(income.toLocaleString("en-CA"))}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700 }} />
        </label>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {[40000, 50000, 75000, 100000, 150000].map((n) => (
          <button key={n} type="button" onClick={() => setRaw(n.toLocaleString("en-CA"))}
            style={{ fontSize: 13, color: income === n ? B.white : B.grayLight, background: income === n ? B.red : B.black3, border: `1px solid ${income === n ? B.red : B.line}`, borderRadius: 999, padding: "6px 13px", cursor: "pointer" }}>{dollars(n)}</button>
        ))}
      </div>

      <div className="ml-prov-3" style={{ marginTop: 18 }}>
        {results.map(({ p, r, m }, i) => (
          <div key={i} style={{ background: B.black3, border: `1px solid ${r.takeHome === best && income > 0 ? B.red : B.line}`, borderRadius: 14, padding: "16px 16px" }}>
            <select value={picks[i]} aria-label={`Province ${i + 1}`} onChange={(e) => setPicks(picks.map((x, j) => (j === i ? e.target.value : x)))}
              style={{ ...inputStyle, fontSize: 17, fontWeight: 700, padding: "10px 12px", background: B.black2, cursor: "pointer" }}>
              {PROVINCES.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
            </select>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 8, minHeight: 22 }}>
              <Link to={`/provinces/${p.slug}`} style={{ fontSize: 12.5, color: B.redLink, fontWeight: 600, textDecoration: "none" }}>{p.name} guide →</Link>
              {r.takeHome === best && income > 0 && <span style={{ fontSize: 11.5, fontWeight: 700, color: B.white, background: B.red, borderRadius: 6, padding: "2px 7px", whiteSpace: "nowrap" }}>KEEPS MOST</span>}
            </div>
            <div style={{ fontSize: 12.5, color: B.gray, marginTop: 10 }}>Take-home pay</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: B.white, fontVariantNumeric: "tabular-nums" }}>{dollars(r.takeHome)}</div>
            <div style={{ fontSize: 13, color: B.gray, marginBottom: 10 }}>{dollars(r.takeHome / 12)} a month · {r.takeHome === best ? "best of the three" : `${dollars(best - r.takeHome)} less a year`}</div>
            {line("Federal income tax", dollars(r.federal))}
            {line(`${p.kind === "territory" ? "Territorial" : "Provincial"} income tax${p.code === "ON" ? " + health premium" : ""}`, dollars(r.provincial))}
            {line(p.code === "QC" ? "QPP contributions" : "CPP contributions", dollars(r.pension))}
            {line(p.code === "QC" ? "EI + QPIP premiums" : "EI premiums", dollars(r.insurance))}
            {line("Total deductions", dollars(r.total))}
            {line("Average rate (all deductions)", pct(r.avgRate))}
            {line("Income tax on your next $100", dollars(m))}
          </div>
        ))}
      </div>

      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", color: B.redLink, fontWeight: 600, fontSize: 14.5 }}>Compare all 13 at {dollars(income)}</summary>
        <div style={{ marginTop: 12 }}>
          <Table head={["Province / territory", "Take-home pay", "Income tax", "Total deductions", "vs the best"]}
            rows={all.map(({ p, r }) => [linkCell(p), dollars(r.takeHome), dollars(r.federal + r.provincial), dollars(r.total), r.takeHome === all[0].r.takeHome ? "Best" : dollars(r.takeHome - all[0].r.takeHome)])} />
        </div>
      </details>

      <p style={{ ...para, fontSize: 12.5, color: B.gray, margin: "16px 0 8px" }}>
        {TAX_YEAR} estimate for employment income: single, under 65, basic personal amounts and the CPP/QPP, EI and Canada employment credits only. Uses the CRA's {TAX_YEAR} payroll formulas on a yearly basis (Revenu Québec's figures for Quebec), including Ontario's surtax, health premium and tax reduction and Quebec's federal abatement. Other low-income reductions (for example BC's), RRSP deductions and other credits aren't included, so your own return can differ. Not tax advice.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        <SourceLink s={SRC.t4127now} /><SourceLink s={SRC.t4127jul} /><SourceLink s={SRC.cpp} /><SourceLink s={SRC.rq} />
      </div>
    </div>
  );
}

// Free RRSP tax savings calculator: income + province + contribution, the
// tax it saves (from rrspSavings() in src/provinces.js), how the saving
// changes with the amount, and the same contribution in all 13.
function RrspCalculator({ startProvince = "ontario", account = "RRSP" }) {
  const fhsa = account === "FHSA";
  const [rawIncome, setRawIncome] = useState("75,000");
  const [rawAmount, setRawAmount] = useState(fhsa ? "8,000" : "5,000");
  const [slug, setSlug] = useState(startProvince);
  const num = (v) => Number(String(v).replace(/[^0-9.]/g, "")) || 0;
  const income = Math.min(2000000, num(rawIncome));
  const amount = Math.min(2000000, num(rawAmount));
  const p = provinceBySlug(slug);
  const res = rrspSavings(p, income, amount);
  const room = fhsa ? 0 : Math.min(RRSP_RULES.limit, Math.round(income * RRSP_RULES.pct / 100));
  const fhsaMax = FHSA_RULES.limit + FHSA_RULES.carry;
  const steps = [...new Set((fhsa ? [2000, 4000, 8000, fhsaMax] : [1000, 2500, 5000, 10000, 15000, room]).filter((a) => a > 0 && a <= income))].sort((a, b) => a - b);
  const all = PROVINCES.map((q) => ({ q, r: rrspSavings(q, income, amount) })).sort((a, b) => b.r.saved - a.r.saved);
  const chip = (label, active, onClick) => (
    <button key={label} type="button" onClick={onClick}
      style={{ fontSize: 13, color: active ? B.white : B.grayLight, background: active ? B.red : B.black3, border: `1px solid ${active ? B.red : B.line}`, borderRadius: 999, padding: "6px 13px", cursor: "pointer" }}>{label}</button>
  );
  const line = (label, v) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: B.grayLight, padding: "6px 0", borderBottom: `1px solid ${B.line}` }}>
      <span>{label}</span><span style={{ color: B.white, fontVariantNumeric: "tabular-nums" }}>{v}</span>
    </div>
  );
  const level = p.kind === "territory" ? "Territorial" : "Provincial";
  return (
    <div style={{ ...card, padding: "22px 20px", borderColor: B.red }}>
      <div className="ml-rrsp-inputs">
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          Your {TAX_YEAR} income (before tax)
          <input inputMode="numeric" value={rawIncome} aria-label="Yearly income"
            onChange={(e) => setRawIncome(e.target.value)} onBlur={() => setRawIncome(income.toLocaleString("en-CA"))}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700 }} />
        </label>
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          Province or territory
          <select value={slug} aria-label="Province or territory" onChange={(e) => setSlug(e.target.value)}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700, cursor: "pointer" }}>
            {PROVINCES.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          {account} contribution you'll deduct
          <input inputMode="numeric" value={rawAmount} aria-label={`${account} contribution`}
            onChange={(e) => setRawAmount(e.target.value)} onBlur={() => setRawAmount(amount.toLocaleString("en-CA"))}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700 }} />
        </label>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, alignItems: "center" }}>
        <span style={{ fontSize: 12.5, color: B.gray }}>Contribution:</span>
        {(fhsa ? [2000, 4000, 8000, fhsaMax] : [1000, 2500, 5000, 10000]).map((n) => chip(dollars(n), amount === n, () => setRawAmount(n.toLocaleString("en-CA"))))}
        {room > 0 && chip(`18% of income (${dollars(room)})`, amount === room, () => setRawAmount(room.toLocaleString("en-CA")))}
      </div>

      <div className="ml-prov-2" style={{ marginTop: 18 }}>
        <div style={{ background: B.black3, border: `1px solid ${B.red}`, borderRadius: 14, padding: "18px 18px" }}>
          <div style={{ fontSize: 12.5, color: B.gray }}>Estimated income tax you save</div>
          <div style={{ fontSize: 34, fontWeight: 800, color: B.white, fontVariantNumeric: "tabular-nums" }}>{dollars(res.saved)}</div>
          <div style={{ fontSize: 13.5, color: B.grayLight, marginBottom: 12 }}>
            {res.amount > 0 ? <>That's {pct(res.rate)} of your {dollars(res.amount)} contribution, usually paid back as a tax refund (or a smaller balance owing).</> : "Enter a contribution to see your saving."}
          </div>
          {line("Federal tax saved", dollars(res.federal))}
          {line(`${level} tax saved${p.code === "ON" ? " (incl. health premium)" : ""}`, dollars(res.provincial))}
          {line("What the contribution really costs you", dollars(res.netCost))}
        </div>
        <div style={{ background: B.black3, border: `1px solid ${B.line}`, borderRadius: 14, padding: "18px 18px" }}>
          <div style={{ fontSize: 12.5, color: B.gray, marginBottom: 6 }}>Your {TAX_YEAR} income tax in {p.name}</div>
          {line(`Without the ${account} deduction`, dollars(res.taxBefore))}
          {line(`With the ${account} deduction`, dollars(res.taxAfter))}
          {line(`Income tax on your next $100 (before the ${account})`, dollars(payMarginal(p, income)))}
          {fhsa ? (
            <p style={{ fontSize: 13, color: B.grayLight, lineHeight: 1.6, margin: "12px 0 0" }}>
              Contribute by <strong style={{ color: B.white }}>{FHSA_RULES.deadline}</strong> for it to count for {TAX_YEAR}. There's no 60-day window like the RRSP. You get {dollars(FHSA_RULES.limit)} of room a year from the year you open your first FHSA, can carry forward up to {dollars(FHSA_RULES.carry)} unused, and have a {dollars(FHSA_RULES.lifetime)} lifetime limit. You can also deduct a contribution in a later year instead.
            </p>
          ) : (
          <p style={{ fontSize: 13, color: B.grayLight, lineHeight: 1.6, margin: "12px 0 0" }}>
            Contribute by <strong style={{ color: B.white }}>{RRSP_RULES.deadline}</strong> to deduct it on your {TAX_YEAR} return. The {TAX_YEAR} RRSP limit is {dollars(RRSP_RULES.limit)} ({RRSP_RULES.pct}% of your {TAX_YEAR - 1} earned income, whichever is less), plus any unused room. Your exact limit is on your notice of assessment or CRA My Account.
          </p>
          )}
        </div>
      </div>

      {amount > income && income > 0 && (
        <p style={{ fontSize: 13.5, color: B.white, background: B.black3, border: `1px solid ${B.red}`, borderRadius: 10, padding: "10px 12px", margin: "14px 0 0" }}>
          The deduction can't be more than your income, so this uses {dollars(res.amount)}.
        </p>
      )}
      {fhsa && amount > fhsaMax && amount <= income && (
        <p style={{ fontSize: 13.5, color: B.white, background: B.black3, border: `1px solid ${B.red}`, borderRadius: 10, padding: "10px 12px", margin: "14px 0 0" }}>
          The most anyone can put in an FHSA in one year is {dollars(fhsaMax)}: this year's {dollars(FHSA_RULES.limit)} plus up to {dollars(FHSA_RULES.carry)} carried forward. Anything over your room is taxed at 1% a month until it's taken out.
        </p>
      )}
      {fhsa && amount > FHSA_RULES.limit && amount <= fhsaMax && amount <= income && (
        <p style={{ fontSize: 13.5, color: B.grayLight, background: B.black3, border: `1px solid ${B.line}`, borderRadius: 10, padding: "10px 12px", margin: "14px 0 0" }}>
          Over {dollars(FHSA_RULES.limit)} only works if you opened your FHSA in an earlier year and didn't use all of last year's room (you can carry forward up to {dollars(FHSA_RULES.carry)}).
        </p>
      )}
      {!fhsa && amount > RRSP_RULES.limit && amount <= income && (
        <p style={{ fontSize: 13.5, color: B.white, background: B.black3, border: `1px solid ${B.red}`, borderRadius: 10, padding: "10px 12px", margin: "14px 0 0" }}>
          {dollars(amount)} is more than the {TAX_YEAR} limit of {dollars(RRSP_RULES.limit)}. That only works if you have unused room from earlier years. Going more than {dollars(RRSP_RULES.cushion)} over your room costs 1% a month in CRA penalty tax.
        </p>
      )}

      {steps.length > 1 && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 14.5, fontWeight: 700, color: B.white, marginBottom: 4 }}>How the saving changes with the amount ({p.name}, {dollars(income)})</div>
          <p style={{ fontSize: 13, color: B.gray, margin: "0 0 6px" }}>Each dollar you deduct comes off your highest bracket first, so bigger contributions can drop into a lower bracket and save a little less per dollar.</p>
          <Table head={[`${account} contribution`, "Tax saved", "Saved per $100"]}
            rows={steps.map((a) => { const x = rrspSavings(p, income, a); return [dollars(a) + (a === room ? " (18%)" : fhsa && a === fhsaMax ? " (with carry-forward)" : ""), dollars(x.saved), dollars(x.rate)]; })} />
        </div>
      )}

      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", color: B.redLink, fontWeight: 600, fontSize: 14.5 }}>Compare all 13: {dollars(res.amount)} {account} at {dollars(income)}</summary>
        <div style={{ marginTop: 12 }}>
          <Table head={["Province / territory", "Tax saved", "% of contribution", "Real cost"]}
            rows={all.map(({ q, r }) => [linkCell(q), dollars(r.saved), pct(r.rate), dollars(r.netCost)])} />
        </div>
      </details>

      <p style={{ ...para, fontSize: 12.5, color: B.gray, margin: "16px 0 8px" }}>
        {TAX_YEAR} estimate for employment income: single, under 65, basic personal amounts and the CPP/QPP, EI and Canada employment credits only. Income tax is worked out with the CRA's {TAX_YEAR} formulas (Revenu Québec's for Quebec) with and without the deduction; CPP, EI and QPIP don't change because they're based on your pay, not your taxable income. Other income, credits and benefits (for example the Canada Child Benefit or GST credit, which can also rise when your net income drops) aren't included, so your own refund can differ. Not tax advice.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        {fhsa ? <><SourceLink s={SRC.fhsaRoom} /><SourceLink s={SRC.fhsaDeduct} /></> : <><SourceLink s={SRC.rrspLimit} /><SourceLink s={SRC.rrspDeadline} /></>}<SourceLink s={SRC.t4127now} /><SourceLink s={SRC.rq} />
      </div>
    </div>
  );
}

// Free income tax rate calculator: one income + province -> marginal and
// average rates, bracket, capital gains rate, and all 13 compared.
function RateCalculator() {
  const [raw, setRaw] = useState("75,000");
  const [slug, setSlug] = useState("ontario");
  const income = Math.min(2000000, Number(String(raw).replace(/[^0-9.]/g, "")) || 0);
  const p = provinceBySlug(slug);
  const t = taxRates(p, income);
  const all = PROVINCES.map((q) => ({ q, t: taxRates(q, income) })).sort((a, b) => a.t.marginal - b.t.marginal);
  const level = p.kind === "territory" ? "Territorial" : "Provincial";
  const stat = (label, value, note) => (
    <div style={{ background: B.black3, border: `1px solid ${B.line}`, borderRadius: 14, padding: "16px 16px" }}>
      <div style={{ fontSize: 12.5, color: B.gray }}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 800, color: B.white, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ fontSize: 13, color: B.grayLight, lineHeight: 1.5 }}>{note}</div>
    </div>
  );
  return (
    <div style={{ ...card, padding: "22px 20px", borderColor: B.red }}>
      <div className="ml-rate-inputs">
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          Your {TAX_YEAR} income (before tax)
          <input inputMode="numeric" value={raw} aria-label="Yearly income"
            onChange={(e) => setRaw(e.target.value)} onBlur={() => setRaw(income.toLocaleString("en-CA"))}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700 }} />
        </label>
        <label style={{ fontSize: 13, color: B.gray, display: "block" }}>
          Province or territory
          <select value={slug} aria-label="Province or territory" onChange={(e) => setSlug(e.target.value)}
            style={{ ...inputStyle, marginTop: 6, fontWeight: 700, cursor: "pointer" }}>
            {PROVINCES.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </select>
        </label>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {[40000, 60000, 75000, 100000, 150000, 250000].map((n) => (
          <button key={n} type="button" onClick={() => setRaw(n.toLocaleString("en-CA"))}
            style={{ fontSize: 13, color: income === n ? B.white : B.grayLight, background: income === n ? B.red : B.black3, border: `1px solid ${income === n ? B.red : B.line}`, borderRadius: 999, padding: "6px 13px", cursor: "pointer" }}>{dollars(n)}</button>
        ))}
      </div>

      <div className="ml-prov-3" style={{ marginTop: 18 }}>
        {stat("Marginal tax rate", pct(t.marginal), <>Tax on your next dollar of salary, interest or RRSP withdrawals. Also what each RRSP or FHSA dollar you deduct saves.</>)}
        {stat("Average tax rate", pct(t.average), <>Your total income tax of {dollars(t.tax)} divided by your income of {dollars(income)}.</>)}
        {stat("Capital gains rate", pct(t.capitalGains), <>Tax on your next dollar of capital gain outside a TFSA or RRSP (only half of a gain is taxed).</>)}
      </div>
      <div className="ml-prov-2" style={{ marginTop: 16 }}>
        <div style={{ background: B.black3, border: `1px solid ${B.line}`, borderRadius: 14, padding: "14px 16px" }}>
          {[["Federal income tax", dollars(t.federal)], [`${level} income tax${p.code === "ON" ? " + health premium" : ""}`, dollars(t.provincial)], ["Total income tax", dollars(t.tax)]].map(([a, b]) => (
            <div key={a} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: B.grayLight, padding: "6px 0", borderBottom: `1px solid ${B.line}` }}><span>{a}</span><span style={{ color: B.white, fontVariantNumeric: "tabular-nums" }}>{b}</span></div>
          ))}
        </div>
        <div style={{ background: B.black3, border: `1px solid ${B.line}`, borderRadius: 14, padding: "14px 16px", fontSize: 14, color: B.grayLight, lineHeight: 1.6 }}>
          At {dollars(income)} you're in the <strong style={{ color: B.white }}>{pct(t.fedRate)}</strong> federal bracket and the <strong style={{ color: B.white }}>{pct(t.provRate)}</strong> {p.name} bracket{p.code === "QC" ? " (federal tax is cut by the 16.5% Quebec abatement)" : p.code === "ON" ? " (plus Ontario's surtax at higher incomes)" : ""}.{" "}
          <Link to={`/provinces/${p.slug}`} style={{ color: B.redLink, fontWeight: 600 }}>See every {p.name} bracket →</Link>
        </div>
      </div>

      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", color: B.redLink, fontWeight: 600, fontSize: 14.5 }}>Compare all 13 at {dollars(income)}</summary>
        <div style={{ marginTop: 12 }}>
          <Table head={["Province / territory", "Marginal rate", "Average rate", "Income tax", "Capital gains rate"]}
            rows={all.map(({ q, t: x }) => [linkCell(q), pct(x.marginal), pct(x.average), dollars(x.tax), pct(x.capitalGains)])} />
        </div>
      </details>

      <p style={{ ...para, fontSize: 12.5, color: B.gray, margin: "16px 0 8px" }}>
        {TAX_YEAR} estimate for employment income: single, under 65, basic personal amounts and the CPP/QPP, EI and Canada employment credits only. Uses the CRA's {TAX_YEAR} formulas (Revenu Québec's for Quebec), including Ontario's surtax and health premium and Quebec's federal abatement. Dividends are taxed at different rates and aren't shown. Other credits and deductions aren't included, so your own return can differ. Not tax advice.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        <SourceLink s={SRC.rates} /><SourceLink s={SRC.t4127now} /><SourceLink s={SRC.capGains} /><SourceLink s={SRC.rq} />
      </div>
    </div>
  );
}

// Banner image at the top of each calculator page (Lino's artwork, 16:9).
function CalcBanner({ meta, alt, width = 1672, height = 941 }) {
  return (
    <div style={{ maxWidth: 880, margin: "4px auto 22px" }}>
      <Picture src={meta.image} alt={alt} eager width={width} height={height}
        style={{ width: "100%", height: "auto", display: "block", borderRadius: 16, border: `1px solid ${B.line}` }} />
    </div>
  );
}

// Row of the three free calculator pages, shown on the hub and on each
// calculator page (minus the one you're on).
const CALC_IMAGES = { [RATE_CALC_SLUG]: RATE_CALC_META.image, [RRSP_CALC_SLUG]: RRSP_CALC_META.image, [FHSA_CALC_SLUG]: FHSA_CALC_META.image, [CALC_SLUG]: CALC_META.image };
const CALCS = [
  [RATE_CALC_SLUG, "Income tax rate calculator", "Your marginal and average tax rate and tax bracket in any province."],
  [RRSP_CALC_SLUG, "RRSP tax savings calculator", `How much tax an RRSP contribution saves you. Deadline ${RRSP_RULES.deadline}.`],
  [FHSA_CALC_SLUG, "FHSA tax savings calculator", `How much tax a First Home Savings Account contribution saves. Deadline ${FHSA_RULES.deadline}.`],
  [CALC_SLUG, "Take-home pay calculator", "Your pay after tax, CPP and EI, in 3 provinces side by side."],
];
function CalcCards({ skip }) {
  return (
    <div className="ml-calc-cards">
      {CALCS.filter(([slug]) => slug !== skip).map(([slug, name, blurb]) => (
        <Link key={slug} to={`/provinces/${slug}`} className="ml-card" style={{ ...card, textDecoration: "none", display: "block", borderColor: B.red, padding: 0, overflow: "hidden" }}>
          <Picture src={CALC_IMAGES[slug]} alt="" thumb width="640" height="360" style={{ width: "100%", height: "auto", display: "block", aspectRatio: "16 / 9", objectFit: "cover" }} />
          <div style={{ padding: "16px 18px 18px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: B.gray, letterSpacing: "0.06em", marginBottom: 6 }}>FREE CALCULATOR</div>
          <div style={{ fontSize: 17, fontWeight: 700, color: B.white, marginBottom: 6 }}>{name}</div>
          <div style={{ fontSize: 14, color: B.grayLight, lineHeight: 1.55 }}>{blurb}</div>
          <div style={{ fontSize: 13.5, color: B.redLink, fontWeight: 600, marginTop: 10 }}>Open it →</div>
          </div>
        </Link>
      ))}
    </div>
  );
}

export function ProvincesHub() {
  usePageMeta(PROVINCES_HUB_META);
  const crumbs = [["Home", "/"], ["Canadian Tax Guide", "/provinces"]];
  useJsonLd(breadcrumbLd(crumbs), "breadcrumbs");
  const faqs = hubFaqs();
  useJsonLd(faqLd(faqs), "provinces-faq");
  const groups = [["10 provinces", PROVINCES.filter((p) => p.kind === "province")], ["3 territories", PROVINCES.filter((p) => p.kind === "territory")]];
  const byTop = [...PROVINCES].sort((a, b) => topRate(b) - topRate(a));
  const goals = HUB_GOALS.map(([goal, why, slug]) => [goal, why, CATALOG.find((t) => t.slug === slug)]).filter((g) => g[2]);
  const on = provinceBySlug("ontario");
  const at100 = [...PROVINCES].sort((a, b) => combinedRate(a, 100000) - combinedRate(b, 100000));
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide"]]} />
      <PageHead kicker={`EVERY PROVINCE & TERRITORY · ${TAX_YEAR} & ${NEXT_YEAR}`} title={<>{HUB_HEADING.before} <RedWord>{HUB_HEADING.red}</RedWord></>} sub={HUB_SUB} />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <CalcBanner meta={PROVINCES_HUB_META} width={1774} height={887} alt="MapleSheet Canadian Tax Guide by Province: provincial tax guides, tax calculators, RRSP and FHSA tax savings, take-home pay tools" />
        <nav aria-label="On this page" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {[["#calculators", "Free calculators"], ["#compare", "Compare all 13"], ["#calculator", "Take-home pay calculator"], ["#next-dollar", "What you'd pay"], ["#save", "Ways to save tax"], ["#investing", "How investments are taxed"], ["#trackers", "Tracker for your goal"], ["#guides", "Province guides"], ["#questions", "Questions"], ["#sources", "Sources"]].map(([href, label]) => (
            <a key={href} href={href} style={{ fontSize: 13, color: B.grayLight, background: B.black2, border: `1px solid ${B.line}`, borderRadius: 999, padding: "6px 13px", textDecoration: "none" }}>{label}</a>
          ))}
        </nav>

        <section id="calculators">
          <h2 style={h2}>Free Canadian tax calculators</h2>
          <p style={para}>Four free calculators, each on its own page, built on the CRA's {TAX_YEAR} formulas for all 13 provinces and territories.</p>
          <CalcCards />
        </section>

        <section id="compare">
          <h2 style={h2}>Tax rates by province: {TAX_YEAR} and {NEXT_YEAR} compared</h2>
          <p style={para}>Every province and territory, sorted from the highest top rate to the lowest. The rates themselves don't change between {TAX_YEAR} and {NEXT_YEAR} anywhere in Canada. What changes is where the brackets start, because most provinces raise them for inflation. "Top combined rate" is federal plus {""}provincial or territorial tax on the last dollar of the highest incomes.</p>
          <Table head={["Province / territory", "Lowest provincial rate", `First bracket ends ${TAX_YEAR}`, `First bracket ends ${NEXT_YEAR}`, "Top combined rate", `Top rate starts (${NEXT_YEAR})`, "Top rate on capital gains"]}
            rows={byTop.map((p) => [
              linkCell(p), pct(p.brackets[0][1]), money(p.brackets[0][0]), money((p.next || p).brackets[0][0]),
              pct(topRate(p)), money(topRateFrom(p, NEXT_YEAR)), pct(topRate(p) / 2),
            ])} />
          <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
            Federal brackets: 14% up to {money(FEDERAL_BRACKETS[0][0])} in {TAX_YEAR} ({money(FEDERAL_BRACKETS_NEXT[0][0])} in {NEXT_YEAR}), rising to 33% above {money(FEDERAL_BRACKETS[3][0])} ({money(FEDERAL_BRACKETS_NEXT[3][0])}). Ontario's top rate includes its surtax; Quebec's includes the 16.5% federal abatement. Each province's guide has the full bracket tables for both years.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px" }}><SourceLink s={SRC.rates} /><SourceLink s={SRC.t4127} /></div>
        </section>

        <Reveal as="section" id="next-dollar">
          <h2 style={h2}>What you'd pay on your next dollar</h2>
          <p style={para}>Your combined marginal rate is the tax on your next dollar of salary, interest or RRSP withdrawals. It's also exactly what an RRSP or FHSA deduction gives back: at 30%, every $1,000 you deduct saves $300. These are {TAX_YEAR} rates, the ones that apply to RRSP contributions you make up to the first 60 days of {NEXT_YEAR}.</p>
          <Table head={["Province / territory", ...HUB_INCOMES.map((i) => `At ${money(i)}`), `$1,000 RRSP/FHSA saves at ${money(HUB_INCOMES[1])}`]}
            rows={byTop.map((p) => [linkCell(p), ...HUB_INCOMES.map((i) => pct(combinedRate(p, i))), money(combinedRate(p, HUB_INCOMES[1]) * 10)])} />
          <p style={{ ...para, marginTop: 14 }}>
            <Link to={`/provinces/${RRSP_CALC_SLUG}`} style={{ color: B.redLink, fontWeight: 600 }}>Work out your own saving with the RRSP tax savings calculator →</Link>
          </p>
          <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
            Single filer, ordinary income, basic personal amounts only. Ontario includes the surtax (that's why it jumps from {pct(combinedRate(on, 60000))} at $60,000 to {pct(combinedRate(on, 150000))} at $150,000) but not the Ontario Health Premium. Estimates, not tax advice.
          </p>
        </Reveal>

        <section id="calculator">
          <h2 style={h2}>Free take-home pay calculator: compare provinces</h2>
          <p style={para}>Type your salary, then use the dropdown at the top of each column to pick a province or territory. The deductions update right away, so you can see how much income tax, CPP or QPP and EI comes off your pay in each, and what you take home. For example, at $50,000 the difference between British Columbia, Alberta and Ontario is a few hundred dollars a year; between Nunavut and Nova Scotia it's over $3,000.</p>
          <PayCalculator />
          <p style={{ ...para, marginTop: 14 }}>
            <Link to={`/provinces/${CALC_SLUG}`} style={{ color: B.redLink, fontWeight: 600 }}>Open the take-home pay calculator on its own page →</Link>
          </p>
        </section>

        <Reveal as="section" id="save">
          <h2 style={h2}>Ways to save tax through investing</h2>
          <p style={para}>These work the same in every province and territory. What your province changes is how much each one is worth: the same {money(5000)} RRSP contribution at $100,000 saves about {money(50 * combinedRate(at100[0], 100000))} in {at100[0].name} and about {money(50 * combinedRate(at100[at100.length - 1], 100000))} in {at100[at100.length - 1].name}. The higher your marginal rate, the bigger the saving.</p>
          <div className="ml-prov-2">
            {SAVE_TIPS.map(([h, body, slug, source]) => {
              const g = RESOURCES.find((r) => r.slug === slug);
              return (
                <div key={h} style={card}>
                  <h3 style={cardTitle}>{h}</h3>
                  <p style={{ ...para, fontSize: 14.5, margin: 0 }}>{body}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", marginTop: 10, alignItems: "baseline" }}>
                    {g && isLiveArticle(g) && <Link to={`/resources/${slug}`} style={{ fontSize: 13.5, color: B.redLink, fontWeight: 600, textDecoration: "none" }}>Read the guide →</Link>}
                    {source && <SourceLink s={source} />}
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>

        <Reveal as="section" id="investing">
          <h2 style={h2}>How investment income is taxed in each province</h2>
          <div className="ml-prov-3">
            <div style={card}>
              <h3 style={cardTitle}>Capital gains</h3>
              <p style={{ ...para, margin: 0 }}>Only half of a capital gain is taxable, so you pay half your marginal rate on it (the planned increase to two-thirds was cancelled in March 2025). At the top, that's {pct(topRate(byTop[byTop.length - 1]) / 2)} in {byTop[byTop.length - 1].name} and {pct(topRate(byTop[0]) / 2)} in {byTop[0].name}. Selling inside a TFSA, RRSP or FHSA isn't taxed at all, which is why tracking your adjusted cost base matters most in a taxable account.</p>
              <div style={{ marginTop: 10 }}><SourceLink s={SRC.capGains} /></div>
            </div>
            <div style={card}>
              <h3 style={cardTitle}>Canadian dividends</h3>
              <p style={{ ...para, margin: 0 }}>Eligible dividends from Canadian companies are grossed up by {DIVIDENDS.eligible.grossUp}%, then earn a federal dividend tax credit of {DIVIDENDS.eligible.fedCredit}% of the grossed-up amount, plus a provincial credit that each province sets. The result is a lower rate than on salary or interest, and dividend rates differ between provinces more than any other kind of income. Non-eligible dividends (mostly from small private companies) get a {DIVIDENDS.nonEligible.grossUp}% gross-up and a smaller credit.</p>
              <div style={{ marginTop: 10 }}><SourceLink s={SRC.dividends} /></div>
            </div>
            <div style={card}>
              <h3 style={cardTitle}>Interest and US dividends</h3>
              <p style={{ ...para, margin: 0 }}>Interest from savings, GICs and bonds outside a registered account is taxed at your full marginal rate, the same as salary. US dividends get no Canadian dividend credit and usually lose 15% to US withholding, except in an RRSP, where the tax treaty waives it. Inside a TFSA, none of this is taxed in Canada.</p>
              <div style={{ marginTop: 10 }}><SourceLink s={SRC.t4040} /></div>
            </div>
          </div>
        </Reveal>

        <Reveal as="section" id="trackers">
          <h2 style={h2}>Pick the tracker for your goal</h2>
          <p style={para}>Every MapleSheet tracker works the same in all 13 provinces and territories. Choose the goal you're saving for:</p>
          <div className="ml-prov-3">
            {goals.map(([goal, why, t]) => (
              <div key={goal} style={{ ...card, display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: B.gray, letterSpacing: "0.06em", marginBottom: 6 }}>IF YOU'RE SAVING FOR</div>
                <h3 style={{ fontSize: 17, fontWeight: 700, color: B.white, margin: "0 0 6px" }}>{goal}</h3>
                <p style={{ ...para, fontSize: 14, margin: "0 0 14px", flex: 1 }}>{why}</p>
                <Link to={`/trackers/${t.slug}`} style={{ background: B.red, color: B.white, fontWeight: 700, fontSize: 14, padding: "10px 14px", borderRadius: 10, textDecoration: "none", textAlign: "center" }}>
                  {t.name.replace(/^Canadian /, "").replace(/ — .*$/, "").replace(/ Tracker$/, "")} · CA${t.price.toFixed(2)}
                </Link>
              </div>
            ))}
          </div>
          <p style={{ ...para, marginTop: 18 }}>
            Not sure? <Link to="/trackers#picker" style={{ color: B.redLink, fontWeight: 600 }}>Find your tracker in 2 questions →</Link>
          </p>
        </Reveal>

        <section id="guides">
          {groups.map(([label, list], gi) => (
            <div key={label}>
              <h2 style={h2}>{gi === 0 ? `Province guides: ${label}` : label}</h2>
              <div className="ml-prov-grid">
                {list.map((p) => (
                  <Link key={p.slug} to={`/provinces/${p.slug}`} className="ml-card" style={{ ...card, textDecoration: "none", display: "block" }}>
                    <span style={{ display: "inline-block", fontSize: 12, fontWeight: 700, color: B.white, background: B.black3, border: `1px solid ${B.line}`, borderRadius: 6, padding: "2px 8px", marginBottom: 10 }}>{p.code}</span>
                    <div style={{ fontSize: 17, fontWeight: 700, color: B.white, marginBottom: 4 }}>{p.name}</div>
                    <div style={{ fontSize: 13.5, color: B.gray }}>{p.brackets.length} brackets · {pct(p.brackets[0][1])} to {pct(topRate(p))} combined top</div>
                    <div style={{ fontSize: 13.5, color: B.redLink, fontWeight: 600, marginTop: 10 }}>{TAX_YEAR} & {NEXT_YEAR} guide →</div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section id="questions">
          <h2 style={h2}>Questions about tax by province</h2>
          <Faqs faqs={faqs} />
          <h2 style={h2} id="sources">Sources</h2>
          <p style={para}>Every number on this page comes from an official government source. We check them each year when the new rates come out.</p>
          <ul style={{ ...para, paddingLeft: 20 }}>
            {[SRC.rates, SRC.t4127, SRC.t4127now, SRC.t4127jul, SRC.cpp, SRC.rq, SRC.capGains, SRC.dividends, SRC.t4040, ...SAVE_TIPS.map((t) => t[3]).filter(Boolean)]
              .filter((x, i, all) => all.findIndex((y) => y[1] === x[1]) === i)
              .map(([label, url]) => (
                <li key={url} style={{ marginBottom: 6 }}><a href={url} target="_blank" rel="noopener noreferrer" style={{ color: B.grayLight }}>{label}</a></li>
              ))}
            <li style={{ marginBottom: 6 }}>Quebec: Revenu Québec (Quebec tax rates) and Finances Québec (2027 indexation, December 10, {TAX_YEAR})</li>
          </ul>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 16 }}>
            Rates checked against the CRA in December {TAX_YEAR}. Combined rates and savings are MapleSheet's own estimates from those official rates. General education only, not tax advice. Confirm your own figures with the CRA, Revenu Québec or a tax professional. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}

// /provinces/take-home-pay-calculator: the calculator on its own page.
export function TakeHomeCalculatorPage() {
  usePageMeta(CALC_META);
  const crumbs = [["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["Take-home pay calculator", `/provinces/${CALC_SLUG}`]];
  useJsonLd(breadcrumbLd(crumbs), "breadcrumbs");
  const pay = PROVINCES.map((p) => [p, takeHome(p, 50000)]).sort((a, b) => b[1].takeHome - a[1].takeHome);
  const on = provinceBySlug("ontario"), qc = provinceBySlug("quebec");
  const n = (x) => "$" + x.toLocaleString("en-CA");
  const faqs = [
    [`How is take-home pay calculated in Canada for ${TAX_YEAR}?`, `Start with your salary, then subtract federal income tax, provincial or territorial income tax, CPP contributions (QPP in Quebec) and EI premiums (plus QPIP in Quebec). For ${TAX_YEAR}, CPP is ${PAY.cpp.rate}% of earnings between ${n(PAY.cpp.exempt)} and ${n(PAY.cpp.ympe)}, plus ${PAY.cpp.rate2}% from there up to ${n(PAY.cpp.yampe)}, and EI is ${PAY.ei.rate}% of earnings up to ${n(PAY.ei.max)}.`],
    ["Which province has the highest take-home pay on $50,000?", `For ${TAX_YEAR}, ${pay[0][0].name} leaves the most (about ${money(pay[0][1].takeHome)}) and ${pay[pay.length - 1][0].name} the least (about ${money(pay[pay.length - 1][1].takeHome)}).`],
    ["Why is Ontario different?", `Ontario adds a surtax on higher provincial tax and the Ontario Health Premium (up to $900 a year), and both are included here. At $50,000 an Ontario worker takes home about ${money(takeHome(on, 50000).takeHome)}.`],
    ["Why is Quebec different?", `Quebec workers pay QPP instead of CPP (${PAY.qpp.rate}% instead of ${PAY.cpp.rate}%), a lower EI rate plus QPIP premiums, and Quebec income tax filed with Revenu Québec, while their federal tax is cut by the 16.5% Quebec abatement. At $50,000 a Quebec worker takes home about ${money(takeHome(qc, 50000).takeHome)}.`],
    ["Does an RRSP contribution change my take-home pay?", "It usually doesn't change your paycheque, unless your employer lowers the tax taken at source. It lowers the income tax you owe for the year, so you get the difference back as a refund. The free RRSP tax savings calculator on this site shows how much yours would save in your province."],
  ];
  useJsonLd(faqLd(faqs), "calc-faq");
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["Take-home pay calculator"]]} />
      <PageHead kicker={`FREE CALCULATOR · ${TAX_YEAR}`} title={<>Take-home pay calculator <RedWord>by province</RedWord></>}
        sub="Enter your yearly salary and compare up to 3 provinces or territories side by side: federal and provincial income tax, CPP or QPP, EI, and what you actually take home. Every number follows the CRA's official formulas." />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <CalcBanner meta={CALC_META} alt="MapleSheet free take-home pay calculator by province" />
        <section style={{ marginTop: 8 }}>
          <PayCalculator />
        </section>
        <section>
          <h2 style={h2}>Take-home pay questions</h2>
          <Faqs faqs={faqs} />
        </section>
        <section>
          <h2 style={h2}>More free tax calculators</h2>
          <CalcCards skip={CALC_SLUG} />
        </section>
        <section>
          <h2 style={h2}>Keep your take-home pay working</h2>
          <p style={para}>Once you know what you take home, the next step is putting some of it in the right account. The <Link to={`/provinces/${RRSP_CALC_SLUG}`} style={{ color: B.redLink, fontWeight: 600 }}>RRSP tax savings calculator</Link> shows how much a contribution saves in your province, and every <Link to="/trackers" style={{ color: B.redLink, fontWeight: 600 }}>MapleSheet tracker</Link> keeps your contribution room and holdings in one Google Sheet.</p>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 16 }}>General education only, not tax advice. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.</p>
        </section>
      </div>
    </div>
  );
}

// /provinces/rrsp-tax-savings-calculator: the RRSP calculator on its own page.
export function RrspCalculatorPage() {
  usePageMeta(RRSP_CALC_META);
  const crumbs = [["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["RRSP tax savings calculator", `/provinces/${RRSP_CALC_SLUG}`]];
  useJsonLd(breadcrumbLd(crumbs), "breadcrumbs");
  const on = provinceBySlug("ontario");
  const at = (inc) => [...PROVINCES].map((q) => [q, rrspSavings(q, inc, 5000)]).sort((a, b) => b[1].saved - a[1].saved);
  const s75 = at(75000);
  const low = rrspSavings(on, 40000, 5000), high = rrspSavings(on, 150000, 5000);
  const guide = (slug, label) => { const g = RESOURCES.find((r) => r.slug === slug); return g && isLiveArticle(g) ? <li key={slug} style={{ marginBottom: 6 }}><Link to={`/resources/${slug}`} style={{ color: B.redLink, fontWeight: 600 }}>{label}</Link></li> : null; };
  const faqs = [
    [`What is the RRSP deadline for the ${TAX_YEAR} tax year?`, `${RRSP_RULES.deadline}. Contributions you make from January 1 to ${RRSP_RULES.deadline} can be deducted on your ${TAX_YEAR} return (filed in spring ${TAX_YEAR + 1}) or saved for a later year.`],
    [`What is the RRSP contribution limit for ${TAX_YEAR}?`, `${money(RRSP_RULES.limit)}, or ${RRSP_RULES.pct}% of your ${TAX_YEAR - 1} earned income if that's less, minus any pension adjustment, plus unused room carried forward from earlier years. For ${TAX_YEAR + 1} the dollar limit rises to ${money(RRSP_RULES.nextLimit)}. Your own limit is printed on your notice of assessment and in CRA My Account.`],
    ["How much tax will my RRSP contribution save?", `Roughly your marginal tax rate times the amount you deduct. On a $5,000 contribution at $75,000 of income, that's about ${money(s75[0][1].saved)} in ${s75[0][0].name} and about ${money(s75[s75.length - 1][1].saved)} in ${s75[s75.length - 1][0].name}.`],
    ["Is an RRSP worth it on a lower income?", `It saves less: in Ontario a $5,000 deduction saves about ${money(low.saved)} at $40,000 but about ${money(high.saved)} at $150,000. You don't have to deduct a contribution the year you make it. You can carry the deduction forward to a year when your income (and tax rate) is higher, or use a TFSA first.`],
    ["Does an RRSP contribution lower CPP or EI?", "No. CPP (QPP in Quebec) and EI premiums are based on your pay, not your taxable income, so an RRSP deduction only lowers income tax. In Ontario it can also lower the Ontario Health Premium, which this calculator includes."],
    ["Will I get the saving as a refund?", "Usually. If your employer already took tax off your pay, the RRSP deduction means you overpaid, and the CRA refunds the difference after you file. If you owe tax, it lowers the balance instead. You can also ask the CRA (form T1213) to let your employer take less tax off each paycheque."],
  ];
  useJsonLd(faqLd(faqs), "rrsp-calc-faq");
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["RRSP tax savings calculator"]]} />
      <PageHead kicker={`FREE CALCULATOR · ${TAX_YEAR} TAX YEAR · DEADLINE ${RRSP_RULES.deadline.toUpperCase()}`} title={<>RRSP tax savings calculator <RedWord>by province</RedWord></>}
        sub={`Enter your income, your province and how much you'll put in your RRSP. See roughly how much income tax it saves you for ${TAX_YEAR}, and what the contribution really costs after the refund. Every number follows the CRA's official formulas.`} />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <CalcBanner meta={RRSP_CALC_META} alt="MapleSheet free RRSP tax savings calculator by province" />
        <section style={{ marginTop: 8 }}>
          <RrspCalculator />
        </section>
        <section>
          <h2 style={h2}>How the RRSP tax saving works</h2>
          <p style={para}>An RRSP contribution is deducted from your income, so you pay tax as if you earned less. The saving is the tax on the dollars you deduct, at your own federal plus {""}provincial rates. That's why the same contribution is worth more at a higher income and in a higher-tax province. The money isn't tax-free forever: you pay tax when you withdraw it, ideally in retirement when your rate is lower.</p>
          <p style={para}>Want to see what comes off your paycheque first? Try the <Link to={`/provinces/${CALC_SLUG}`} style={{ color: B.redLink, fontWeight: 600 }}>take-home pay calculator</Link>, or compare every province's rates in the <Link to="/provinces" style={{ color: B.redLink, fontWeight: 600 }}>Canadian Tax Guide</Link>.</p>
        </section>
        <section>
          <h2 style={h2}>More free tax calculators</h2>
          <CalcCards skip={RRSP_CALC_SLUG} />
        </section>
        <section>
          <h2 style={h2}>RRSP questions</h2>
          <Faqs faqs={faqs} />
        </section>
        <section>
          <h2 style={h2}>Track your RRSP room and refunds</h2>
          <p style={para}>The <Link to="/trackers/rrsp-tracker" style={{ color: B.redLink, fontWeight: 600 }}>MapleSheet RRSP Tracker</Link> keeps your deduction limit, contributions and holdings in one Google Sheet, so you always know how much room is left before {RRSP_RULES.deadline}. Investing at more than one brokerage? The <Link to="/trackers/rrsp-multi-brokerage" style={{ color: B.redLink, fontWeight: 600 }}>RRSP Multi-Brokerage Tracker</Link> adds them all up.</p>
          <ul style={{ ...para, paddingLeft: 20 }}>
            {guide("rrsp-deduction-limit-vs-contribution-room", "RRSP deduction limit vs contribution room")}
            {guide("tfsa-vs-rrsp", "TFSA vs RRSP: which comes first?")}
            {guide("rrsp-vs-fhsa-tax-deductible-contributions", "RRSP vs FHSA: tax-deductible contributions")}
          </ul>
          <h2 style={h2}>Sources</h2>
          <ul style={{ ...para, paddingLeft: 20 }}>
            {[SRC.rrspLimit, SRC.rrspDeadline, SRC.t4127now, SRC.rq, SRC.t4040].map(([label, url]) => (
              <li key={url} style={{ marginBottom: 6 }}><a href={url} target="_blank" rel="noopener noreferrer" style={{ color: B.grayLight }}>{label}</a></li>
            ))}
          </ul>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 16 }}>Limits and deadline checked against the CRA in December {TAX_YEAR}. Savings are MapleSheet's own estimates from the official rates. General education only, not tax advice. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.</p>
        </section>
      </div>
    </div>
  );
}

// /provinces/tax-rate-calculator: income tax rate calculator on its own page.
export function RateCalculatorPage() {
  usePageMeta(RATE_CALC_META);
  const crumbs = [["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["Income tax rate calculator", `/provinces/${RATE_CALC_SLUG}`]];
  useJsonLd(breadcrumbLd(crumbs), "breadcrumbs");
  const at = (inc) => PROVINCES.map((q) => [q, taxRates(q, inc)]).sort((a, b) => a[1].marginal - b[1].marginal);
  const r100 = at(100000);
  const on = taxRates(provinceBySlug("ontario"), 100000);
  const faqs = [
    ["What's the difference between marginal and average tax rate?", `Your marginal rate is the tax on your next dollar of income. Your average rate is your total income tax divided by your total income. Because Canada taxes income in brackets, the average is always lower: at $100,000 in Ontario the marginal rate is about ${pct(on.marginal)} but the average is about ${pct(on.average)}.`],
    [`Which province has the lowest tax rate on $100,000 in ${TAX_YEAR}?`, `At $100,000 the lowest combined marginal rate is in ${r100[0][0].name} (about ${pct(r100[0][1].marginal)}) and the highest is in ${r100[r100.length - 1][0].name} (about ${pct(r100[r100.length - 1][1].marginal)}).`],
    ["Does moving into a higher bracket mean all my income is taxed more?", "No. Only the dollars above the bracket line are taxed at the higher rate. Everything below it keeps the lower rates, so a raise always leaves you with more money after tax."],
    ["How are capital gains taxed?", "Only half of a capital gain is taxable, so the rate on a gain is about half your marginal rate. Gains inside a TFSA, RRSP or FHSA aren't taxed when you sell."],
    ["Why does my marginal rate matter for an RRSP?", `Each dollar you deduct saves tax at your marginal rate, so a higher rate means a bigger refund. Try the RRSP tax savings calculator to see your saving before the ${RRSP_RULES.deadline} deadline.`],
  ];
  useJsonLd(faqLd(faqs), "rate-calc-faq");
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["Income tax rate calculator"]]} />
      <PageHead kicker={`FREE CALCULATOR · ${TAX_YEAR}`} title={<>Income tax rate calculator <RedWord>by province</RedWord></>}
        sub="Enter your income and province to see your marginal and average tax rate, your tax bracket, and how all 13 provinces and territories compare. Every number follows the CRA's official formulas." />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <CalcBanner meta={RATE_CALC_META} alt="MapleSheet free income tax rate calculator by province" />
        <section style={{ marginTop: 8 }}>
          <RateCalculator />
        </section>
        <section>
          <h2 style={h2}>Tax rate questions</h2>
          <Faqs faqs={faqs} />
        </section>
        <section>
          <h2 style={h2}>More free tax calculators</h2>
          <CalcCards skip={RATE_CALC_SLUG} />
          <p style={{ ...para, marginTop: 18 }}>See every bracket for {TAX_YEAR} and {NEXT_YEAR} in the <Link to="/provinces" style={{ color: B.redLink, fontWeight: 600 }}>Canadian Tax Guide</Link>, and keep your TFSA, RRSP and FHSA room in one place with a <Link to="/trackers" style={{ color: B.redLink, fontWeight: 600 }}>MapleSheet tracker</Link>.</p>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 16 }}>Rates checked against the CRA in December {TAX_YEAR}. General education only, not tax advice. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.</p>
        </section>
      </div>
    </div>
  );
}

// /provinces/fhsa-tax-savings-calculator: the same calculator set to FHSA.
export function FhsaCalculatorPage() {
  usePageMeta(FHSA_CALC_META);
  const crumbs = [["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["FHSA tax savings calculator", `/provinces/${FHSA_CALC_SLUG}`]];
  useJsonLd(breadcrumbLd(crumbs), "breadcrumbs");
  const s75 = PROVINCES.map((q) => [q, rrspSavings(q, 75000, FHSA_RULES.limit)]).sort((a, b) => b[1].saved - a[1].saved);
  const max = FHSA_RULES.limit + FHSA_RULES.carry;
  const guide = (slug, label) => { const g = RESOURCES.find((r) => r.slug === slug); return g && isLiveArticle(g) ? <li key={slug} style={{ marginBottom: 6 }}><Link to={`/resources/${slug}`} style={{ color: B.redLink, fontWeight: 600 }}>{label}</Link></li> : null; };
  const faqs = [
    [`What is the FHSA deadline for ${TAX_YEAR}?`, `${FHSA_RULES.deadline}. FHSA contributions count for the calendar year you make them. Unlike the RRSP, there's no 60-day window, so money you put in during January or February ${TAX_YEAR + 1} counts for ${TAX_YEAR + 1}.`],
    ["How much can I put in an FHSA?", `${money(FHSA_RULES.limit)} a year, starting in the year you open your first FHSA, up to ${money(FHSA_RULES.lifetime)} in your lifetime. If you don't use all of a year's room, you can carry forward up to ${money(FHSA_RULES.carry)}, so the most you can put in during one year is ${money(max)}. Room only starts building once you open an account.`],
    ["How much tax does an FHSA contribution save?", `The same as an RRSP deduction of the same size: roughly your marginal tax rate times the amount. A ${money(FHSA_RULES.limit)} contribution at $75,000 saves about ${money(s75[0][1].saved)} in ${s75[0][0].name} and about ${money(s75[s75.length - 1][1].saved)} in ${s75[s75.length - 1][0].name}.`],
    ["Do I have to deduct my FHSA contribution the same year?", "No. You can carry the deduction forward and claim it in a later year, for example when your income and tax rate are higher. The CRA tracks it on your FHSA participation room statement."],
    ["Who can open an FHSA?", "A Canadian resident who is at least 18 (19 in some provinces) and no older than 71 at the end of the year, and who is a first-time home buyer: you (and your spouse or common-law partner) haven't lived in a home either of you owned in the current year or the previous 4 calendar years."],
    ["FHSA or RRSP?", `Both are deductible, so the tax saving today is the same. The FHSA wins for a first home because a qualifying withdrawal is tax-free and never has to be paid back. Many first-time buyers use both, and the RRSP's ${RRSP_RULES.deadline} deadline gives you a little more time.`],
  ];
  useJsonLd(faqLd(faqs), "fhsa-calc-faq");
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide", "/provinces"], ["FHSA tax savings calculator"]]} />
      <PageHead kicker={`FREE CALCULATOR · ${TAX_YEAR} · DEADLINE ${FHSA_RULES.deadline.toUpperCase()}`} title={<>FHSA tax savings calculator <RedWord>by province</RedWord></>}
        sub={`Enter your income, your province and your First Home Savings Account contribution. See roughly how much income tax it saves you for ${TAX_YEAR}, and what it really costs after the refund. Every number follows the CRA's official formulas.`} />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <CalcBanner meta={FHSA_CALC_META} alt="MapleSheet free FHSA tax savings calculator by province" />
        <section style={{ marginTop: 8 }}>
          <RrspCalculator account="FHSA" />
        </section>
        <section>
          <h2 style={h2}>FHSA rules at a glance</h2>
          <Table head={["Rule", "FHSA", "RRSP (for comparison)"]}
            rows={[
              ["Yearly limit", `${money(FHSA_RULES.limit)}`, `${money(RRSP_RULES.limit)} or ${RRSP_RULES.pct}% of last year's earned income`],
              ["Unused room carried forward", `Up to ${money(FHSA_RULES.carry)} (so ${money(max)} max in one year)`, "All of it, no cap"],
              ["Lifetime limit", money(FHSA_RULES.lifetime), "None"],
              [`Deadline for ${TAX_YEAR}`, FHSA_RULES.deadline, RRSP_RULES.deadline],
              ["Deductible", "Yes", "Yes"],
              ["Withdrawal for your first home", "Tax-free, never paid back", "Up to the Home Buyers' Plan limit, paid back over 15 years"],
            ]} />
          <p style={{ ...para, marginTop: 12 }}>Over-contributing to an FHSA is taxed at 1% a month on the excess, with no {money(RRSP_RULES.cushion)} cushion like the RRSP. Read the full <Link to="/resources/fhsa-guide" style={{ color: B.redLink, fontWeight: 600 }}>FHSA guide</Link> for withdrawals, transfers and closing the account.</p>
        </section>
        <section>
          <h2 style={h2}>FHSA questions</h2>
          <Faqs faqs={faqs} />
        </section>
        <section>
          <h2 style={h2}>More free tax calculators</h2>
          <CalcCards skip={FHSA_CALC_SLUG} />
        </section>
        <section>
          <h2 style={h2}>Track your FHSA room</h2>
          <p style={para}>The <Link to="/trackers/fhsa-tracker" style={{ color: B.redLink, fontWeight: 600 }}>MapleSheet FHSA Tracker</Link> keeps your participation room, carry-forward and holdings in one Google Sheet. Saving with both accounts? The <Link to="/trackers/rrsp-fhsa-multi-brokerage" style={{ color: B.redLink, fontWeight: 600 }}>RRSP + FHSA Multi-Brokerage Tracker</Link> tracks both deductions and the Home Buyers' Plan together.</p>
          <ul style={{ ...para, paddingLeft: 20 }}>
            {guide("fhsa-guide", "The complete FHSA guide")}
            {guide("fhsa-contribution-deadline-december-31", "FHSA contribution deadline: December 31")}
            {guide("rrsp-vs-fhsa-tax-deductible-contributions", "RRSP vs FHSA: tax-deductible contributions")}
          </ul>
          <h2 style={h2}>Sources</h2>
          <ul style={{ ...para, paddingLeft: 20 }}>
            {[SRC.fhsaRoom, SRC.fhsaDeduct, SRC.fhsaOpen, SRC.t4127now, SRC.rq].map(([label, url]) => (
              <li key={url} style={{ marginBottom: 6 }}><a href={url} target="_blank" rel="noopener noreferrer" style={{ color: B.grayLight }}>{label}</a></li>
            ))}
          </ul>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 16 }}>FHSA rules checked against the CRA in December {TAX_YEAR}. Savings are MapleSheet's own estimates from the official rates. General education only, not tax advice. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.</p>
        </section>
      </div>
    </div>
  );
}

export function ProvincePage() {
  const { slug } = useParams();
  const p = provinceBySlug(slug);
  usePageMeta(p ? provinceMeta(p) : { ...NOT_FOUND_META, noindex: true });
  const crumbs = p ? [["Home", "/"], ["Canadian Tax Guide", "/provinces"], [p.name, `/provinces/${p.slug}`]] : [];
  useJsonLd(p ? breadcrumbLd(crumbs) : null, "breadcrumbs");
  const faqs = p ? provinceFaqs(p) : [];
  useJsonLd(p ? faqLd(faqs) : null, "province-faq");
  if (!p) {
    return (
      <div style={{ maxWidth: 700, margin: "0 auto", padding: "80px 24px", textAlign: "center" }}>
        <h1 style={{ color: B.white }}>Guide not found</h1>
        <Link to="/provinces" style={{ color: B.redLink }}>See the Canadian Tax Guide →</Link>
      </div>
    );
  }
  const level = p.kind === "territory" ? "territorial" : "provincial";
  const picks = p.picks.map((s) => CATALOG.find((x) => x.slug === s)).filter(Boolean);
  const others = PROVINCES.filter((x) => x.slug !== p.slug);
  return (
    <div className="ml-fade">
      <ProvStyles />
      <Breadcrumbs items={[["Home", "/"], ["Canadian Tax Guide", "/provinces"], [p.name]]} />
      <PageHead kicker={`${p.name.toUpperCase()} · ${p.code}`} title={p.next
        ? <>{p.name} tax brackets {TAX_YEAR} & {NEXT_YEAR}, <RedWord>and your tracker</RedWord></>
        : <>{p.name} tax brackets {TAX_YEAR}, <RedWord>and your tracker</RedWord></>} sub={p.intro} />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
        <div className="ml-prov-stats">
          {[[pct(p.brackets[0][1]), `Lowest ${level} rate`], [String(p.brackets.length), `${p.kind === "territory" ? "Territorial" : "Provincial"} tax brackets`], [pct(topRate(p)), "Top combined rate"]].map(([v, l]) => (
            <div key={l} style={card}>
              <div style={{ fontSize: 28, fontWeight: 800, color: B.white }}>{v}</div>
              <div style={{ fontSize: 13, color: B.gray }}>{l}</div>
            </div>
          ))}
        </div>

        <section>
          <h2 style={h2}>{TAX_YEAR} {p.name} tax brackets</h2>
          <Table head={["Taxable income", `${p.name} rate`]} rows={bracketRows(p.brackets).map(([l, r]) => [l, pct(r)])} />
          {p.surtax && <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>Plus the Ontario surtax (see below). Excludes the Ontario Health Premium.</p>}
          <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
            Federal tax comes on top: {bracketRows(FEDERAL_BRACKETS).map(([l, r]) => `${pct(r)} ${l.replace(/^(\$)/, "from $1").replace(/^Up/, "up").replace(/^Over/, "over")}`).join(", ")}.
            {p.quebec && " Quebec residents' federal tax is then reduced by the 16.5% Quebec abatement."}
          </p>
        </section>

        {p.next && (
          <section>
            <h2 style={h2}>{NEXT_YEAR} {p.name} tax brackets</h2>
            <p style={para}>{p.next.note}</p>
            <Table head={["Taxable income", `${p.name} rate ${NEXT_YEAR}`]} rows={bracketRows(p.next.brackets).map(([l, r]) => [l, pct(r)])} />
            <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
              Federal {NEXT_YEAR}: {bracketRows(FEDERAL_BRACKETS_NEXT).map(([l, r]) => `${pct(r)} ${l.replace(/^(\$)/, "from $1").replace(/^Up/, "up").replace(/^Over/, "over")}`).join(", ")} (indexed 2.6% by the CRA).
            </p>
          </section>
        )}

        {p.next && hasBands(p) && (
          <section>
            <h2 style={h2}>{p.name} marginal tax rates, {TAX_YEAR} and {NEXT_YEAR}</h2>
            <p style={para}>Your marginal rate is the federal plus {level} tax on your next dollar of ordinary income (salary, interest, RRSP withdrawals). It's also the rate an RRSP or FHSA deduction saves you. Every band, including the lines where only the federal brackets change:</p>
            <MarginalBands p={p} />
            <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
              Ordinary income, single filer, income above the basic personal amounts. Includes the federal basic personal amount phase-out above {money(FEDERAL_BRACKETS[2][0])} ({money(FEDERAL_BRACKETS_NEXT[2][0])} in {NEXT_YEAR}){p.bpaPhaseOut ? ` and the ${p.name} basic personal amount clawback between ${money(p.bpaPhaseOut.from)} and ${money(p.bpaPhaseOut.to)}` : ""}. Capital gains and dividends are taxed at lower rates.
            </p>
          </section>
        )}

        <section>
          <h2 style={h2}>Your real rate: federal + {level} combined</h2>
          <Table head={["Taxable income", "Combined marginal rate", `A ${money(RRSP_EXAMPLE)} RRSP contribution saves about`]}
            rows={SAMPLE_INCOMES.map((inc) => [money(inc), pct(combinedRate(p, inc)), money((RRSP_EXAMPLE * combinedRate(p, inc)) / 100)])} />
          <p style={{ ...para, fontSize: 13.5, marginTop: 10 }}>
            Single filer, ordinary income, basic personal amounts only, and a contribution that stays inside one bracket. The same rate applies to an FHSA deduction. Estimates, not tax advice.
          </p>
          <p style={para}>
            <Link to={`/provinces/${RRSP_CALC_SLUG}`} style={{ color: B.redLink, fontWeight: 600 }}>Work out your exact RRSP saving in {p.name} →</Link>
          </p>
          <TrackerBand p={p} picks={picks} />
        </section>

        <section>
          <h2 style={h2}>What's different in {p.name}</h2>
          <div className="ml-prov-3">
            {p.notes.map((n) => (
              <div key={n.h} style={card}>
                <h3 style={{ fontSize: 16.5, fontWeight: 700, color: B.white, margin: "0 0 8px" }}>{n.h}</h3>
                <p style={{ ...para, fontSize: 14.5, margin: 0 }}>{n.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 style={h2}>How to set up your MapleSheet tracker for {p.name}</h2>
          <SetupSteps p={p} />
        </section>

        <section>
          <h2 style={h2}>Trackers that suit {p.name} investors</h2>
          <div className="ml-prov-3">
            {picks.map((t) => (
              <Link key={t.slug} to={`/trackers/${t.slug}`} className="ml-card" style={{ ...card, textDecoration: "none", display: "block" }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: B.white, marginBottom: 4 }}>{t.name}</div>
                <div style={{ fontSize: 13.5, color: B.gray, lineHeight: 1.5 }}>{t.desc}</div>
                <div style={{ fontSize: 13.5, color: B.redLink, fontWeight: 600, marginTop: 10 }}>CA${t.price.toFixed(2)} · View tracker →</div>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 style={h2}>Guides for {p.name} investors</h2>
          <div className="ml-prov-2">
            {provinceGuides(p).map((g) => (
              <Link key={g.slug} to={`/resources/${g.slug}`} className="ml-card" style={{ ...card, textDecoration: "none", display: "block" }}>
                <div style={{ fontSize: 15.5, fontWeight: 700, color: B.white, marginBottom: 4 }}>{g.title}</div>
                <div style={{ fontSize: 13.5, color: B.gray, lineHeight: 1.5 }}>{g.summary}</div>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 style={h2}>{p.name} questions</h2>
          <Faqs faqs={faqs} />
        </section>

        <section>
          <h2 style={h2}>Other provinces and territories</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {others.map((o) => (
              <Link key={o.slug} to={`/provinces/${o.slug}`} style={{ fontSize: 13, color: B.grayLight, background: B.black2, border: `1px solid ${B.line}`, borderRadius: 999, padding: "6px 13px", textDecoration: "none" }}>{o.name}</Link>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: B.gray, lineHeight: 1.6, marginTop: 24 }}>
            Sources: <a href={SRC.rates[1]} target="_blank" rel="noopener noreferrer" style={{ color: B.grayLight }}>{SRC.rates[0]}</a>{p.next && <>; <a href={SRC.t4127[1]} target="_blank" rel="noopener noreferrer" style={{ color: B.grayLight }}>{SRC.t4127[0]}</a></>}{p.quebec ? "; Revenu Québec and Finances Québec" : ""}. Checked December {TAX_YEAR}. General education only, not tax advice. Confirm your own figures with the CRA{p.quebec ? " and Revenu Québec" : ""} or a tax professional. See our <Link to="/disclaimer" style={{ color: B.grayLight }}>disclaimer</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}

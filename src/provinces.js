// ─── Province & territory guides (/provinces and /provinces/:slug) ──
// One page per province and territory. Plain JS (no JSX) so src/seo.js and
// the build scripts can import it in Node.
//
// Every page is built from that province's own numbers and notes, so no two
// pages say the same thing (Google treats near-identical "city/province"
// pages as doorway pages).
//
// 2026 brackets: KPMG, "Federal and Provincial/Territorial Income Tax Rates
// and Brackets for 2026" (edition current as of September 30, 2026), checked
// Nov 2026. BC's lowest rate is 5.60% for 2026 (BC Budget 2026). Update every
// January — the yearly limits update is a good time.
//
// Combined marginal rates are worked out below from these brackets, for a
// single filer with ordinary (employment/interest) income and no other
// credits. They're estimates, and the pages say so.

export const TAX_YEAR = 2026;

// [upper limit of the bracket (Infinity for the top), rate %]
export const FEDERAL_BRACKETS = [
  [58523, 14], [117045, 20.5], [181440, 26], [258482, 29], [Infinity, 33],
];

// 2027: the CRA indexed the federal brackets by 2.6% (published late Nov
// 2026; MoneySense, Dec 3 2026). Provinces that have their 2027 brackets
// confirmed carry a `next` field below; the others show 2026 only.
export const NEXT_YEAR = 2027;
export const FEDERAL_BRACKETS_NEXT = [
  [60044, 14], [120088, 20.5], [186157, 26], [265203, 29], [Infinity, 33],
];

// Federal basic personal amount: the extra part (max - min) is phased out
// between the top of the 26% bracket and the start of the 33% bracket,
// which adds about 0.29% to the marginal rate in that range.
const FEDERAL_BPA = { [TAX_YEAR]: [16452, 14829], [NEXT_YEAR]: [16879, 15214] };

// Sample incomes shown in each page's "your real rate" table. Kept under
// $181,440 so the federal basic-personal-amount phase-out (which nudges the
// federal rate a little above 29% between $181,440 and $258,482) doesn't
// make the simple bracket maths wrong.
export const SAMPLE_INCOMES = [50000, 80000, 120000, 160000];
export const RRSP_EXAMPLE = 5000;

const rateAt = (brackets, income) => brackets.find(([upTo]) => income <= upTo)[1];

// Federal + provincial marginal rate on the next dollar at this income.
export function combinedRate(p, income) {
  let fed = rateAt(FEDERAL_BRACKETS, income);
  if (p.code === "QC") fed *= 1 - 0.165; // Quebec abatement: federal tax is 16.5% lower in Quebec
  let prov = rateAt(p.brackets, income);
  // Ontario surtax: +20% of Ontario tax above the first threshold, +56% above
  // the second. With only the basic personal amount, those thresholds are
  // reached at about these incomes (2026).
  if (p.code === "ON") prov *= income > 111785 ? 1.56 : income > 94907 ? 1.2 : 1;
  return Math.round((fed + prov) * 100) / 100;
}

// Top combined rate: top federal + top provincial bracket.
export function topRate(p) {
  let fed = 33;
  if (p.code === "QC") fed *= 1 - 0.165;
  let prov = p.brackets[p.brackets.length - 1][1];
  if (p.code === "ON") prov *= 1.56;
  return Math.round((fed + prov) * 100) / 100;
}

// Ontario (surtax) and Quebec (abatement, own return) don't fit the simple
// band maths, so their pages skip the full band table.
export const hasBands = (p) => !p.surtax && !p.quebec;

// Every combined marginal rate band for one year: [from, to, rate %].
// Unlike combinedRate() this includes the federal basic-personal-amount
// phase-out (and a province's own, e.g. Manitoba), so it matches published
// tables (TaxTips.ca) line for line. Only used for provinces without a
// surtax or abatement (not Ontario or Quebec), and only above the basic
// personal amounts. Ordinary income, net income = taxable income.
export function marginalBands(p, year = TAX_YEAR) {
  const next = year === NEXT_YEAR;
  const fed = next ? FEDERAL_BRACKETS_NEXT : FEDERAL_BRACKETS;
  const prov = next ? p.next.brackets : p.brackets;
  const [bpaMax, bpaMin] = FEDERAL_BPA[year];
  const phaseFrom = fed[2][0], phaseTo = fed[3][0];
  const r2 = (n) => Math.round(n * 100) / 100; // published tables round each part
  const fedPhase = r2((14 * (bpaMax - bpaMin)) / (phaseTo - phaseFrom));
  const terrPhase = p.bpaFollowsFederal ? r2((p.bpaFollowsFederal * (bpaMax - bpaMin)) / (phaseTo - phaseFrom)) : 0;
  const po = p.bpaPhaseOut;
  const provPhase = po ? r2((po.rate * po.amount) / (po.to - po.from)) : 0;
  const cuts = new Set([0, ...fed.map(([u]) => u), ...prov.map(([u]) => u)]);
  if (po) { cuts.add(po.from); cuts.add(po.to); }
  // Drop 1-dollar slivers where a provincial line sits a dollar off a
  // federal one (Nunavut's $181,439 vs $181,440).
  const points = [...cuts].filter((n) => n !== Infinity).sort((a, b) => a - b)
    .filter((n, i, a) => i === a.length - 1 || a[i + 1] - n > 1);
  const bands = [];
  points.forEach((from, i) => {
    const to = points[i + 1] ?? Infinity;
    const x = to === Infinity ? from + 1 : (from + to) / 2;
    let r = rateAt(fed, x) + rateAt(prov, x);
    if (x > phaseFrom && x < phaseTo) r += fedPhase + terrPhase;
    if (po && x > po.from && x < po.to) r += provPhase;
    r = Math.round(r * 100) / 100;
    const last = bands[bands.length - 1];
    if (last && last[2] === r) last[1] = to; else bands.push([from, to, r]);
  });
  return bands;
}

// Tracker slugs (see src/trackerPages.js) suggested on each page.
const RRSP = "rrsp-multi-brokerage";
const FHSA = "fhsa-multi-brokerage";
const RESP = "resp-multi-brokerage";
const FAMILY = "tfsa-rrsp-resp-multi-brokerage";
const SPOUSAL = "rrsp-spousal-multi-brokerage";
const RRSP_FHSA = "rrsp-fhsa-multi-brokerage";
const MARGIN = "margin-cash-multi-brokerage";
const TFSA_RRSP = "tfsa-rrsp-multi-brokerage";
const ULTIMATE = "ultimate-multi-brokerage";

export const PROVINCES = [
  {
    slug: "british-columbia", name: "British Columbia", code: "BC", kind: "province",
    brackets: [[50363, 5.6], [100728, 7.7], [115648, 10.5], [140430, 12.29], [190405, 14.7], [265545, 16.8], [Infinity, 20.5]],
    intro: "British Columbia has seven tax brackets, more than any province except Newfoundland and Labrador. For 2026 the province raised its lowest rate from 5.06% to 5.60%, so even modest earners pay a little more BC tax than last year. BC parents also have a provincial RESP grant that most of the country doesn't.",
    notes: [
      { h: "BC's lowest rate went up for 2026", body: "BC Budget 2026 raised the first-bracket rate to 5.60% (it was 5.06%). The budget also announced that BC's bracket thresholds won't be raised for inflation from 2027 to 2030, so more of your income can drift into higher brackets over time. That makes the RRSP and FHSA deductions slightly more valuable for BC earners each year." },
      { h: "The BC Training and Education Savings Grant", body: "Children born in 2006 or later who live in BC can get a one-time $1,200 BCTESG paid into an RESP. You don't have to contribute anything to get it. You apply through your RESP provider between the child's 6th and 9th birthdays. It's on top of the federal CESG, so in BC an RESP can collect money from both governments." },
      { h: "A big jump in the middle brackets", body: "BC's rate climbs from 7.70% to 10.50% just above $100,728. If your income is near that line, an RRSP or FHSA contribution that brings your taxable income back under it is worth noticeably more." },
    ],
    picks: [RESP, FAMILY, RRSP],
    // BC Budget 2026 paused bracket indexation for 2027-2030 (gov.bc.ca).
    next: {
      brackets: [[50363, 5.6], [100728, 7.7], [115648, 10.5], [140430, 12.29], [190405, 14.7], [265545, 16.8], [Infinity, 20.5]],
      note: "BC's 2027 brackets are exactly the same as 2026. BC Budget 2026 paused indexing for the 2027 to 2030 tax years, so the thresholds don't rise with inflation. The federal brackets do rise by 2.6%, which nudges a few combined-rate lines up.",
    },
    faqs: [
      ["Did BC tax go up in 2026?", "For most people, slightly. The lowest BC rate rose from 5.06% to 5.60% for 2026, which applies to the first $50,363 of taxable income. The higher brackets kept their rates."],
      ["Can my child get the BC RESP grant?", "If the child was born in 2006 or later and lives in BC, yes. The $1,200 BCTESG is applied for through an RESP provider between the child's 6th and 9th birthdays, and no contribution is required."],
    ],
  },
  {
    slug: "alberta", name: "Alberta", code: "AB", kind: "province",
    brackets: [[61200, 8], [154259, 10], [185111, 12], [246813, 13], [370220, 14], [Infinity, 15]],
    intro: "Alberta has some of the lowest income tax rates in Canada and no provincial sales tax. Since 2025 its first bracket has a lower 8% rate, which applies to the first $61,200 of taxable income in 2026. Because Alberta's provincial rates are low, the RRSP deduction is worth a little less here than in most provinces, which changes the TFSA versus RRSP maths.",
    notes: [
      { h: "The new 8% bracket", body: "Alberta used to have a flat 10% starting rate. From 2025 the first slice of income is taxed at 8%, and for 2026 that slice is the first $61,200. Everyone who files in Alberta benefits from it, whatever their income." },
      { h: "TFSA versus RRSP in a low-tax province", body: "An RRSP deduction saves you tax at your marginal rate today, and the withdrawal is taxed at your rate in retirement. With Alberta's lower provincial rates, the gap between those two rates is often smaller, so the TFSA can be the better first choice for middle incomes. Check both against the table on this page." },
      { h: "No provincial RESP grant", body: "Alberta's old RESP grant (ACES) ended in 2015. Alberta families get the federal CESG (20% on the first $2,500 a year per child) and, for lower incomes, the Canada Learning Bond." },
    ],
    picks: [TFSA_RRSP, RRSP, FHSA],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[62424, 8], [157344, 10], [188813, 12], [251750, 13], [377625, 14], [Infinity, 15]],
      note: "Alberta's 2027 rates stay at 8% to 15%. Its brackets rise 2.0% (Alberta caps indexing at 2%), so the 8% bracket now covers the first $62,424. The federal brackets rise a bit more, 2.6%.",
    },
    faqs: [
      ["What is the lowest tax rate in Alberta for 2026?", "8%, on the first $61,200 of taxable income. Federal tax of 14% applies on top of it, for a combined 22% on that first slice of income above the basic personal amounts."],
      ["Is an RRSP worth it in Alberta?", "It depends on your rate now versus your expected rate in retirement. At $80,000 of income in Alberta your combined marginal rate is about 30.5%, so a $5,000 RRSP contribution saves roughly $1,525 this year."],
    ],
  },
  {
    slug: "saskatchewan", name: "Saskatchewan", code: "SK", kind: "province",
    brackets: [[54532, 10.5], [155805, 12.5], [Infinity, 14.5]],
    intro: "Saskatchewan keeps it simple with just three tax brackets: 10.5%, 12.5% and 14.5%. The middle bracket is very wide, running from $54,533 all the way to $155,805, so most working Saskatchewan investors pay the same provincial rate on their next dollar.",
    notes: [
      { h: "Three brackets, one wide middle", body: "Because the 12.5% bracket covers such a wide income range, your provincial rate barely changes between about $55,000 and $155,000. What moves your combined rate in that range is the federal side (20.5% up to $117,045, then 26%)." },
      { h: "The Saskatchewan RESP grant is paused", body: "Saskatchewan's own RESP grant (SAGES) has been suspended since January 1, 2018. Saskatchewan families still get the federal CESG and, for lower incomes, the Canada Learning Bond." },
      { h: "A good province for planning", body: "With so few bracket changes, it's easy to estimate what an RRSP or FHSA contribution is worth. Just read your rate off the table on this page." },
    ],
    picks: [RRSP_FHSA, TFSA_RRSP, FAMILY],
    // Saskatchewan indexes with the federal factor: 2.6% for 2027 (TaxTips.ca).
    next: {
      brackets: [[55950, 10.5], [159856, 12.5], [Infinity, 14.5]],
      note: "Saskatchewan's rates stay at 10.5%, 12.5% and 14.5% for 2027. The thresholds rise 2.6% for inflation, to $55,950 and $159,856, so a little more of your income is taxed at the lower rates.",
    },
    faqs: [
      ["How many tax brackets does Saskatchewan have?", "Three for 2026: 10.5% up to $54,532, 12.5% up to $155,805, and 14.5% above that."],
      ["Is there a Saskatchewan RESP grant?", "Not right now. The Saskatchewan Advantage Grant for Education Savings (SAGES) has been suspended since 2018, so Saskatchewan RESPs get the federal CESG only."],
    ],
  },
  {
    slug: "manitoba", name: "Manitoba", code: "MB", kind: "province",
    brackets: [[47000, 10.8], [100000, 12.75], [Infinity, 17.4]],
    intro: "Manitoba has three tax brackets, and the top one starts at just $100,000, far lower than in most provinces. Manitoba has also stopped raising its brackets for inflation, so the $47,000 and $100,000 lines stay put while wages rise.",
    notes: [
      { h: "Brackets frozen at $47,000 and $100,000", body: "From the 2025 tax year Manitoba paused indexing its brackets, which is why the thresholds are round numbers. Each year a raise pushes a little more of your income into the next bracket." },
      { h: "17.4% from $100,000", body: "Manitoba's top rate kicks in at $100,000, well before the top bracket in provinces like Ontario or BC. If you earn a bit over $100,000, RRSP and FHSA deductions come off income taxed at 17.4% provincially plus 20.5% or 26% federally." },
      { h: "No provincial RESP grant", body: "Manitoba doesn't add its own RESP grant. Families get the federal CESG of 20% on the first $2,500 a year per child." },
    ],
    picks: [RRSP, RRSP_FHSA, SPOUSAL],
    // Still not indexed for 2027 (TaxTips.ca, Dec 2026). Manitoba's basic
    // personal amount ($15,780) is clawed back between $200,000 and $400,000
    // of net income, which raises the marginal rate in that range.
    bpaPhaseOut: { from: 200000, to: 400000, amount: 15780, rate: 10.8 },
    next: {
      brackets: [[47000, 10.8], [100000, 12.75], [Infinity, 17.4]],
      note: "Manitoba's 2027 brackets are the same as 2026, with the same 10.8%, 12.75% and 17.4% rates. The province is still not indexing them for inflation. Only the federal brackets move, up 2.6%.",
    },
    faqs: [
      ["When does Manitoba's top tax rate start?", "At $100,000 of taxable income for 2026. Income above that is taxed at 17.4% by Manitoba, plus the federal rate."],
      ["Why haven't Manitoba's brackets changed?", "Manitoba paused bracket indexation starting with the 2025 tax year, so the thresholds stayed at $47,000 and $100,000 for 2026."],
    ],
  },
  {
    slug: "ontario", name: "Ontario", code: "ON", kind: "province",
    brackets: [[53891, 5.05], [107785, 9.15], [150000, 11.16], [220000, 12.16], [Infinity, 13.16]],
    surtax: true,
    intro: "Ontario has five tax brackets plus a surtax on higher incomes, which is why its middle and upper marginal rates jump faster than most provinces. Once the surtax applies, Ontario's top effective rate is 20.53%, not the 13.16% you see in the bracket table.",
    notes: [
      { h: "The Ontario surtax", body: "Ontario adds 20% to your Ontario tax above a first threshold and a further 36% above a second one (56% in total). With only the basic personal amount, that starts at roughly $94,907 and $111,785 of taxable income in 2026. That's why the combined rate leaps from about 31% to over 43% in that range, and why RRSP contributions are worth so much there." },
      { h: "The Ontario Health Premium", body: "Ontario also collects a health premium of up to $900 a year through your tax return, for taxable income over $20,000. It isn't part of the bracket rates on this page." },
      { h: "Where an RRSP pays off most", body: "If your taxable income is between about $95,000 and $120,000, each $1,000 you deduct saves about $310 to $430, depending on where you sit. That's the sweet spot to bring income down with RRSP or FHSA contributions." },
    ],
    picks: [RRSP, RRSP_FHSA, ULTIMATE],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[55023, 5.05], [110049, 9.15], [150000, 11.16], [220000, 12.16], [Infinity, 13.16]],
      note: "Ontario's rates stay the same for 2027. The first two brackets rise 2.1% for inflation, to $55,023 and $110,049, but the $150,000 and $220,000 lines are never indexed and stay put. The surtax and the Ontario Health Premium still apply on top.",
    },
    faqs: [
      ["What is the top tax rate in Ontario for 2026?", "53.53% combined: 33% federal plus 20.53% Ontario (the 13.16% top rate with the 56% surtax on top). It applies to taxable income over $258,482."],
      ["Does the Ontario surtax make RRSP refunds bigger?", "Yes. In the surtax range each dollar you deduct also saves surtax, so the refund is bigger than the bracket rate alone suggests."],
    ],
  },
  {
    slug: "quebec", name: "Quebec", code: "QC", kind: "province",
    brackets: [[54345, 14], [108680, 19], [132245, 24], [Infinity, 25.75]],
    quebec: true,
    intro: "Quebec is the only province that runs its own income tax return. You file the federal T1 with the CRA and a separate TP-1 with Revenu Québec. Quebec's provincial rates are the highest in Canada, but Quebec residents get a 16.5% abatement off their federal tax, and Quebec RESPs collect an extra provincial grant.",
    notes: [
      { h: "Two returns and the federal abatement", body: "Because Quebec collects its own income tax, federal tax for Quebec residents is reduced by 16.5% (the Quebec abatement). The combined rates on this page already include that. Your RRSP and FHSA deductions are claimed on both returns, so they reduce both taxes." },
      { h: "The Quebec Education Savings Incentive (QESI)", body: "Quebec adds 10% on top of the federal CESG, on up to $2,500 of RESP contributions a year per child (up to $250 a year), with more for lower-income families. Over a child's life it can add up to $3,600 to the RESP." },
      { h: "RRSP withdrawals are withheld differently", body: "When you take money out of an RRSP in Quebec, the federal withholding is lower than in the rest of Canada, and Quebec withholds its own provincial tax on top. Your tracker's notes flag this, and the real tax is settled when you file both returns." },
    ],
    picks: [RESP, FAMILY, RRSP],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1 (QC: Finances Québec, Dec 10 2026).
    next: {
      brackets: [[56055, 14], [112105, 19], [136410, 24], [Infinity, 25.75]],
      note: "Quebec's rates stay at 14%, 19%, 24% and 25.75% for 2027. Finances Québec raised the brackets 3.15% for inflation (announced December 10, 2026), more than the 2.6% federal increase. The 16.5% federal abatement still applies.",
    },
    faqs: [
      ["Why is Quebec tax different?", "Quebec runs its own income tax system. Residents file a provincial return (TP-1) with Revenu Québec as well as the federal return, and their federal tax is cut by a 16.5% abatement."],
      ["Do Quebec RESPs get more grant money?", "Yes. On top of the federal CESG, the QESI adds 10% of contributions (up to $250 a year per child, more for lower incomes), up to $3,600 per child."],
    ],
  },
  {
    slug: "new-brunswick", name: "New Brunswick", code: "NB", kind: "province",
    brackets: [[52333, 9.4], [104666, 14], [193861, 16], [Infinity, 19.5]],
    intro: "New Brunswick has four tax brackets, and its second bracket jumps straight from 9.4% to 14% at $52,334. That makes New Brunswick one of the provinces where middle-income earners get the most from an RRSP deduction.",
    notes: [
      { h: "A steep second bracket", body: "Going from 9.4% to 14% is one of the biggest jumps between a first and second bracket anywhere in Canada. Combined with the federal rate, a New Brunswick investor at $80,000 is at about 34.5% on the next dollar." },
      { h: "RRSP versus TFSA at middle incomes", body: "Because New Brunswick's middle bracket is high, an RRSP deduction at $55,000 to $105,000 often saves more than you'd pay on the withdrawal in a lower-income retirement. Many people in that range lean RRSP first, TFSA second." },
      { h: "No provincial RESP grant", body: "New Brunswick doesn't add its own RESP grant, so RESPs here collect the federal CESG (and the Canada Learning Bond for lower incomes)." },
    ],
    picks: [RRSP, TFSA_RRSP, RRSP_FHSA],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[53693, 9.4], [107388, 14], [198902, 16], [Infinity, 19.5]],
      note: "New Brunswick's rates stay at 9.4%, 14%, 16% and 19.5% for 2027. The brackets rise 2.6% for inflation, the same as the federal ones.",
    },
    faqs: [
      ["What are New Brunswick's tax brackets for 2026?", "9.4% up to $52,333, 14% up to $104,666, 16% up to $193,861, and 19.5% above that."],
      ["How much does an RRSP save in New Brunswick?", "At $80,000 of taxable income the combined marginal rate is about 34.5%, so a $5,000 RRSP contribution saves roughly $1,725."],
    ],
  },
  {
    slug: "nova-scotia", name: "Nova Scotia", code: "NS", kind: "province",
    brackets: [[30995, 8.79], [61991, 14.95], [97417, 16.67], [157124, 17.5], [Infinity, 21]],
    intro: "Nova Scotia's tax brackets start rising early: the second bracket, at 14.95%, begins at just $30,996. For 2026 Nova Scotia also started raising its brackets with inflation for the first time, after years of keeping them fixed.",
    notes: [
      { h: "Brackets now move with inflation", body: "Nova Scotia began indexing its tax brackets in 2026 (by 1.6%), so thresholds are no longer frozen. The bracket lines on this page will change a little every January." },
      { h: "Higher rates at lower incomes", body: "With a 14.95% rate from about $31,000 and 16.67% from about $62,000, Nova Scotia investors reach a 37% combined rate on the next dollar at incomes many other provinces tax at around 30%. RRSP and FHSA deductions go further here." },
      { h: "One of Canada's highest top rates", body: "Nova Scotia's 21% top rate gives a 54% combined top rate, second only to Newfoundland and Labrador." },
    ],
    picks: [RRSP, RRSP_FHSA, FHSA],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[32080, 8.79], [64160, 14.95], [100827, 16.67], [162624, 17.5], [Infinity, 21]],
      note: "Nova Scotia's rates stay the same for 2027, and its brackets rise 3.5% for inflation, one of the bigger increases in Canada. The first bracket now ends at $32,080.",
    },
    faqs: [
      ["What is the top tax rate in Nova Scotia?", "54% combined for 2026: 33% federal plus 21% Nova Scotia, on taxable income over $258,482."],
      ["Are Nova Scotia tax brackets indexed now?", "Yes. Starting in 2026, Nova Scotia raises its brackets with inflation each year (1.6% for 2026)."],
    ],
  },
  {
    slug: "prince-edward-island", name: "Prince Edward Island", code: "PE", kind: "province",
    brackets: [[33928, 9.5], [65820, 13.47], [106890, 16.6], [142520, 17.62], [200000, 19], [Infinity, 20]],
    intro: "Prince Edward Island has six tax brackets for 2026, after adding a new 20% rate on taxable income over $200,000 from January 1, 2026. Like Nova Scotia, PEI's rates rise quickly at modest incomes.",
    notes: [
      { h: "A new top bracket for 2026", body: "From January 1, 2026, PEI taxes income over $200,000 at 20%, up from 19%. That puts PEI's top combined rate at 53%." },
      { h: "Rates climb fast", body: "PEI's rate goes from 9.5% to 13.47% at $33,929 and to 16.6% at $65,821. For an investor earning $80,000, that's a combined rate of about 37% on the next dollar, so an RRSP or FHSA deduction is worth more than in most provinces at the same income." },
      { h: "No provincial RESP grant", body: "PEI doesn't add its own RESP grant. RESPs here collect the federal CESG and the Canada Learning Bond for lower incomes." },
    ],
    picks: [RRSP, RRSP_FHSA, TFSA_RRSP],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[33928, 9.5], [65820, 13.47], [106890, 16.6], [142520, 17.62], [200000, 19], [Infinity, 20]],
      note: "PEI's 2027 brackets and rates are exactly the same as 2026. The province is not raising them for inflation this year. Only the federal brackets move, up 2.6%.",
    },
    faqs: [
      ["Did PEI add a new tax bracket in 2026?", "Yes. From January 1, 2026, taxable income over $200,000 is taxed at 20% provincially (it was 19%)."],
      ["How much does an RRSP save in PEI?", "At $80,000 of taxable income the combined marginal rate is about 37.1%, so a $5,000 RRSP contribution saves roughly $1,855."],
    ],
  },
  {
    slug: "newfoundland-and-labrador", name: "Newfoundland and Labrador", code: "NL", kind: "province",
    brackets: [[44678, 8.7], [89354, 14.5], [159528, 15.8], [223340, 17.8], [285319, 19.8], [570638, 20.8], [1141275, 21.3], [Infinity, 21.8]],
    intro: "Newfoundland and Labrador has eight tax brackets, the most in Canada, and the highest top rate: 54.8% combined on income over $1,141,275. For most investors, though, the brackets that matter are the first two, 8.7% and 14.5%.",
    notes: [
      { h: "Eight brackets", body: "The extra brackets only start above $223,340, so most people in the province deal with the 8.7%, 14.5% and 15.8% rates. Read your rate off the table for your income." },
      { h: "Canada's highest top rate", body: "At 21.8% provincially, NL's top rate gives a combined 54.8%, the highest in the country. For high earners, every RRSP dollar deducted saves more than half a dollar of tax." },
      { h: "Northern Labrador", body: "If you live in a prescribed northern zone in Labrador for at least six months in a row, you may also be able to claim the northern residents deduction on Line 25500 of your federal return." },
    ],
    picks: [RRSP, SPOUSAL, TFSA_RRSP],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[46152, 8.7], [92303, 14.5], [164792, 15.8], [230710, 17.8], [294734, 19.8], [589469, 20.8], [1178938, 21.3], [Infinity, 21.8]],
      note: "Newfoundland and Labrador's eight rates stay the same for 2027. The brackets rise 3.3% for inflation, so the 8.7% bracket now covers the first $46,152.",
    },
    faqs: [
      ["What is the highest tax rate in Canada?", "Newfoundland and Labrador's, at 54.8% combined (33% federal plus 21.8% provincial) on taxable income over $1,141,275 in 2026."],
      ["How many tax brackets does Newfoundland and Labrador have?", "Eight for 2026, from 8.7% on the first $44,678 up to 21.8% above $1,141,275."],
    ],
  },
  {
    slug: "yukon", name: "Yukon", code: "YT", kind: "territory",
    // Yukon's basic personal amount follows the federal one, so its extra
    // part phases out over the same range (adds about 0.13%).
    bpaFollowsFederal: 6.4,
    brackets: [[58523, 6.4], [117045, 9], [181440, 10.9], [500000, 12.8], [Infinity, 15]],
    north: true,
    intro: "Yukon's tax brackets line up with the federal ones up to $181,440, which makes Yukon tax easy to estimate: the federal and territorial rates change at the same incomes. Yukon residents can also claim the northern residents deduction.",
    notes: [
      { h: "Brackets that match the federal ones", body: "Yukon's 6.4%, 9% and 10.9% brackets end at the same $58,523, $117,045 and $181,440 as the federal brackets. The 12.8% rate then runs all the way to $500,000, and only income above that is taxed at 15%." },
      { h: "The northern residents deduction", body: "If you've lived in a prescribed northern zone (all of Yukon qualifies) for at least six consecutive months, you can claim a residency deduction and, in some cases, a travel deduction on Line 25500. It lowers your taxable income, just like an RRSP contribution." },
      { h: "A moderate top rate", body: "Yukon's combined top rate is 48%, and it only applies above $500,000, so high earners in Yukon keep more than in most provinces." },
    ],
    picks: [TFSA_RRSP, RRSP, FHSA],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[60044, 6.4], [120088, 9], [186157, 10.9], [500000, 12.8], [Infinity, 15]],
      note: "Yukon's rates stay the same for 2027. Its first three brackets rise 2.6% along with the federal ones, so they still line up. The $500,000 line for the 15% top rate is not indexed.",
    },
    faqs: [
      ["Do Yukon tax brackets match the federal ones?", "Up to $181,440, yes. Yukon's first three brackets end at the same incomes as the federal brackets for 2026."],
      ["Can Yukon residents claim the northern residents deduction?", "Yes. All of Yukon is in a prescribed northern zone, so residents who've lived there at least six months in a row can claim it on Line 25500."],
    ],
  },
  {
    slug: "northwest-territories", name: "Northwest Territories", code: "NT", kind: "territory",
    brackets: [[53003, 5.9], [106009, 8.6], [172346, 12.2], [Infinity, 14.05]],
    north: true,
    intro: "The Northwest Territories has four tax brackets and some of the lowest rates in Canada, starting at 5.9%. Add the northern residents deduction, and NWT investors often pay noticeably less tax than people with the same income in the south.",
    notes: [
      { h: "Low rates up to about $106,000", body: "The NWT taxes the first $53,003 at 5.9% and the next slice to $106,009 at 8.6%. Combined with federal tax, that's about 29% on the next dollar at $80,000." },
      { h: "The northern residents deduction", body: "All of the NWT is in a prescribed northern zone. After six consecutive months living there you can claim the residency deduction (and sometimes a travel deduction) on Line 25500, which lowers taxable income on top of any RRSP or FHSA deduction." },
      { h: "TFSA often goes first", body: "Because NWT rates are low at middle incomes, the RRSP deduction is worth a bit less than in most provinces. If you expect to retire somewhere with higher taxes, the TFSA can be the smarter first stop. Check both with the table here." },
    ],
    picks: [TFSA_RRSP, FHSA, FAMILY],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[54381, 5.9], [108765, 8.6], [176827, 12.2], [Infinity, 14.05]],
      note: "The NWT's rates stay at 5.9%, 8.6%, 12.2% and 14.05% for 2027. The brackets rise 2.6% for inflation, the same as the federal ones.",
    },
    faqs: [
      ["What are the Northwest Territories tax brackets for 2026?", "5.9% up to $53,003, 8.6% up to $106,009, 12.2% up to $172,346, and 14.05% above that."],
      ["What is the top tax rate in the NWT?", "47.05% combined for 2026: 33% federal plus 14.05% territorial, on taxable income over $258,482."],
    ],
  },
  {
    slug: "nunavut", name: "Nunavut", code: "NU", kind: "territory",
    brackets: [[55801, 4], [111602, 7], [181439, 9], [Infinity, 11.5]],
    north: true,
    intro: "Nunavut has the lowest income tax rates in Canada: 4% on the first $55,801 and a top rate of just 11.5%. Its 44.5% combined top rate is the lowest in the country, and residents can also claim the northern residents deduction.",
    notes: [
      { h: "Canada's lowest rates", body: "At 4%, 7%, 9% and 11.5%, Nunavut's rates are the lowest of any province or territory. A Nunavut investor earning $80,000 pays about 27.5% combined on the next dollar." },
      { h: "The northern residents deduction", body: "All of Nunavut is in a prescribed northern zone. After six consecutive months living there you can claim the residency deduction (and sometimes a travel deduction) on Line 25500." },
      { h: "Think about where you'll retire", body: "With such low rates, an RRSP deduction in Nunavut saves less now than it would elsewhere. If you plan to retire in a higher-tax province, the withdrawal could be taxed at a higher rate than you saved, which is a point in favour of the TFSA first." },
    ],
    picks: [TFSA_RRSP, FHSA, RESP],
    // 2027: CRA T4127, 124th edition (Jan 1 2027), Table 8.1.
    next: {
      brackets: [[57252, 4], [114503, 7], [186156, 9], [Infinity, 11.5]],
      note: "Nunavut keeps Canada's lowest rates for 2027: 4%, 7%, 9% and 11.5%. The brackets rise 2.6% for inflation, the same as the federal ones.",
    },
    faqs: [
      ["Which province or territory has the lowest income tax?", "Nunavut. Its 2026 rates start at 4% and top out at 11.5%, for a 44.5% combined top rate, the lowest in Canada."],
      ["Is an RRSP worth it in Nunavut?", "It can be, but it saves less than in the south. At $80,000 the combined marginal rate is about 27.5%, so a $5,000 RRSP contribution saves roughly $1,375. Compare that with the rate you expect in retirement."],
    ],
  },
];

export const provinceBySlug = (slug) => PROVINCES.find((p) => p.slug === slug);

const money = (n) => "$" + Math.round(n).toLocaleString("en-CA");
export { money };

const pctText = (n) => `${Number(n.toFixed(2))}%`;

// Google shows about 60 characters of a title. Lead with the search term
// ("Ontario tax brackets 2026") and add the hook only when it fits.
export function provinceMeta(p) {
  const long = `${p.name} Tax Brackets ${TAX_YEAR}: Combined Rates & RRSP Savings`;
  const short = `${p.name} Tax Brackets ${TAX_YEAR} & Combined Rates`;
  const level = p.kind === "territory" ? "territorial" : "provincial";
  const r80 = combinedRate(p, 80000);
  if (p.next) {
    // Provinces with confirmed 2027 brackets: searchers type "<province> tax
    // brackets 2026", "... 2027" and "<province> marginal tax rates".
    const label = p.code === "BC" ? "BC" : p.code === "PE" ? "PEI" : p.name;
    const rise = Number(((p.next.brackets[0][0] / p.brackets[0][0] - 1) * 100).toFixed(2));
    const titles = [
      `${label} Tax Brackets & Marginal Tax Rates ${TAX_YEAR} & ${NEXT_YEAR}`,
      `${label} Tax Brackets & Rates ${TAX_YEAR} & ${NEXT_YEAR}`,
      `${label} Tax Brackets ${TAX_YEAR} & ${NEXT_YEAR}`,
    ];
    const bands = hasBands(p) ? marginalBands(p) : null;
    const same = JSON.stringify(p.next.brackets) === JSON.stringify(p.brackets);
    return {
      title: titles.find((t) => t.length <= 60) || titles[2],
      description: `${p.name} ${TAX_YEAR} & ${NEXT_YEAR}: ${p.brackets.length > 4 ? `${p.brackets.length} ${level} brackets from ${pctText(p.brackets[0][1])} to ${pctText(p.brackets[p.brackets.length - 1][1])}` : `${p.brackets.map(([, r]) => pctText(r)).join(", ")} ${level} brackets`} (${same ? `unchanged for ${NEXT_YEAR}` : `indexed ${rise}% for ${NEXT_YEAR}`}), ${bands ? `combined rates from ${pctText(bands[0][2])} to ${pctText(Math.max(...bands.map((b) => b[2])))}` : `about ${pctText(r80)} at $80,000, ${pctText(topRate(p))} top rate`}${p.name.length > 16 ? "" : ", and what an RRSP saves"}.`,
    };
  }
  return {
    title: long.length <= 60 ? long : short.length <= 60 ? short : `${p.name} Tax Brackets ${TAX_YEAR}`,
    // Real numbers in the snippet: searchers can see the answer is here.
    description: `${p.name} ${TAX_YEAR}: ${p.brackets.length} ${level} brackets from ${pctText(p.brackets[0][1])}, ${pctText(topRate(p))} top combined rate, about ${pctText(r80)} at $80,000. See what an RRSP or FHSA saves you.`,
  };
}

// Questions shown (and marked up as FAQPage) on every province page, worked
// out from that province's own brackets, followed by its hand-written ones.
export function provinceFaqs(p) {
  const level = p.kind === "territory" ? "territorial" : "provincial";
  let from = 0;
  const list = p.brackets.map(([upTo, rate]) => {
    const part = upTo === Infinity ? `${pctText(rate)} over ${money(from)}` : `${pctText(rate)} ${from === 0 ? "up to" : "to"} ${money(upTo)}`;
    from = upTo;
    return part;
  }).join(", ");
  const r80 = combinedRate(p, 80000);
  const r120 = combinedRate(p, 120000);
  const auto = [
    [`What are the ${TAX_YEAR} ${p.name} tax brackets?`,
      `${p.name} has ${p.brackets.length} ${level} tax brackets for ${TAX_YEAR}: ${list}.${p.surtax ? " Higher incomes also pay the Ontario surtax." : ""} Federal tax is charged on top of these${p.quebec ? ", reduced by the 16.5% Quebec abatement" : ""}.`],
    [`What is the combined marginal tax rate on $80,000 in ${p.name}?`,
      `About ${pctText(r80)} in ${TAX_YEAR} (federal plus ${level}), for a single filer with employment or interest income and only the basic personal amounts. At $120,000 it is about ${pctText(r120)}.`],
    [`How much does a ${money(RRSP_EXAMPLE)} RRSP contribution save in ${p.name}?`,
      `About ${money((RRSP_EXAMPLE * r80) / 100)} at $80,000 of taxable income and about ${money((RRSP_EXAMPLE * r120) / 100)} at $120,000, if the deduction stays within one bracket. An FHSA deduction saves the same amount.`],
  ];
  if (p.next) {
    let f2 = 0;
    const list2 = p.next.brackets.map(([upTo, rate]) => {
      const part = upTo === Infinity ? `${pctText(rate)} over ${money(f2)}` : `${pctText(rate)} ${f2 === 0 ? "up to" : "to"} ${money(upTo)}`;
      f2 = upTo;
      return part;
    }).join(", ");
    auto.splice(1, 0, [`What are the ${NEXT_YEAR} ${p.name} tax brackets?`, `${p.next.note} The ${NEXT_YEAR} ${level} brackets: ${list2}.`]);
  }
  return [...auto, ...p.faqs];
}

// The /provinces hub: "Tax & Investing Guide for Every Province". The
// visible heading lives in src/pages/Provinces.jsx (HUB_HEADING); the Google
// title is here. Lino may still change either wording.
export const PROVINCES_HUB_META = {
  image: "/resources/canadian-tax-guide-banner.jpg",
  title: `Canadian Tax Brackets by Province: ${TAX_YEAR} & ${NEXT_YEAR} | MapleSheet`,
  description: `Compare ${TAX_YEAR} & ${NEXT_YEAR} tax brackets in all 13 provinces and territories, your combined rate, what an RRSP or FHSA saves, and how capital gains and dividends are taxed.`,
};

// Incomes used in the hub's "what you'd pay on your next dollar" table.
export const HUB_INCOMES = [60000, 100000, 150000];

// Taxable income at which the top combined rate starts (both the federal
// and the provincial top brackets reached).
export function topRateFrom(p, year = TAX_YEAR) {
  const fed = year === NEXT_YEAR ? FEDERAL_BRACKETS_NEXT : FEDERAL_BRACKETS;
  const prov = year === NEXT_YEAR && p.next ? p.next.brackets : p.brackets;
  return Math.max(fed[fed.length - 2][0], prov[prov.length - 2][0]);
}

// Federal dividend gross-up and credit, unchanged since 2018/2019 and the
// same for 2026 and 2027 (TaxTips.ca, CRA). Provinces add their own credit.
export const DIVIDENDS = {
  eligible: { grossUp: 38, fedCredit: 15.0198 },
  nonEligible: { grossUp: 15, fedCredit: 9.0301 },
};

// Questions on the hub (shown, and marked up as FAQPage). Worked out from
// the same data as the tables so they can't disagree.
export function hubFaqs() {
  const byTop = [...PROVINCES].sort((a, b) => topRate(a) - topRate(b));
  const low = byTop[0], high = byTop[byTop.length - 1];
  const r = (p) => `${Number(topRate(p).toFixed(2))}%`;
  const half = (p) => `${Number((topRate(p) / 2).toFixed(2))}%`;
  const pay = PROVINCES.map((p) => [p, takeHome(p, 50000).takeHome]).sort((a, b) => b[1] - a[1]);
  const prov = pay.filter(([p]) => p.kind === "province");
  return [
    [`Which province has the highest take-home pay on $50,000?`,
      `For ${TAX_YEAR}, on a $50,000 salary, ${pay[0][0].name} leaves the most: about ${money(pay[0][1])} after income tax, CPP and EI. Among the provinces, ${prov[0][0].name} (about ${money(prov[0][1])}) and ${prov[1][0].name} (about ${money(prov[1][1])}) come out ahead, and ${prov[prov.length - 1][0].name} (about ${money(prov[prov.length - 1][1])}) leaves the least. Use the calculator on this page for your own salary.`],
    ["Which province has the lowest income tax in Canada?",
      `${low.name}. Its ${TAX_YEAR} rates start at ${low.brackets[0][1]}% and its top combined rate (federal plus ${low.kind === "territory" ? "territorial" : "provincial"}) is ${r(low)}, the lowest in the country. Among the provinces, ${byTop.find((p) => p.kind === "province").name} has the lowest top rate, at ${r(byTop.find((p) => p.kind === "province"))}.`],
    ["Which province has the highest income tax rate?",
      `${high.name}, with a top combined rate of ${r(high)} for ${TAX_YEAR}. It applies above ${money(topRateFrom(high))} of taxable income.`],
    ["Are TFSA, RRSP and FHSA limits different in each province?",
      `No. The CRA sets them for all of Canada: TFSA room is $7,000 for ${TAX_YEAR} and $7,500 for ${NEXT_YEAR}, the RRSP limit is $33,810 for ${TAX_YEAR}, and the FHSA allows $8,000 a year up to $40,000. What changes by province is the tax rate, which decides how much an RRSP or FHSA deduction gives back.`],
    ["Which year's brackets apply to an RRSP contribution made in early " + NEXT_YEAR + "?",
      `Contributions made in the first 60 days of ${NEXT_YEAR} can be deducted on your ${TAX_YEAR} return, so they save tax at your ${TAX_YEAR} rate. Contributions made later in ${NEXT_YEAR} go on your ${NEXT_YEAR} return and use the ${NEXT_YEAR} brackets.`],
    ["How are capital gains taxed in Canada in " + TAX_YEAR + "?",
      `Half of a capital gain is added to your taxable income, so you pay half your marginal rate on it. The planned increase to two-thirds was cancelled in March 2025. The top rate on capital gains runs from ${half(low)} in ${low.name} to ${half(high)} in ${high.name}. Gains inside a TFSA, RRSP or FHSA aren't taxed when you sell.`],
    ["How are Canadian dividends taxed?",
      `Eligible dividends from Canadian companies are grossed up by ${DIVIDENDS.eligible.grossUp}% and then earn a federal dividend tax credit of ${DIVIDENDS.eligible.fedCredit}% of the grossed-up amount, plus a provincial credit that differs in each province. That makes them taxed at a lower rate than salary or interest, and in some provinces the rate is close to zero or even negative at lower incomes. Foreign dividends, such as US dividends, get no credit and are taxed at your full rate.`],
  ];
}

// ─── Take-home pay calculator (Canadian Tax Guide page) ────────────
// Employment income, 2026, single, under 65, no other credits. Follows the
// CRA's payroll formulas (T4127, 122nd and 123rd editions, 2026) on an
// annual basis, and Revenu Québec's 2026 figures for Quebec. Low-income
// reductions other than Ontario's aren't included.
export const PAY = {
  year: TAX_YEAR,
  cpp: { ympe: 74600, yampe: 85000, exempt: 3500, rate: 5.95, base: 4.95, rate2: 4 },
  qpp: { rate: 6.3, base: 5.3 },
  ei: { max: 68900, rate: 1.63, rateQC: 1.3 },
  qpip: { max: 103000, rate: 0.43 },
  cea: 1501,
  fedBpa: [16452, 14829],
  // Basic personal amounts (T4127 Table 8.2; NL after July 2026, QC from
  // Revenu Québec). MB and YT use formulas below.
  bpa: { AB: 22769, BC: 13216, NB: 13664, NL: 13094, NS: 11932, NT: 18198, NU: 19659, ON: 12989, PE: 15000, SK: 20381, QC: 18952 },
  on: { surtax: [5818, 7446], reduction: 300 },
  qcWorker: { rate: 6, max: 1450 },
};

const bracketTax = (brackets, ti) => {
  let tax = 0, from = 0;
  for (const [upTo, rate] of brackets) {
    if (ti > from) tax += (Math.min(ti, upTo) - from) * rate / 100;
    from = upTo;
  }
  return tax;
};

const ohp = (a) => a <= 20000 ? 0 : a <= 36000 ? Math.min(300, 0.06 * (a - 20000))
  : a <= 48000 ? Math.min(450, 300 + 0.06 * (a - 36000)) : a <= 72000 ? Math.min(600, 450 + 0.25 * (a - 48000))
  : a <= 200000 ? Math.min(750, 600 + 0.25 * (a - 72000)) : Math.min(900, 750 + 0.25 * (a - 200000));

// Everything that comes off a year's pay in province p, from gross
// employment income. Returns dollars, rounded to cents. `rrsp` is an RRSP
// deduction: it lowers taxable income (and so income tax, the Ontario Health
// Premium and income-tested amounts) but not CPP/QPP, EI or QPIP, which are
// worked out on gross pay. `other` is extra taxable income on top of pay
// (e.g. the taxable half of a capital gain), also with no CPP/EI.
export function takeHome(p, income, rrsp = 0, other = 0) {
  const g = Math.max(0, income);
  const qc = p.code === "QC";
  const c = PAY.cpp;
  const pensionable = Math.max(0, Math.min(g, c.ympe) - c.exempt);
  const rate = qc ? PAY.qpp.rate : c.rate, baseRate = qc ? PAY.qpp.base : c.base;
  const pen1 = pensionable * rate / 100;
  const pen2 = Math.max(0, Math.min(g, c.yampe) - c.ympe) * c.rate2 / 100;
  const penBase = pen1 * baseRate / rate;
  const ei = Math.min(g, PAY.ei.max) * (qc ? PAY.ei.rateQC : PAY.ei.rate) / 100;
  const qpip = qc ? Math.min(g, PAY.qpip.max) * PAY.qpip.rate / 100 : 0;
  // Enhanced CPP/QPP and CPP2/QPP2 are deducted from income.
  const ti = Math.max(0, g - (pen1 - penBase) - pen2 - Math.max(0, rrsp) + Math.max(0, other));

  const [bMax, bMin] = PAY.fedBpa;
  const [f1, f2] = [FEDERAL_BRACKETS[2][0], FEDERAL_BRACKETS[3][0]];
  const fedBpa = ti <= f1 ? bMax : ti >= f2 ? bMin : bMax - (ti - f1) * (bMax - bMin) / (f2 - f1);
  const cea = Math.min(g, PAY.cea);
  let fed = bracketTax(FEDERAL_BRACKETS, ti) - 0.14 * (fedBpa + cea + penBase + ei + qpip);
  fed = Math.max(0, fed);
  if (qc) fed *= 1 - 0.165;

  let prov;
  const low = p.brackets[0][1] / 100;
  if (qc) {
    const tiQ = Math.max(0, ti - Math.min(g * PAY.qcWorker.rate / 100, PAY.qcWorker.max));
    prov = Math.max(0, bracketTax(p.brackets, tiQ) - 0.14 * PAY.bpa.QC);
  } else {
    let bpa = PAY.bpa[p.code];
    if (p.code === "MB") bpa = ti <= 200000 ? 15780 : ti >= 400000 ? 0 : 15780 - (ti - 200000) * 15780 / 200000;
    if (p.code === "YT") bpa = fedBpa;
    const credits = bpa + penBase + ei + (p.code === "YT" ? cea : 0);
    prov = Math.max(0, bracketTax(p.brackets, ti) - low * credits);
    if (p.code === "ON") {
      const [s1, s2] = PAY.on.surtax;
      const surtax = Math.max(0, prov - s1) * 0.2 + Math.max(0, prov - s2) * 0.36;
      const basic = prov + surtax;
      const reduction = Math.max(0, Math.min(basic, 2 * PAY.on.reduction - basic));
      prov = basic - reduction + ohp(ti);
    }
  }
  const r = (n) => Math.round(n * 100) / 100;
  const pension = pen1 + pen2;
  const insurance = ei + qpip;
  const total = fed + prov + pension + insurance;
  return { income: g, federal: r(fed), provincial: r(prov), pension: r(pension), insurance: r(insurance), total: r(total), takeHome: r(g - total), avgRate: g ? r((total / g) * 100) : 0 };
}

// Rate on the next $100 of pay, income tax only (no CPP/EI).
export function payMarginal(p, income) {
  const a = takeHome(p, income), b = takeHome(p, income + 100);
  return Math.round((b.federal + b.provincial - a.federal - a.provincial) * 100) / 100;
}

// Stand-alone page for the calculator: /provinces/take-home-pay-calculator.
export const CALC_SLUG = "take-home-pay-calculator";
export const CALC_META = {
  image: "/resources/calc-take-home-pay.jpg",
  title: `Take-Home Pay Calculator by Province (${TAX_YEAR}) | MapleSheet`,
  description: `Free ${TAX_YEAR} take-home pay calculator for Canada. Enter your salary and compare income tax, CPP or QPP and EI in any 3 provinces or territories side by side.`,
};

// ─── RRSP tax savings calculator (/provinces/rrsp-tax-savings-calculator) ─
// How much income tax an RRSP deduction saves, from takeHome() with and
// without the deduction. Limits and deadline: CRA "MP, DB, RRSP, DPSP, ALDA,
// TFSA limits, YMPE and the YAMPE" and "How contributions affect your RRSP
// deduction limit" (checked Dec 23, 2026). Update every January.
export const RRSP_RULES = {
  year: TAX_YEAR,
  limit: 33810,          // 2026 RRSP dollar limit
  nextLimit: 35390,      // 2027
  deadline: "March 1, 2027", // last day to contribute for the 2026 tax year
  pct: 18,               // % of last year's earned income
  cushion: 2000,         // over-contribution allowed before the 1%/month tax
};

export function rrspSavings(p, income, amount) {
  const a = Math.max(0, Math.min(amount, income));
  const before = takeHome(p, income), after = takeHome(p, income, a);
  const r = (n) => Math.round(n * 100) / 100;
  const federal = r(before.federal - after.federal);
  const provincial = r(before.provincial - after.provincial);
  const saved = r(federal + provincial);
  return { amount: a, federal, provincial, saved, rate: a ? r((saved / a) * 100) : 0, taxBefore: r(before.federal + before.provincial), taxAfter: r(after.federal + after.provincial), netCost: r(a - saved) };
}

// FHSA: CRA "Contributing to your FHSA" and "Tax deductions for FHSA
// contributions" (checked Dec 23, 2026). Unlike the RRSP there's no 60-day
// window: contributions count for the calendar year they're made in.
export const FHSA_RULES = {
  year: TAX_YEAR,
  limit: 8000,           // participation room each year
  carry: 8000,           // most unused room you can carry forward
  lifetime: 40000,
  deadline: "December 31, 2026",
};

export const FHSA_CALC_SLUG = "fhsa-tax-savings-calculator";
export const FHSA_CALC_META = {
  image: "/resources/calc-fhsa-tax-savings.jpg",
  title: `FHSA Tax Savings Calculator by Province (${TAX_YEAR}) | MapleSheet`,
  description: `Free ${TAX_YEAR} FHSA tax savings calculator for Canada. See how much tax your First Home Savings Account contribution saves in your province. $8,000 a year, $40,000 lifetime, deadline ${FHSA_RULES.deadline}.`,
};

export const RRSP_CALC_SLUG = "rrsp-tax-savings-calculator";
export const RRSP_CALC_META = {
  image: "/resources/calc-rrsp-tax-savings.jpg",
  title: `RRSP Tax Savings Calculator by Province (${TAX_YEAR}) | MapleSheet`,
  description: `Free ${TAX_YEAR} RRSP tax savings calculator for Canada. Enter your income, province and RRSP contribution to see your estimated tax refund. Deadline: ${RRSP_RULES.deadline}.`,
};

// ─── Income tax rate calculator (/provinces/tax-rate-calculator) ────
// Marginal and average income tax rates at one salary, from takeHome().
export function taxRates(p, income) {
  const base = takeHome(p, income);
  const tax = base.federal + base.provincial;
  const plus = (other) => { const x = takeHome(p, income, 0, other); return x.federal + x.provincial - tax; };
  const r = (n) => Math.round(n * 100) / 100;
  return {
    tax: r(tax), federal: base.federal, provincial: base.provincial,
    average: income ? r((tax / income) * 100) : 0,
    marginal: r(plus(100)),                // next $100 of ordinary income: interest, salary, RRSP withdrawals
    capitalGains: r(plus(50)),             // next $100 of capital gain, half taxable
    fedRate: rateAt(FEDERAL_BRACKETS, income), provRate: rateAt(p.brackets, income),
  };
}

export const RATE_CALC_SLUG = "tax-rate-calculator";
export const RATE_CALC_META = {
  image: "/resources/calc-income-tax-rate.jpg",
  title: `Income Tax Rate Calculator by Province (${TAX_YEAR}): Marginal & Average | MapleSheet`,
  description: `Free ${TAX_YEAR} Canadian income tax rate calculator. Enter your income and province to see your marginal and average tax rate, your tax bracket, and all 13 provinces compared.`,
};

// Vercel serverless function — Stripe webhook endpoint.
//
// This is the SERVER-SIDE backup to the on-site /checkout/return reveal
// page. It fires the instant Stripe confirms a payment, independent of
// whether the buyer's browser ever successfully loads the return page
// (closed tab, flaky connection, ad blocker, etc). The buyer gets their
// download links two ways now: the on-site page, AND this email — whichever
// reaches them first, they're covered.
//
// ─────────────────────────────────────────────────────────────────────────
// ⚠️ Lino — 3 one-time setup steps before this does anything:
//
// 1. Stripe Dashboard → Developers → Webhooks → Add endpoint
//      URL:    https://www.maplesheet.ca/api/stripe-webhook
//      Events: checkout.session.completed
//    Stripe shows you a "Signing secret" (starts with whsec_) — copy it.
//
// 2. Vercel → this project → Settings → Environment Variables, add:
//      STRIPE_WEBHOOK_SECRET = whsec_...        (from step 1)
//      RESEND_API_KEY        = re_...            (from resend.com — sign up,
//                                                  Dashboard → API Keys →
//                                                  Create API Key)
//    (STRIPE_SECRET_KEY should already be set from the existing checkout code.)
//
// 3. Test it before trusting it: Stripe Dashboard → your new webhook
//    endpoint → "Send test webhook" → checkout.session.completed. Check
//    Vercel → Deployments → Functions → stripe-webhook logs for errors.
//    Better test: switch Stripe to test mode, pay with a test card
//    (4242 4242 4242 4242) through the real Buy Button, and confirm the
//    email actually lands in your own inbox.
//
// ⚠️ IMPORTANT — this file will NOT deliver to real buyers until your
// domain is verified in Resend. Until then, Resend blocks every send
// except to the exact email you signed up with (an anti-spam rule, not
// optional). Steps: Resend → Domains → Add Domain → maplesheet.ca → add
// the DNS records it shows you in Spaceship (your registrar) → wait for
// "Verified". FROM_EMAIL below is already set to hello@maplesheet.ca in
// anticipation of that — do NOT upload this file until the domain shows
// verified in Resend, or every send will fail with a 403 "domain not
// verified" error, same shape as the "only your own email" error you saw
// before domain verification.
// ─────────────────────────────────────────────────────────────────────────

// Needed raw, unparsed request bytes to verify Stripe's signature — if
// Vercel auto-parses the body to JSON first, the signature check fails
// every time (the re-serialized bytes never match what Stripe signed).
export const config = { api: { bodyParser: false } };

import Stripe from "stripe";
import { PRODUCTS } from "../src/data.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const SITE_URL = "https://www.maplesheet.ca";
const FROM_EMAIL = "MapleSheet Co. <hello@maplesheet.ca>"; // requires maplesheet.ca verified in Resend — see note above

// Was a flat FALLBACK_SKU guess here (pilot phase, one product only) —
// removed now that a second product (TFSA Multi-Brokerage, MS-TFSA-MB)
// shares this webhook with the RRSP one. Guessing a SKU when metadata is
// missing stopped being a safety net the moment there was more than one
// product to guess wrong: a TFSA buyer with missing metadata would have
// silently received the RRSP tracker's download links by email. See the
// matching note in api/session-status.js. If `sku` doesn't resolve to a
// product below, this now just logs it and skips the email — the on-site
// /checkout/return page (which also no longer guesses) is still the
// buyer's primary path, and a real missing-metadata case should be fixed
// at the source (set metadata.sku on the Payment Link) rather than papered
// over here.

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

// Stripe Payment Links collect the buyer's name one of two ways depending
// on how you set it up, and they land in different places on the session:
//   - "Billing address" collection → session.customer_details.name
//   - A custom field (e.g. a text field labeled "Full name") →
//     session.custom_fields[], NOT customer_details.name
// Check both so this works regardless of which one is configured.
function extractName(session) {
  if (session.customer_details?.name) return session.customer_details.name;
  const field = (session.custom_fields || []).find(
    (f) => f.type === "text" && /name/i.test(f.label?.custom || f.key || "")
  );
  return field?.text?.value || null;
}

// MapleSheet's actual brand (from src/data.js's B tokens), not the PDFs'
// green house style — this email is the thing a buyer sees right after
// checking out on maplesheet.ca, so it should look like it came from the
// same red/black site, not an unrelated color. Email clients default to
// a white background regardless of the site's own dark theme, so red is
// used as text here too (it reads fine on white — data.js's note that
// #CC0000 is "solid backgrounds only" is specifically about it failing
// contrast on the site's *dark* background, which doesn't apply here).
const BRAND_RED = "#CC0000";
const BRAND_RED_TINT = "#FBEAEA";
const BRAND_TEXT = "#1A1A1A";
const BRAND_GRAY = "#666666";

function buildEmailHtml({ firstName, product }) {
  const pdfRows = (product.delivery?.pdfs || [])
    .map(
      (p) =>
        `<li style="margin-bottom:6px;"><a href="${SITE_URL}${p.url}" style="color:${BRAND_RED};">${p.label}</a></li>`
    )
    .join("");

  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; color:${BRAND_TEXT}; line-height:1.5;">
      <h2 style="color:${BRAND_RED}; margin-bottom: 4px;">Thanks, ${firstName}!</h2>
      <p style="margin-top:0;">Your <b>${product.name}</b> is ready. Here's everything you need:</p>

      <table cellpadding="0" cellspacing="0" style="width:100%; margin: 18px 0;">
        <tr>
          <td style="background:${BRAND_RED_TINT}; border:1px solid ${BRAND_RED}; border-radius:8px; padding:4px; text-align:center;">
            <a href="${product.delivery?.sheetUrl}" style="display:block; background:${BRAND_RED}; color:#FFFFFF; font-weight:bold; font-size:15px; text-decoration:none; padding:14px 16px; border-radius:5px;">
              → Get your Google Sheet (opens &ldquo;Make a copy&rdquo;)
            </a>
          </td>
        </tr>
      </table>

      <p style="margin-bottom:6px;"><b>Your included guides:</b></p>
      <ul style="padding-left:20px; margin-top:0;">${pdfRows}</ul>

      <p style="margin-top:22px;">Questions about setup or anything else — just reply to this email, we're happy to help.</p>
      <p style="color:${BRAND_GRAY}; font-size:12px; margin-top:24px;">MapleSheet Co. &middot; ${SITE_URL}</p>
    </div>
  `;
}

// ─── Review request, 14 days after purchase ──────────────────────────────
// Scheduled at purchase time with Resend's own scheduler (scheduled_at, up
// to 30 days ahead), so no extra service, cron job or MailerLite automation
// slot is needed. One email per buyer (see hasRecentEarlierOrder), never a
// reminder. Honest reviews only: it asks for any rating, good or bad, and offers no reward for one.
// To stop one before it goes out: Resend → Emails → find it (shows as
// "Scheduled") → Cancel.
const REVIEW_DELAY_DAYS = 14;

function buildReviewEmailHtml({ firstName, product }) {
  const reviewUrl = `${SITE_URL}/review?p=${encodeURIComponent(product.sku)}`;
  // Table layout with inline styles: the only kind Gmail, Outlook and Apple
  // Mail all show the same way.
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0; padding:0; background:#F4F4F2;">
<div style="display:none; max-height:0; overflow:hidden;">Two minutes of honest feedback helps a small Canadian business a lot.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F2;">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px; background:#FFFFFF; border-radius:12px; overflow:hidden; font-family:Arial, Helvetica, sans-serif; color:${BRAND_TEXT};">
      <tr><td style="background:#131312; padding:22px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="vertical-align:middle;"><img src="${SITE_URL}/logo.png" width="44" height="44" alt="MapleSheet Co." style="display:block; border-radius:8px;"></td>
          <td style="vertical-align:middle; padding-left:12px; font-size:20px; font-weight:bold; color:#FFFFFF;">maple<span style="color:#E24B4B;">sheet</span> <span style="font-size:13px; font-weight:normal; color:#B8B8B5;">co.</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="height:4px; background:${BRAND_RED}; font-size:0; line-height:0;">&nbsp;</td></tr>

      <tr><td style="padding:30px 28px 6px; font-size:15px; line-height:1.6;">
        <p style="margin:0 0 16px;">Hi ${firstName},</p>
        <p style="margin:0 0 16px;">It's Lino, the person behind MapleSheet. You picked up the <b>${product.name}</b> about two weeks ago, so I wanted to check in.</p>
        <p style="margin:0 0 16px;">How is it working for you? MapleSheet is a one-person Canadian business, and honest feedback from real buyers is the best way for me to make the trackers better and help other investors choose the right one.</p>
        <p style="margin:0;">If you have 2 minutes, a quick review would mean a lot. Good, bad or in between, all of it helps.</p>
      </td></tr>

      <tr><td style="padding:16px 28px 6px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E6E6E3; border-radius:10px;">
          <tr>
            <td style="padding:16px; font-size:14.5px; line-height:1.4;"><span style="font-size:12px; color:${BRAND_GRAY}; text-transform:uppercase; letter-spacing:0.5px;">Your tracker</span><br><b>${product.name}</b></td>
            <td align="right" style="padding:16px;"><a href="${reviewUrl}" style="display:inline-block; background:${BRAND_RED}; color:#FFFFFF; font-size:14px; font-weight:bold; text-decoration:none; padding:11px 20px; border-radius:6px; white-space:nowrap;">Leave a review</a></td>
          </tr>
        </table>
      </td></tr>

      <tr><td style="padding:16px 28px 6px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND_RED_TINT}; border-left:4px solid ${BRAND_RED}; border-radius:6px;">
          <tr><td style="padding:14px 16px; font-size:14px; line-height:1.55;"><b>Stuck on something or found a bug?</b><br>Just reply to this email. I answer every message personally, usually within a day.</td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:20px 28px 28px; font-size:15px; line-height:1.6;">
        <p style="margin:0;">Thanks for supporting a small Canadian business.</p>
        <p style="margin:14px 0 0;"><b>Lino</b><br><span style="color:${BRAND_GRAY};">Founder, MapleSheet Co.</span></p>
      </td></tr>

      <tr><td style="background:#F7F7F5; padding:16px 28px; font-size:12px; line-height:1.55; color:#777774; border-top:1px solid #ECECE9;">
        You're getting this one-time email because you bought the ${product.name} at <a href="${SITE_URL}" style="color:${BRAND_RED}; text-decoration:none;">maplesheet.ca</a>. We won't send reminders. If you'd rather not hear from us again, reply "no more emails" and we'll make sure of it.<br>
        MapleSheet Co. &middot; British Columbia, Canada
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

// One review email per buyer, not per order: someone who buys 3 trackers
// in 3 separate checkouts gets only the email from their first one. If the
// same email paid for another order in the last 14 days, that order already
// scheduled a review email, so this one is skipped.
async function hasRecentEarlierOrder({ email, sessionId, createdAt }) {
  const since = Math.floor(Date.now() / 1000) - REVIEW_DELAY_DAYS * 24 * 60 * 60;
  const recent = await stripe.checkout.sessions.list({
    customer_details: { email },
    // Only orders started before this one, so two orders a minute apart
    // can't each skip because of the other.
    created: { gte: since, lt: createdAt },
    status: "complete",
    limit: 10,
  });
  return recent.data.some((s) => s.id !== sessionId && s.payment_status !== "unpaid");
}

async function scheduleReviewEmail({ to, name, product, sessionId, createdAt }) {
  if (!process.env.RESEND_API_KEY) return;
  // If the Stripe check itself fails, send anyway: a rare duplicate beats
  // a buyer who never gets asked.
  const alreadyAsked = createdAt
    ? await hasRecentEarlierOrder({ email: to, sessionId, createdAt }).catch((err) => {
        console.error("stripe-webhook: earlier-order check failed:", err.message);
        return false;
      })
    : false;
  if (alreadyAsked) {
    console.log("stripe-webhook: review email already scheduled from an earlier order; skipping");
    return;
  }
  const firstName = (name || "").trim().split(" ")[0] || "there";
  const sendAt = new Date(Date.now() + REVIEW_DELAY_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      // Stripe can deliver the same event twice; this stops a second copy.
      ...(sessionId ? { "Idempotency-Key": `review-${sessionId}` } : {}),
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to,
      reply_to: "hello@maplesheet.ca",
      subject: `How's your ${product.name} working out?`,
      html: buildReviewEmailHtml({ firstName, product }),
      scheduled_at: sendAt,
      tags: [{ name: "type", value: "review_request" }],
    }),
  });

  if (!res.ok) {
    console.error("stripe-webhook: review email schedule failed:", res.status, await res.text());
  }
}

async function sendDeliveryEmail({ to, name, product }) {
  if (!process.env.RESEND_API_KEY) {
    console.error("stripe-webhook: RESEND_API_KEY not set — skipping delivery email");
    return;
  }
  const firstName = (name || "").trim().split(" ")[0] || "there";

  const resendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to,
      reply_to: "hello@maplesheet.ca",
      subject: `Your ${product.name} — download links inside`,
      html: buildEmailHtml({ firstName, product }),
    }),
  });

  if (!resendRes.ok) {
    const errText = await resendRes.text();
    console.error("stripe-webhook: Resend send failed:", resendRes.status, errText);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const sig = req.headers["stripe-signature"];
  let event;
  try {
    const rawBody = await readRawBody(req);
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("stripe-webhook: signature verification failed:", err.message);
    return res.status(400).json({ error: "Invalid signature" });
  }

  // Note: Stripe retries an event if this endpoint doesn't return 2xx, and
  // may occasionally deliver the same event twice even on success (its own
  // documented at-least-once guarantee). At this volume that just means an
  // occasional duplicate email, not a double charge — nothing here charges
  // anything. Not worth a dedupe store for a one-product pilot; revisit if
  // volume grows.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const email = session.customer_details?.email;
    const name = extractName(session);
    const sku = session.metadata?.sku || null;
    const product = PRODUCTS.find((p) => p.sku === sku);

    if (email && product?.delivery) {
      try {
        await sendDeliveryEmail({ to: email, name, product });
      } catch (err) {
        // Deliberately don't fail the response over an email error — a
        // non-2xx here makes Stripe retry the *whole* event, and the
        // on-site reveal page is still the buyer's primary path regardless.
        console.error("stripe-webhook: sendDeliveryEmail threw:", err);
      }
      try {
        await scheduleReviewEmail({ to: email, name, product, sessionId: session.id, createdAt: session.created });
      } catch (err) {
        console.error("stripe-webhook: scheduleReviewEmail threw:", err);
      }
    } else {
      console.error(
        "stripe-webhook: missing email or product.delivery — sku:",
        sku,
        "email present:",
        !!email
      );
    }
  }

  return res.status(200).json({ received: true });
}

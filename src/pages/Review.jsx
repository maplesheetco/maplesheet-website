import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { B, CONFIG, PRODUCTS } from "../data.js";
import { PageHead, RedWord, usePageMeta, Reveal } from "../ui.jsx";
import { STATIC_META } from "../seo.js";

// Review form for real buyers. The 14-day follow-up email sent by
// api/stripe-webhook.js links here with ?p=<sku>, which picks the tracker
// in the list. Like the Contact page, it posts as a real <form> to
// FormSubmit, which emails the review to hello@maplesheet.ca and sends the
// browser back to /review?sent=1. Nothing is published automatically: Lino
// reads each review, checks the email against Stripe, and only then may
// show it on the site (and only if the buyer ticked the permission box).
// The page is noindex (see STATIC_META) and isn't in the sitemap.
const SITE_URL = "https://www.maplesheet.ca";
const labelStyle = { display: "block", fontSize: 13, fontWeight: 600, color: B.grayLight, marginBottom: 6 };
const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function Review() {
  usePageMeta(STATIC_META["/review"]);
  const [form, setForm] = useState({ sku: "", rating: 0, title: "", review: "", name: "", email: "", permission: true });
  const [status, setStatus] = useState("idle");
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setStatus("idle"); };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sent") === "1") {
      setStatus("done");
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    const sku = params.get("p");
    if (sku && PRODUCTS.some((p) => p.sku === sku)) setForm((f) => ({ ...f, sku }));
  }, []);

  const product = PRODUCTS.find((p) => p.sku === form.sku);

  const handleSubmit = (e) => {
    if (!form.sku || !form.rating || form.review.trim().length < 10 || !form.email.includes("@")) {
      e.preventDefault();
      setStatus("invalid");
      return;
    }
    setStatus("sending");
  };

  return (
    <div className="ml-fade">
      <PageHead kicker="REVIEW" title={<>How's your tracker <RedWord>working</RedWord>?</>}
        sub="Honest feedback from real buyers helps me improve MapleSheet and helps other Canadians choose. Good, bad or in between, it all helps. — Lino" />
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "30px 24px 0" }}>
        <Reveal style={{ background: B.black2, border: `1px solid ${B.line}`, borderRadius: 18, padding: "clamp(22px, 4vw, 32px)" }}>
          {status === "done" ? (
            <div className="ml-fade" style={{ textAlign: "center", padding: "20px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>🍁</div>
              <div style={{ color: B.white, fontWeight: 700, fontSize: 18, marginBottom: 6 }}>Thank you for your review!</div>
              <div style={{ color: B.grayLight, fontSize: 14, lineHeight: 1.6 }}>
                I read every one personally. If you mentioned a problem, I'll reply by email. — Lino
              </div>
              <div style={{ marginTop: 18 }}>
                <Link to="/resources" style={{ color: B.redLink, fontWeight: 700, textDecoration: "none" }}>Browse the free guides →</Link>
              </div>
            </div>
          ) : (
            <form
              action={`https://formsubmit.co/${CONFIG.email}`}
              method="POST"
              onSubmit={handleSubmit}
              style={{ display: "flex", flexDirection: "column", gap: 16 }}
            >
              <input type="hidden" name="_next" value={`${SITE_URL}/review?sent=1`} />
              <input type="hidden" name="_subject" value={`⭐ ${form.rating || "?"}/5 review: ${product?.name || "tracker"}`} readOnly />
              <input type="hidden" name="_template" value="table" />
              <input type="hidden" name="sku" value={form.sku} readOnly />
              <input type="hidden" name="rating" value={form.rating ? `${form.rating} out of 5` : ""} readOnly />
              <input type="hidden" name="ok_to_show_on_website" value={form.permission ? "Yes" : "No"} readOnly />
              <input type="text" name="_honey" tabIndex="-1" autoComplete="off" aria-hidden="true"
                style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />

              <div>
                <label htmlFor="ml-rv-product" style={labelStyle}>Which tracker did you buy?</label>
                <select id="ml-rv-product" className="ml-input" name="tracker" value={form.sku} onChange={set("sku")}>
                  <option value="">Choose your tracker</option>
                  {PRODUCTS.map((p) => <option key={p.sku} value={p.sku}>{p.name}</option>)}
                </select>
              </div>

              <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
                <legend style={{ ...labelStyle, padding: 0 }}>Your rating</legend>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} style={{ position: "relative", cursor: "pointer" }} title={`${n} out of 5`}>
                      <input type="radio" name="ml-rating-choice" value={n} checked={form.rating === n}
                        onChange={() => { setForm({ ...form, rating: n }); setStatus("idle"); }}
                        aria-label={`${n} out of 5 (${RATING_WORDS[n]})`}
                        style={{ position: "absolute", opacity: 0, inset: 0, margin: 0, cursor: "pointer" }} />
                      <span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1, color: n <= form.rating ? "#F5B301" : B.line }}>★</span>
                    </label>
                  ))}
                  <span style={{ marginLeft: 8, color: B.grayLight, fontSize: 14 }}>{RATING_WORDS[form.rating]}</span>
                </div>
              </fieldset>

              <div>
                <label htmlFor="ml-rv-title" style={labelStyle}>Headline (optional)</label>
                <input id="ml-rv-title" className="ml-input" name="headline" maxLength={80}
                  placeholder="e.g. Finally all my TFSAs in one place" value={form.title} onChange={set("title")} />
              </div>

              <div>
                <label htmlFor="ml-rv-text" style={labelStyle}>Your review</label>
                <textarea id="ml-rv-text" className="ml-input" name="review" rows={6} value={form.review} onChange={set("review")}
                  placeholder="What do you use it for? What do you like, and what could be better?" style={{ resize: "vertical" }} />
              </div>

              <div className="ml-contact-pair">
                <div>
                  <label htmlFor="ml-rv-name" style={labelStyle}>Name to show (optional)</label>
                  <input id="ml-rv-name" className="ml-input" name="display_name" placeholder="e.g. Sarah K., Ontario"
                    value={form.name} onChange={set("name")} />
                </div>
                <div>
                  <label htmlFor="ml-rv-email" style={labelStyle}>Email you bought with</label>
                  <input id="ml-rv-email" className="ml-input" type="email" name="email" placeholder="you@email.com"
                    value={form.email} onChange={set("email")} />
                </div>
              </div>
              <div style={{ color: B.gray, fontSize: 12.5, marginTop: -8 }}>
                Your email is only used to confirm you're a real buyer. It's never shown.
              </div>

              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", color: B.grayLight, fontSize: 13.5, lineHeight: 1.5, cursor: "pointer" }}>
                <input type="checkbox" checked={form.permission} onChange={(e) => setForm({ ...form, permission: e.target.checked })}
                  style={{ marginTop: 3 }} />
                MapleSheet may show my rating, review and the name above on maplesheet.ca.
              </label>

              <button type="submit" disabled={status === "sending"} className="ml-btn" style={{
                background: B.red, color: "#fff", border: "none", fontWeight: 700, fontSize: 15,
                padding: "14px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
              }}>{status === "sending" ? "Sending…" : "Send my review"}</button>
              {status === "invalid" && (
                <div style={{ color: B.yellow, fontSize: 13 }}>Please choose your tracker, pick a star rating, write a sentence or two, and add your email.</div>
              )}
              <div style={{ color: B.gray, fontSize: 12.5, lineHeight: 1.5 }}>
                Need help with your tracker instead? <Link to="/contact" style={{ color: B.redLink, fontWeight: 600 }}>Contact me</Link> and I'll sort it out. See our <Link to="/privacy" style={{ color: B.redLink, fontWeight: 600 }}>Privacy Policy</Link>.
              </div>
            </form>
          )}
        </Reveal>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}

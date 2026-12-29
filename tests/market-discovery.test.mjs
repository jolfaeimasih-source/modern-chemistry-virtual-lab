import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedHttpsUrl,
  buildSearxngSearchUrl,
  normalizeSearxngResults,
  buildDiscoveryQueries,
  scoreSearchEvidence,
  sourceHost,
} from "../supabase/functions/_shared/market-discovery.mjs";

test("market evidence URLs must use HTTPS and an explicitly allowed host", () => {
  assert.equal(allowedHttpsUrl("https://directory.example.ir/labs", ["example.ir"]), "https://directory.example.ir/labs");
  assert.equal(allowedHttpsUrl("https://example.ir/labs", ["example.ir"]), "https://example.ir/labs");
  assert.equal(allowedHttpsUrl("http://example.ir/labs", ["example.ir"]), null);
  assert.equal(allowedHttpsUrl("https://example.ir.attacker.test/labs", ["example.ir"]), null);
  assert.equal(allowedHttpsUrl("https://attacker.test/?next=example.ir", ["example.ir"]), null);
  assert.equal(allowedHttpsUrl("https://user:pass@example.ir/labs", ["example.ir"]), null);
});

test("source registry accepts only HTTPS base URLs", () => {
  assert.equal(sourceHost("https://example.ir/catalog"), "example.ir");
  assert.equal(sourceHost("http://example.ir"), null);
  assert.equal(sourceHost("not-a-url"), null);
});

test("market scoring is bounded and explains its evidence matches", () => {
  const result = scoreSearchEvidence({
    title: "دانشگاه و آزمایشگاه کنترل کیفیت",
    snippet: "این مرکز پژوهشی خدمات آنالیز آب و مواد شیمیایی ارائه می‌کند.",
    keywords: ["آنالیز آب", "مواد شیمیایی"],
    productCategories: ["مواد شیمیایی"],
    segment: "universities",
    trustWeight: 0.8,
  });
  assert.ok(result.confidence >= 0.2 && result.confidence <= 0.95);
  assert.ok(result.matchedKeywords.includes("آنالیز آب"));
  assert.ok(result.matchedCategories.includes("مواد شیمیایی"));
  assert.equal(result.verificationStatus, "unverified");
  assert.ok(result.reasons.length >= 2);
  assert.equal(result.fitLevel, "high");
  assert.ok(result.potentialNeeds.includes("مواد شیمیایی"));
  assert.match(result.recommendedNextStep, /راستی‌آزمایی|تطبیق|هویت/);
});

test("discovery query is built from task inputs and capped", () => {
  const [query] = buildDiscoveryQueries({
    keywords: ["آزمایشگاه آب", "کنترل کیفیت", "extra", "ignored"],
    productCategories: ["شیشه آلات"],
    region: "اصفهان",
    segment: "laboratories",
  });
  assert.match(query, /آزمایشگاه/);
  assert.match(query, /اصفهان/);
  assert.match(query, /شیشه آلات/);
  assert.ok(query.length <= 600);
  assert.equal(buildDiscoveryQueries({ segment: "unknown" }).length, 1);
});


test("SearXNG endpoint requires HTTPS and requests JSON without an API key", () => {
  const url = buildSearxngSearchUrl("https://search.example.org/", "site:example.org آزمایشگاه", "IR");
  assert.equal(url.origin, "https://search.example.org");
  assert.equal(url.pathname, "/search");
  assert.equal(url.searchParams.get("format"), "json");
  assert.equal(url.searchParams.get("language"), "fa-IR");
  assert.equal(url.searchParams.get("safesearch"), "1");
  assert.match(url.searchParams.get("q"), /آزمایشگاه/);
  assert.throws(() => buildSearxngSearchUrl("http://search.example.org", "test", "IR"), /searxng_base_url_invalid/);
  assert.throws(() => buildSearxngSearchUrl("https://user:pass@search.example.org", "test", "IR"), /searxng_base_url_invalid/);
});

test("SearXNG results are normalized to the worker evidence contract", () => {
  assert.deepEqual(normalizeSearxngResults({
    results: [
      { url: "https://example.org/lab", title: "Lab", content: "Public laboratory profile" },
      { url: "https://example.org/about", title: "About", description: "Fallback description" },
      { url: "javascript:alert(1)", title: 7, content: null },
    ],
  }), [
    { url: "https://example.org/lab", title: "Lab", description: "Public laboratory profile" },
    { url: "https://example.org/about", title: "About", description: "Fallback description" },
    { url: "javascript:alert(1)", title: "", description: "" },
  ]);
  assert.deepEqual(normalizeSearxngResults({ results: "invalid" }), []);
});

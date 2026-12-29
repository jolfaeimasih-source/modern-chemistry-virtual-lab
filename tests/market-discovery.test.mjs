import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedHttpsUrl,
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

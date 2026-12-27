# Store Catalog Intelligence Engine

## Current milestone: source collection and staging
Modern Chemistry collects product evidence from configured supplier websites, stores it internally, and records an auditable run. Initial source: Arian Tajhiz (ariantajhizsepahan.ir).

The collector:
- only fetches HTTPS pages from the configured Arian Tajhiz hostname;
- discovers sitemap URLs and inspects a bounded number of pages;
- extracts Schema.org Product JSON-LD, with a conservative HTML metadata fallback;
- stores observations and run statistics in Supabase;
- does not modify any Miksin product or price.

## Next milestones
1. Inspect Miksin product and variant schemas and normalize units/currencies.
2. Reconcile products using SKU, brand, grade, and pack size; route uncertain matches to manual review.
3. Create proposals with old/new values and source evidence.
4. Require general-manager approval before any write.
5. Apply approved changes through the guarded price-write bridge and verify by reading the product back.
6. Add scheduled collection and admin dashboard controls after a successful manual run.

Credentials remain server-side. Authorization uses signed Supabase app_metadata. The collection endpoint cannot fetch arbitrary caller-supplied URLs.
# Product Knowledge, Store & Virtual Lab Integration

## Purpose
Create a product-centered scientific knowledge layer that connects the Modern Shimi Spadan store catalog with Modern Chemistry Virtual Lab, practical use cases, experiment workflows, organization inventories, and evidence-backed management analytics. Product records are not duplicated: each external/store or internal catalog item is referenced by a stable source identifier.

## Current foundations (verified in the active Supabase project)
- `product_catalog`: internal sellable product records (SKU, title, description, category, price/currency, specifications).
- `materials_catalog`: chemical materials with CAS/formula/grade/hazard class/SDS/specifications.
- `equipment_catalog`: equipment with manufacturer/model/specifications/simulation class.
- `virtual_experiments` and research article/project workflows: experiment/research foundation.
- `organization_material_inventory`, `organization_equipment_inventory`: tenant-specific inventory.
- `product_orders`: orders; finance/procurement tables support stock/supplier workflows.
- Tenant and global-admin authorization already exists. Catalog writes use authenticated global-admin claim in `app_metadata.role`; user-editable metadata must not be used for authorization.

## Logical architecture
1. **Catalog adapters**: store connector/import adapter (Miksin/site API or verified export) and internal Supabase catalog. Keep external source IDs, source timestamps, and sync status. Never assume API access or availability; establish it separately.
2. **Scientific knowledge layer**: canonical scientific profile per item; evidence and provenance for every asserted specification; applications/industries; operating principles; compatible/counterpart items; safety and SDS references.
3. **Application pathways**: reusable use-case definitions and ordered steps that associate products/materials/equipment, methods, expected outputs, prerequisites, risks, and evidence/validation level.
4. **Virtual Lab integration**: link application pathways to existing virtual experiments or supported simulation classes. A simulated result must be labeled as educational/model output, not measured data or regulatory validation.
5. **Customer/organization context**: relate use cases to organization type, lab capabilities, inventory, and user roles; keep organization-specific records protected by tenant RLS.
6. **Commerce bridge**: convert pathway requirements into a product shortlist/cart/order request using catalog IDs; show availability/price only from trusted, current store data.
7. **Analytics and management reporting**: aggregate usage, product-pathway views, experiment starts/completions, product interest, quote/cart/order conversion, and gaps. Separate behavioral signals from confirmed sales; respect organization boundaries and privacy.

## Relationship model (conceptual)
- catalog item (source kind + source ID) 1—1 scientific profile
- scientific profile 1—N evidence documents
- scientific profile N—N application/use cases
- use case N—N catalog items via role-bearing requirements (primary tool, material, accessory, consumable, safety item)
- use case 0—N experiment links
- use case N—N industries and organization types
- organization 1—N equipment/material inventory; inventory can satisfy use-case requirements
- pathway/session events → aggregated analytics → management dashboards
- pathway requirement → store product link → cart/order (no direct purchase action without explicit customer intent)

## Data quality and scientific controls
- Profile fields distinguish verified facts, vendor claims, and AI-generated hypotheses.
- Every external assertion stores source URL/document, publisher, retrieval date, and review status.
- Chemical/product safety content requires authoritative SDS/standard/vendor source and human review before publication.
- Unknown values remain unknown; no invented specifications, price, stock, compatibility, or regulatory claims.
- Version profiles and pathways; record editor/reviewer and audit changes.

## Access and security
- Public catalog discovery is authenticated according to existing application policy; authoring/review restricted to global administrators and designated scientific reviewers.
- Tenant data (inventory, activity, customer pathways) is scoped by organization membership and RLS.
- Store credentials and service-role keys remain server-side only. Public keys may be used client-side only where designed.
- External catalog sync is server-to-server, allowlisted, rate-limited, auditable, and idempotent.
- Reporting uses minimum necessary data; cross-tenant analytics are aggregated and never expose individual organization records.

## Implementation increments
### A — Domain and database foundation
Create scientific profiles, application/use-case records, catalog item cross-links, source/evidence references, and pathway requirements with constraints, indexes, RLS and audit fields. Preserve existing catalog and experiment tables.
### B — Admin knowledge workbench
Persian RTL management UI for profile editing, source evidence, pathway builder, review/publish lifecycle, and catalog mapping.
### C — Store/catalog synchronization
Read-only source connector first; verify Miksin API/export shape and product identifiers. Add import preview, deduplication, and reconciliation before writes.
### D — Virtual Lab experience
Product page -> applications -> pathway -> experiment/simulation -> required materials/equipment -> store selection; record consent-aware events.
### E — Reporting
Admin dashboards and exportable reports for catalog coverage, use-case coverage, engagement, product demand, conversion, and inventory/product gaps.
### F — Customer/industrial integrations
Organization capability matching, approved external equipment interfaces, and integration adapters only after each protocol/API is validated.

## Acceptance criteria
- A product is represented once and can be linked to many use cases and experiments.
- Each pathway shows prerequisites, linked catalog items, safe operating context, source provenance, and validation status.
- Missing data is visible as a gap; it is not guessed.
- Store and Virtual Lab records reconcile by stable IDs and report sync errors.
- RLS tests demonstrate tenant isolation and admin-only authoring.
- Analytics distinguish simulated engagement, quote/cart intent, and completed order.
- Existing app, auth, finance, procurement, inventory, and Cloudflare preview foundations remain intact.

## Initial sample workflow
For a pH meter: map the catalog SKU to a scientific profile; list supported range/accuracy only from manufacturer documentation; link calibration buffers, electrode maintenance supplies, sample vessels, and safety requirements; map to a pH measurement virtual experiment (or mark simulation unavailable); attach relevant industries (water, food, education, industrial QC); generate a user-specific shopping list based on stock/inventory; track pathway completion and confirmed purchase separately.

# Modern Shimi Central Intelligence (MSCI)

## Mission
MSCI is the governed orchestration layer for Modern Chemistry Virtual Lab. It coordinates specialist agents while preserving identity, organization, and tenant boundaries.

## Operating decisions
- Autonomy: highly automated for permitted research, analysis, classification, planning, drafting, and reporting.
- Human approval is mandatory for payments, purchases, final price changes, external order submission, deletion, permission changes, and safety-critical laboratory actions.
- Market scope: Iran and global markets, with Iran as first priority.
- Organization data is tenant-isolated; agents receive only the minimum data required for an authorized task.
- All agent actions and decisions are auditable.

## Logical architecture
1. User interfaces: personal workspace, organization workspace, laboratory workspace, global admin control center.
2. Central orchestrator: task planning, routing, prioritization, policy checks, retries, and result aggregation.
3. Specialist agents: market, users, organizations, laboratory, scientific review, orders, sales, finance, and safety/governance.
4. Tool adapters: catalog, inventory, market sources, CRM, email, quotation, laboratory simulation, and reporting.
5. Data and memory: PostgreSQL records, organization-scoped memory, verified scientific references, market evidence, and audit history.

## Task lifecycle
queued -> planning -> running -> waiting_approval -> succeeded | failed | cancelled

An approval record is separate from task execution. Approval does not itself execute an action. A trusted backend must re-check permissions, policy, task state, and approval expiry before execution.

## Data model
- ai_agents: agent identities and capabilities.
- ai_tasks: central work queue and task state.
- ai_agent_runs: execution records for each agent attempt.
- ai_approvals: pending and completed human approvals.
- ai_memory: global, organization, and user-scoped knowledge.
- ai_market_research: evidence-backed market findings.
- ai_audit_logs: operational history.
- ai_settings: central policy and operating configuration.

## Security boundaries
- All AI control-plane tables have RLS enabled.
- Authenticated browser access is read-only and restricted to global admins.
- Writes are reserved for trusted server-side services.
- Never use user-editable user_metadata for authorization. Global admin checks use signed app_metadata.role.
- Agent tools must be allowlisted, tenant-scoped, rate-limited, and audited.
- Sensitive actions require a human approval record and a fresh authorization check at execution time.

## Delivery phases
1. Foundation: schema, agent registry, settings, admin control center, audit visibility.
2. Orchestration runtime: secure task creation, agent execution, retries, idempotency, provider adapter.
3. Market intelligence: source registry, evidence capture, laboratory profiles, demand signals, lead review.
4. Laboratory and scientific intelligence: experiment workflows, validated methods, safety gates, result interpretation.
5. Orders and sales: catalog matching, quotations, inventory checks, approval-gated order submission.
6. Continuous operations: scheduled research, monitoring, dashboards, quality evaluation.

## Phase 1 non-goals
This foundation does not yet call an LLM, crawl websites, send emails, place orders, change prices, or run physical laboratory equipment. These capabilities require controlled backend tools in later phases.

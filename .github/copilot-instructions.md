# Aurora Dashboard — PR Review Guidelines

## Repository Context

Aurora is an AWS-style cloud management dashboard backed by OpenStack. It provides self-service infrastructure management (compute, storage, networking, identity) for end users and operators. Correctness, security, and a consistent user experience are critical — subtle bugs in permission checks, data fetching, or UI state can expose resources across project boundaries or silently fail infrastructure operations.

---

> [!IMPORTANT]
> **This file holds no UI rules of its own.** Aurora's UI rules live in the `guardrails` skill; design-system, pattern, and component rules live in the Intent-loaded skills in `@cloudoperators/juno-ui-components`. This file keeps only review-process guidance and a pointer to those.
>
> **Read the `guardrails` skill first and respect it.** It is the authoritative source for Aurora UI rules. Wherever this file and the guardrails overlap, or whenever you are in doubt or find a conflict, **the guardrails take precedence.**

A PR reviewer or AI assistant **must reject** code that violates the guardrails unless the PR author provides an explicit justification.

### Review Scope — What NOT to Review

Do **not** flag anything the toolchain already enforces. These are caught before review and reporting them is noise:

- **Component prop values that are typed unions.** `strict` TypeScript rejects any invalid value for props like `Status status`, `Message variant`, `Badge variant`, `Modal size`, `confirmButtonVariant`, etc. Do not check whether a prop value is "allowed" — the type does that. Only review the _semantic_ choice (e.g. `error` vs. `danger` intent, empty-state _wording/reason_), never the enum membership.
- **Formatting** — quotes, semicolons, line width, indentation, Tailwind class ordering. Prettier owns this.
- **Type correctness in general** — wrong prop types, missing required props, incompatible arguments. `strict` mode catches these.
- **i18n hardcoded strings in `packages/aurora`** — enforced by `eslint-plugin-lingui`. Still review i18n manually in `packages/signal-openstack`, `packages/policy-engine`, and `apps/dashboard`, which have no lingui lint rule.

Focus review effort on **semantics, structure, and consistency** that no compiler or linter can verify: correct pattern/zone usage, permission fail-closed behavior, security boundaries, `error`/`danger` intent, empty-state reasoning, ARIA presence, import ordering, and UX writing — none of which are enforced by tooling in this repo.

> [!NOTE]
> **DataGrid specifics are owned by the `datagrid` skill** in `@cloudoperators/juno-ui-components` (see `AGENTS.md`); this file does not restate them. On any conflict, the skill wins.

---

## Review Style

- Be concise, specific, and actionable.
- Explain the "why" behind each recommendation — reference the rule it violates and the risk it introduces.
- Always include a short corrected code snippet when a guideline is violated.
- Do not repeat findings already raised in a previous review round on the same PR.
- Prioritize findings by impact: correctness and security first, then structural/consistency issues, then stylistic nits.

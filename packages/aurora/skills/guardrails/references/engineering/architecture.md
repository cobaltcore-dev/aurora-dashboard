# Architecture guardrails

Rules for React, the API layer, and routing/state. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../../SKILL.md](../../SKILL.md) for the scope legend.

> **Engineering conventions** — provisional grouping. These rules are not UI design-system guidance; they are a candidate to be refactored out into a dedicated Aurora engineering skill. Kept self-contained for that reason.

## React 19

- **ARCH-1** `[scope: aurora]` Minimize `useEffect`. Critically evaluate every `useEffect`; handle synchronizations, computed state, or event-driven triggers (e.g. click handlers) during rendering or inside event handlers instead.
- **ARCH-2** `[scope: aurora]` Keep clear Server/Client Component boundaries (`"use client"`). Prefer native React 19 Actions (Form Actions) and hooks like `useActionState` for form submissions.
- **ARCH-3** `[scope: aurora]` Use the `use()` hook instead of traditional hooks when resolving Promises or Context conditionally or inside loops.

## API layer (tRPC)

- **ARCH-4** `[scope: aurora]` All API requests must be fully type-safe and routed via the generated tRPC routers. Never use a manual `fetch` or Axios call for internal API communication.
- **ARCH-5** `[scope: aurora]` Catch and handle tRPC errors (validation or server errors) gracefully in the UI.
- **ARCH-6** `[scope: aurora]` Use the correct tRPC procedure type for new endpoints (e.g. `protectedProcedure` for authenticated routes).

## Routing & state (TanStack)

- **ARCH-7** `[scope: aurora]` TanStack Router: enforce file-based routing; fetch data critical for rendering a page in the route's `loader`, not in the component body; navigate only via `useNavigate` or `<Link>` for type safety.
- **ARCH-8** `[scope: aurora]` TanStack Query: use React Query for caching and mutating async server state whenever it isn't already managed by native tRPC hooks; keep query keys consistent and well-structured.

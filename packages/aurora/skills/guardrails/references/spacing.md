# Spacing guardrails

Rules for spacing. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **SPACE-1** `[scope: aurora]` Treat spacing values as **optical totals** — the visible gap you intend between elements, not a value added on top of existing margins or paddings. Set the single value that produces the intended visible gap; don't stack margin + padding + gap to reach it.
- **SPACE-2** `[scope: aurora]` Vertical spacing (optical):
  - `2rem` between related containers or groups
  - `1rem` within a group
  - `0.5rem` between a section heading and its content
- **SPACE-3** `[scope: aurora]` Horizontal spacing (optical): related elements such as filter pills use `gap-2`; button groups use `gap-6`. Use larger gaps only; the optical total is what counts.
- **SPACE-4** `[scope: aurora]` Long text must wrap or truncate and must never break the layout or overflow its container — this applies inside modals and detail lists too. A value that breaks the structure or violates the spacing is a defect.

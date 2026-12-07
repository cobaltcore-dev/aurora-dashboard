---
"@cobaltcore-dev/aurora": patch
---

Bump `@cloudoperators/juno-ui-components` from 9.7.2 to 9.12.0. The dependency is bundled into the published client build, but the range is purely additive (new opt-in props and a `TooltipTrigger` className fix) with no breaking changes, so Aurora's public API and rendering behavior are unchanged. This version also exports the `ux-docs` Intent skill, which Aurora developers can now consume for monorepo UX/UI guidance.

# @cobaltcore-dev/signal-openstack

## 1.0.2

### Patch Changes

- f4d06c6: - Raise Vite and Zod minimum versions and align Fastify with the patched dashboard version.
  - Update parse5 and entities in the lockfile and allow the parse5 security release through the minimum-release-age policy.

## 1.0.1

### Patch Changes

- f367c07: - Update eslint 10.2.0 → 10.7.0
  - Update prettier 3.8.3 → 3.9.6
  - Update turbo 2.9.14 → 2.10.6
  - Update @changesets/cli 2.31.0 → 2.31.1
  - Update commitizen 4.3.1 → 4.3.2
  - Update prettier-plugin-tailwindcss 0.7.2 → 0.8.1
  - Update pnpm 10.34.4 → 11.16.0
  - Fix vitest localStorage mock for languageDetection tests
  - Fix e2e breadcrumb tests for Domain/Project combined format
- 9645ac6: Add path traversal protection for OpenStack resource IDs via validateAndEncodeResourceId and encodeOpenstackPathSegment helpers

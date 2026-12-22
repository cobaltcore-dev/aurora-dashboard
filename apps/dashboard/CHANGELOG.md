# @cobaltcore-dev/dashboard

## 1.2.22

### Patch Changes

- f4d06c6: - Raise Vite and Zod minimum versions and align Fastify with the patched dashboard version.
  - Update parse5 and entities in the lockfile and allow the parse5 security release through the minimum-release-age policy.
- Updated dependencies [5018e54]
- Updated dependencies [ca4d98b]
- Updated dependencies [681aaad]
- Updated dependencies [7ed8c13]
- Updated dependencies [13c712b]
- Updated dependencies [e2b0038]
- Updated dependencies [6434993]
- Updated dependencies [75eb448]
- Updated dependencies [fab0588]
- Updated dependencies [62662f2]
- Updated dependencies [4055ef6]
- Updated dependencies [f4d06c6]
- Updated dependencies [832a15f]
- Updated dependencies [e345336]
- Updated dependencies [1fbfc25]
- Updated dependencies [dcf1b25]
  - @cobaltcore-dev/aurora@2.7.0

## 1.2.21

### Patch Changes

- Updated dependencies [56482da]
- Updated dependencies [cb78157]
- Updated dependencies [f1e6c16]
- Updated dependencies [0062e40]
- Updated dependencies [fba0a12]
- Updated dependencies [7d92b2e]
- Updated dependencies [95ad1a5]
- Updated dependencies [91e9671]
- Updated dependencies [07b3a0e]
- Updated dependencies [617048d]
- Updated dependencies [c0d4d4f]
- Updated dependencies [0f2fc73]
- Updated dependencies [b08f0b4]
  - @cobaltcore-dev/aurora@2.6.0

## 1.2.20

### Patch Changes

- Updated dependencies [d91f83e]
- Updated dependencies [27a532b]
- Updated dependencies [839fa7b]
- Updated dependencies [a7f6f43]
- Updated dependencies [7e7f705]
- Updated dependencies [b3547d8]
- Updated dependencies [4a09880]
- Updated dependencies [a49163c]
- Updated dependencies [f60d56b]
- Updated dependencies [adba9d7]
  - @cobaltcore-dev/aurora@2.5.0

## 1.2.19

### Patch Changes

- Updated dependencies [c27fded]
- Updated dependencies [948bd2a]
- Updated dependencies [02b7171]
- Updated dependencies [599479d]
- Updated dependencies [939da88]
- Updated dependencies [8cd09bf]
- Updated dependencies [d2ee935]
  - @cobaltcore-dev/aurora@2.4.0

## 1.2.18

### Patch Changes

- Updated dependencies [c65b36d]
- Updated dependencies [a21ba3e]
- Updated dependencies [a21ba3e]
  - @cobaltcore-dev/aurora@2.3.0

## 1.2.17

### Patch Changes

- ca33c01: Add Neutron Routers management (BFF and read-only UI)

  - Add `network.routers` tRPC BFF:
    - Read: `list`, `getById`, `listInterfaces`, `listExtensions`
    - Write: `create`, `update`, `delete`
    - Gateway: `setGateway`, `clearGateway`
    - Interfaces: `addInterface`, `removeInterface`
  - Enrich routers with external network, external subnet and private network names, and with the routers' private networks, using batched best-effort lookups that fall back to IDs
  - Map router-specific Neutron errors (e.g. router still has interfaces, quota exceeded) to clear messages
  - Add a "Routers" entry under Network in the side navigation and a "Routers" card on the project overview
  - Add a Routers list view (Name, External Network, External Subnet, Private Network, Status) with search, sorting and pagination; only the router ID is shown in the list
  - Add a router details view with an overview and External Networks / Internal Networks tabs

- Updated dependencies [b4b47df]
- Updated dependencies [c084f6a]
- Updated dependencies [ca33c01]
- Updated dependencies [a020808]
- Updated dependencies [ee58286]
- Updated dependencies [3a2489e]
  - @cobaltcore-dev/aurora@2.2.0

## 1.2.16

### Patch Changes

- Updated dependencies [c0cee59]
- Updated dependencies [bf1e354]
- Updated dependencies [c63bad9]
- Updated dependencies [d01c26b]
  - @cobaltcore-dev/aurora@2.1.1

## 1.2.15

### Patch Changes

- Updated dependencies [527f779]
- Updated dependencies [2feab20]
- Updated dependencies [6300850]
- Updated dependencies [9775e4b]
- Updated dependencies [6ce6aea]
- Updated dependencies [6ce6aea]
- Updated dependencies [dc918d4]
- Updated dependencies [5c7517a]
  - @cobaltcore-dev/aurora@2.1.0

## 1.2.14

### Patch Changes

- Updated dependencies [2b9bf93]
- Updated dependencies [cffc7ec]
- Updated dependencies [1d0facc]
- Updated dependencies [7dca5fb]
- Updated dependencies [060ec0b]
- Updated dependencies [2b9bf93]
- Updated dependencies [1d0facc]
- Updated dependencies [8c7b1e1]
- Updated dependencies [24c79e7]
- Updated dependencies [dedf5a8]
  - @cobaltcore-dev/aurora@2.0.0

## 1.2.13

### Patch Changes

- Updated dependencies [ab46357]
- Updated dependencies [b79f440]
- Updated dependencies [8f993b8]
  - @cobaltcore-dev/aurora@1.3.0

## 1.2.12

### Patch Changes

- ca098d0: fix: update dependencies to resolve security vulnerabilities

  - Update fastify to 5.12.1 (fixes CVE-2026-3635 trustProxy spoofing)
  - Update @commitlint/cli and @commitlint/config-conventional to 21.2.2
  - fast-uri updated to 3.1.6 and 4.1.3 (fixes CVE-2026-13676 variants)
  - Remove obsolete security overrides from pnpm-workspace.yaml

- Updated dependencies [c3b52d4]
- Updated dependencies [ce9aeb7]
- Updated dependencies [273aebb]
- Updated dependencies [7c01ea2]
- Updated dependencies [2275f02]
- Updated dependencies [0cadedd]
- Updated dependencies [4edfdc8]
- Updated dependencies [ca098d0]
- Updated dependencies [7036789]
- Updated dependencies [af20f8b]
- Updated dependencies [16e4e40]
- Updated dependencies [d35562a]
- Updated dependencies [70b0da6]
- Updated dependencies [fb23589]
- Updated dependencies [ecc682a]
- Updated dependencies [d8da79a]
- Updated dependencies [77c41c6]
- Updated dependencies [7b38217]
- Updated dependencies [ad13a73]
- Updated dependencies [127d410]
- Updated dependencies [37221d0]
- Updated dependencies [f5f1ce0]
- Updated dependencies [4ade8c9]
  - @cobaltcore-dev/aurora@1.2.0

## 1.2.11

### Patch Changes

- Updated dependencies [94476a1]
- Updated dependencies [a9c257a]
- Updated dependencies [1513d97]
- Updated dependencies [8e99f07]
  - @cobaltcore-dev/aurora@1.1.0

## 1.2.10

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
- Updated dependencies [163b2d2]
- Updated dependencies [9e817d0]
- Updated dependencies [0bfd055]
- Updated dependencies [f367c07]
- Updated dependencies [10a497c]
- Updated dependencies [13e2ae1]
- Updated dependencies [7d9e6aa]
- Updated dependencies [2c7bd0e]
- Updated dependencies [a0407b9]
- Updated dependencies [03cde79]
- Updated dependencies [502a1e9]
- Updated dependencies [e04eed1]
- Updated dependencies [f66da80]
- Updated dependencies [2309942]
- Updated dependencies [46256e9]
- Updated dependencies [9cdf0ae]
- Updated dependencies [9645ac6]
- Updated dependencies [d2c7efe]
- Updated dependencies [0eb35f0]
- Updated dependencies [0653da8]
- Updated dependencies [92bbecd]
- Updated dependencies [c65b027]
- Updated dependencies [b7576db]
- Updated dependencies [c98bccf]
- Updated dependencies [d00f84a]
- Updated dependencies [13e2ae1]
- Updated dependencies [4c34ce8]
- Updated dependencies [7d9e6aa]
- Updated dependencies [a7b73a1]
  - @cobaltcore-dev/aurora@1.0.0

## 1.2.9

### Patch Changes

- Updated dependencies [fa875c7]
  - @cobaltcore-dev/aurora@0.23.1

## 1.2.8

### Patch Changes

- Updated dependencies [1e9ba79]
- Updated dependencies [8b44234]
- Updated dependencies [cb548a4]
- Updated dependencies [24a187e]
- Updated dependencies [8944e74]
- Updated dependencies [a7ad5d1]
  - @cobaltcore-dev/aurora@0.23.0

## 1.2.7

### Patch Changes

- Updated dependencies [72d58f7]
  - @cobaltcore-dev/aurora@0.22.0

## 1.2.6

### Patch Changes

- Updated dependencies [0021456]
- Updated dependencies [566338f]
  - @cobaltcore-dev/aurora@0.21.0

## 1.2.5

### Patch Changes

- Updated dependencies [45e8c43]
  - @cobaltcore-dev/aurora@0.20.3

## 1.2.4

### Patch Changes

- Updated dependencies [6dd15fd]
  - @cobaltcore-dev/aurora@0.20.2

## 1.2.3

### Patch Changes

- Updated dependencies [7549dec]
- Updated dependencies [04cc26d]
  - @cobaltcore-dev/aurora@0.20.1

## 1.2.2

### Patch Changes

- Updated dependencies [c55b535]
- Updated dependencies [8679d8a]
  - @cobaltcore-dev/aurora@0.20.0

## 1.2.1

### Patch Changes

- Updated dependencies [622ad68]
  - @cobaltcore-dev/aurora@0.19.1

## 1.2.0

### Minor Changes

- 16440c1: Add CSR parsing and certificate details enhancements for Clavis PCA workflows.

### Patch Changes

- Updated dependencies [194a480]
- Updated dependencies [4518889]
  - @cobaltcore-dev/aurora@0.19.0

## 1.1.18

### Patch Changes

- Updated dependencies [d2cc53d]
- Updated dependencies [2f8cca6]
- Updated dependencies [914411a]
  - @cobaltcore-dev/aurora@0.18.0

## 1.1.17

### Patch Changes

- Updated dependencies [21584e0]
  - @cobaltcore-dev/aurora@0.17.1

## 1.1.16

### Patch Changes

- Updated dependencies [2e9d83f]
- Updated dependencies [1376e9f]
  - @cobaltcore-dev/aurora@0.17.0

## 1.1.15

### Patch Changes

- Updated dependencies [df25d7c]
- Updated dependencies [4291071]
  - @cobaltcore-dev/aurora@0.16.0

## 1.1.14

### Patch Changes

- Updated dependencies [3966415]
  - @cobaltcore-dev/aurora@0.15.0

## 1.1.13

### Patch Changes

- Updated dependencies [1205d67]
  - @cobaltcore-dev/aurora@0.14.1

## 1.1.12

### Patch Changes

- Updated dependencies [219ed22]
  - @cobaltcore-dev/aurora@0.14.0

## 1.1.11

### Patch Changes

- Updated dependencies [40ad7cb]
  - @cobaltcore-dev/aurora@0.13.1

## 1.1.10

### Patch Changes

- Updated dependencies [532cf06]
- Updated dependencies [16a5a52]
- Updated dependencies [f67c54f]
  - @cobaltcore-dev/aurora@0.13.0

## 1.1.9

### Patch Changes

- Updated dependencies [4abf513]
  - @cobaltcore-dev/aurora@0.12.1

## 1.1.8

### Patch Changes

- e070437: feat(server): replace crossDomainCookie with explicit cookieDomain config

  **Breaking change:** `crossDomainCookie` and `ENABLE_CROSS_DASHBOARD_COOKIE` are removed.

  Use the new `cookieDomain` config option (or `COOKIE_DOMAIN` env var) to explicitly set
  the cookie domain for cross-subdomain sharing (e.g., `.example.com`).

  When not set, cookies are host-specific (no cross-subdomain sharing).

  Also changes `SameSite` cookie attribute from `strict` to `lax` for consistency with
  other dashboards and better UX when following external links.

- Updated dependencies [e070437]
- Updated dependencies [63e7834]
- Updated dependencies [94552b7]
- Updated dependencies [63e7834]
  - @cobaltcore-dev/aurora@0.12.0

## 1.1.7

### Patch Changes

- Updated dependencies [8689aa9]
- Updated dependencies [c67430d]
- Updated dependencies [32223ac]
- Updated dependencies [4325092]
- Updated dependencies [4325092]
- Updated dependencies [bd484d5]
  - @cobaltcore-dev/aurora@0.11.0

## 1.1.6

### Patch Changes

- Updated dependencies [783d7f0]
- Updated dependencies [e232ad0]
- Updated dependencies [7a5acd1]
  - @cobaltcore-dev/aurora@0.10.0

## 1.1.5

### Patch Changes

- Updated dependencies [00bfb76]
  - @cobaltcore-dev/aurora@0.9.0

## 1.1.4

### Patch Changes

- Updated dependencies [bae772e]
  - @cobaltcore-dev/aurora@0.8.1

## 1.1.3

### Patch Changes

- Updated dependencies [2182bff]
- Updated dependencies [ae3a00b]
- Updated dependencies [ce6bb7a]
- Updated dependencies [e89fdbb]
- Updated dependencies [874b07d]
  - @cobaltcore-dev/aurora@0.8.0

## 1.1.2

### Patch Changes

- Updated dependencies [662f071]
  - @cobaltcore-dev/aurora@0.7.0

## 1.1.1

### Patch Changes

- Updated dependencies [8185a39]
- Updated dependencies [8185a39]
- Updated dependencies [0f4de1b]
- Updated dependencies [96fe087]
- Updated dependencies [9f9015a]
- Updated dependencies [aa91ba8]
  - @cobaltcore-dev/aurora@0.6.0

## 1.1.0

### Minor Changes

- 3536c95: Migrate policy files from YAML to JSON and unify storage policies
  - Convert all policy files from YAML to JSON format (compute, image, networking, storage)
  - Unify Swift and Ceph policies into single storage.json with consistent Swift terminology
  - Add startup validation for engine configuration in createPermissionRouter
  - Update router definitions to use .json filenames instead of .yaml

  Benefits:
  - Better tooling support (schema validation, editor autocomplete)
  - Consistent naming: storage:containers:_, storage:objects:_, storage:folders:\*
  - Backend-agnostic API (UI doesn't distinguish Swift vs Ceph)
  - Fewer files to maintain (4 instead of 6 policy files)
  - Errors caught at startup instead of runtime

### Patch Changes

- Updated dependencies [3536c95]
- Updated dependencies [2db15e8]
- Updated dependencies [33ac5e9]
- Updated dependencies [fe78936]
- Updated dependencies [9b00ac4]
- Updated dependencies [3a5a69b]
- Updated dependencies [42471fb]
- Updated dependencies [c954a3e]
- Updated dependencies [f73a00f]
- Updated dependencies [42471fb]
  - @cobaltcore-dev/aurora@0.5.0

## 1.0.6

### Patch Changes

- Updated dependencies [711736c]
- Updated dependencies [fc1bc08]
- Updated dependencies [641c699]
- Updated dependencies [fc861d5]
- Updated dependencies [5ab571f]
- Updated dependencies [e5d39a9]
  - @cobaltcore-dev/aurora@0.4.0

## 1.0.5

### Patch Changes

- Updated dependencies [a046b17]
  - @cobaltcore-dev/aurora@0.3.1

## 1.0.4

### Patch Changes

- Updated dependencies [ddd8b37]
- Updated dependencies [4f41ac0]
  - @cobaltcore-dev/aurora@0.3.0

## 1.0.3

### Patch Changes

- Updated dependencies [98db18f]
  - @cobaltcore-dev/aurora@0.2.2

## 1.0.2

### Patch Changes

- Updated dependencies [f14ab83]
- Updated dependencies [a194c98]
- Updated dependencies [717d53f]
  - @cobaltcore-dev/aurora@0.2.1

## 1.0.1

### Patch Changes

- Updated dependencies [b8a4cd7]
  - @cobaltcore-dev/aurora@0.2.0

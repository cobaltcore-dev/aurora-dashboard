# Data-fetching guardrails

Rules for fetching and mutating data. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../../SKILL.md](../../SKILL.md) for the scope legend.

> **Engineering conventions** — provisional grouping (see [architecture.md](architecture.md)); candidate to split into a dedicated Aurora engineering skill.

- **FETCH-1** `[scope: aurora]` Use one of the two approved patterns, matching the existing pattern in the surrounding module:

  **tRPC React Query (preferred):**

  ```tsx
  const { data, isLoading, error } = trpcReact.namespace.procedure.useQuery(params, {
    enabled: !!projectId,
    retry: false,
    staleTime: N * 1000,
  })
  const mutation = trpcReact.namespace.procedure.useMutation({
    onSuccess: () => utils.namespace.procedure.invalidate(),
    onError: (err) => setError(translateError(err)),
  })
  ```

  **Promise + React `use()` (list pages):**

  ```tsx
  const [promise, setPromise] = useState(() => createResourcePromise(...))
  // In child wrapped with <Suspense> + <ErrorBoundary>:
  const data = use(promise)
  startTransition(() => setPromise(createResourcePromise(...)))
  ```

- **FETCH-2** `[scope: aurora]` Permissions always default to `false` while loading (fail-closed). Never show UI controls before permissions are confirmed.

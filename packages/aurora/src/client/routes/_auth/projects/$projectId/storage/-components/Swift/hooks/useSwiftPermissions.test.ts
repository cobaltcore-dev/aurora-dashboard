import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { useSwiftPermissions, type SwiftPermissions } from "./useSwiftPermissions"

// ── tRPC mock ─────────────────────────────────────────────────────────────────

const h = vi.hoisted(() => ({
  queryArgs: null as unknown,
  queryOpts: null as unknown,
  results: null as boolean[] | null,
  isLoading: false,
  isError: false,
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    storage: {
      canUser: {
        useQuery: (
          args: unknown,
          opts: { select?: (data: boolean[]) => unknown; enabled?: boolean; staleTime?: number; gcTime?: number }
        ) => {
          h.queryArgs = args
          h.queryOpts = opts
          const raw = h.results ?? undefined
          // Apply the hook's `select` transform just as React Query would, so tests
          // receive a `SwiftPermissions` object rather than the raw boolean array.
          const data = raw !== undefined && opts.select ? opts.select(raw) : raw
          return {
            data,
            isLoading: h.isLoading,
            isError: h.isError,
          }
        },
      },
    },
  },
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

const ALL_TRUE = Array(13).fill(true)
const ALL_FALSE = Array(13).fill(false)

const ALL_KEYS: (keyof SwiftPermissions)[] = [
  "canCreateContainer",
  "canDeleteContainer",
  "canEmptyContainer",
  "canUpdateContainer",
  "canUpdateAcls",
  "canCreateObject",
  "canDeleteObject",
  "canCopyObject",
  "canMoveObject",
  "canShareObject",
  "canUpdateObjectMetadata",
  "canCreateFolder",
  "canDeleteFolder",
]

beforeEach(() => {
  vi.clearAllMocks()
  h.queryArgs = null
  h.queryOpts = null
  h.results = ALL_TRUE
  h.isLoading = false
  h.isError = false
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("useSwiftPermissions", () => {
  describe("query wiring", () => {
    it("passes the project id to canUser", () => {
      renderHook(() => useSwiftPermissions("proj-abc"))
      expect(h.queryArgs).toMatchObject({ project_id: "proj-abc" })
    })

    it("sends exactly 13 permission strings", () => {
      renderHook(() => useSwiftPermissions("proj-abc"))
      expect((h.queryArgs as { permission: string[] }).permission).toHaveLength(13)
    })

    it("only enables the query when a project id is provided", () => {
      renderHook(() => useSwiftPermissions("proj-abc"))
      expect(h.queryOpts).toMatchObject({ enabled: true })
    })

    it("disables the query when project id is empty", () => {
      renderHook(() => useSwiftPermissions(""))
      expect(h.queryOpts).toMatchObject({ enabled: false })
    })

    it("sets staleTime and gcTime to Infinity so permissions are fetched once per session", () => {
      renderHook(() => useSwiftPermissions("proj-abc"))
      expect(h.queryOpts).toMatchObject({ staleTime: Infinity, gcTime: Infinity })
    })
  })

  describe("result mapping", () => {
    it("maps all-true results to all-true permissions", () => {
      h.results = ALL_TRUE
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      for (const key of ALL_KEYS) {
        expect(result.current.permissions[key]).toBe(true)
      }
    })

    it("maps all-false results to all-false permissions", () => {
      h.results = ALL_FALSE
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      for (const key of ALL_KEYS) {
        expect(result.current.permissions[key]).toBe(false)
      }
    })

    it("maps each position independently", () => {
      // Only the first key (canCreateContainer) is true
      h.results = ALL_KEYS.map((_, i) => i === 0)
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      expect(result.current.permissions.canCreateContainer).toBe(true)
      expect(result.current.permissions.canDeleteContainer).toBe(false)
      expect(result.current.permissions.canDeleteFolder).toBe(false)
    })
  })

  describe("fail-closed defaults", () => {
    it("defaults all permissions to false while loading", () => {
      h.isLoading = true
      h.results = null
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      for (const key of ALL_KEYS) {
        expect(result.current.permissions[key]).toBe(false)
      }
      expect(result.current.isLoading).toBe(true)
    })

    it("defaults all permissions to false on error", () => {
      h.isError = true
      h.results = null
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      for (const key of ALL_KEYS) {
        expect(result.current.permissions[key]).toBe(false)
      }
      expect(result.current.isError).toBe(true)
    })

    it("treats a missing result entry as false rather than throwing", () => {
      // Server returns fewer entries than expected — should not blow up
      h.results = [true, true]
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      expect(result.current.permissions.canCreateContainer).toBe(true)
      expect(result.current.permissions.canDeleteContainer).toBe(true)
      expect(result.current.permissions.canEmptyContainer).toBe(false)
    })
  })

  describe("returned shape", () => {
    it("exposes isLoading and isError alongside permissions", () => {
      const { result } = renderHook(() => useSwiftPermissions("proj-abc"))
      expect(result.current).toHaveProperty("permissions")
      expect(result.current).toHaveProperty("isLoading")
      expect(result.current).toHaveProperty("isError")
    })
  })
})

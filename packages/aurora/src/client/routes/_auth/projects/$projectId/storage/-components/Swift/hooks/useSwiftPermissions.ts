import { trpcReact } from "@/client/trpcClient"

/**
 * Mutation-only permissions for the Swift Object Storage UI.
 *
 * Read/list/view/download actions are deliberately not represented here — this codebase's
 * established convention (see `useCephPermissions`) is to gate mutations only, never reads.
 *
 * Swift-specific notes:
 * - No versioning toggle, bucket policies, CORS, lifecycle, or credentials — those are
 *   Ceph/S3 concepts with no Swift analogue, so they are absent from this interface.
 * - `canUpdateContainer` gates all container-metadata mutations: quotas, static-website
 *   settings, and versioning location (all go through `updateContainerMetadata`).
 * - `canUpdateAcls` gates the Manage Access modal. Mapped to `update_acls` rather than
 *   `manage_acls` because the user is making changes, not just checking them.
 */
export interface SwiftPermissions {
  // Container mutations
  canCreateContainer: boolean
  canDeleteContainer: boolean
  canEmptyContainer: boolean
  canUpdateContainer: boolean // metadata, quotas, versioning location
  canUpdateAcls: boolean // Manage Access modal

  // Object mutations
  canCreateObject: boolean // upload
  canDeleteObject: boolean
  canCopyObject: boolean
  canMoveObject: boolean
  canShareObject: boolean // Share URL / temp URL
  canUpdateObjectMetadata: boolean // Edit Object Metadata modal

  // Folder mutations
  canCreateFolder: boolean
  canDeleteFolder: boolean
}

/**
 * Single source of truth mapping each `SwiftPermissions` key to the `storage:*` permission
 * string the server checks. The request array and the `select` key order below are both
 * derived from this map, so a reorder/insert here can't desync them the way two independently
 * maintained positional lists could — the `satisfies` clause fails to compile if a key is
 * missing or misspelled.
 *
 * Scope note: this only buys `SwiftPermissions`-key safety. `canUser`'s tRPC input is plain
 * `string` (not a literal union), so a typo'd permission string on the right-hand side still
 * only fails at runtime (see the module docblock in `permissionRouter.ts`).
 */
const PERMISSION_MAP = {
  canCreateContainer: "storage:containers:create",
  canDeleteContainer: "storage:containers:delete",
  canEmptyContainer: "storage:containers:empty",
  canUpdateContainer: "storage:containers:update",
  canUpdateAcls: "storage:containers:update_acls",
  canCreateObject: "storage:objects:create",
  canDeleteObject: "storage:objects:delete",
  canCopyObject: "storage:objects:copy",
  canMoveObject: "storage:objects:move",
  canShareObject: "storage:objects:share",
  canUpdateObjectMetadata: "storage:objects:update",
  canCreateFolder: "storage:folders:create",
  canDeleteFolder: "storage:folders:delete",
} as const satisfies Record<keyof SwiftPermissions, string>

// Module-level constants, not computed in the hook body: this array is part of the tRPC query
// key, so a fresh array identity on every render would defeat the `staleTime: Infinity` cache.
const PERMISSION_KEYS = Object.keys(PERMISSION_MAP) as (keyof SwiftPermissions)[]
const PERMISSION_REQUEST = PERMISSION_KEYS.map((key) => PERMISSION_MAP[key])

const DEFAULT_PERMISSIONS: SwiftPermissions = Object.fromEntries(
  PERMISSION_KEYS.map((key) => [key, false])
) as unknown as SwiftPermissions

/**
 * Hook to fetch Swift Object Storage mutation permissions for the current user.
 * Uses React Query with infinite cache since permissions don't change during a session.
 *
 * Defaults to all-false while loading or on error, so mutation controls stay hidden
 * (fail-closed) rather than being briefly or permanently shown for a permission the user
 * doesn't actually have. A `storage.json` missing one of the rules no longer needs this
 * global fallback to stay safe: `createPermissionRouter`'s `checkSinglePermission` catches
 * the policy engine's "rule not found" throw per key and returns `false` for just that key,
 * so one missing rule hides only the one action it governs, not the whole Swift permission set.
 */
export function useSwiftPermissions(projectId: string) {
  const {
    data: permissions = DEFAULT_PERMISSIONS,
    isLoading,
    isError,
  } = trpcReact.storage.canUser.useQuery(
    {
      project_id: projectId || "",
      permission: PERMISSION_REQUEST,
    },
    {
      enabled: Boolean(projectId),
      select: (results): SwiftPermissions =>
        Object.fromEntries(
          PERMISSION_KEYS.map((key, index) => [key, results[index] ?? false])
        ) as unknown as SwiftPermissions,
      staleTime: Infinity, // Permissions don't change during session
      gcTime: Infinity, // Keep in cache forever (previously cacheTime)
    }
  )

  return {
    permissions,
    isLoading,
    isError,
  }
}

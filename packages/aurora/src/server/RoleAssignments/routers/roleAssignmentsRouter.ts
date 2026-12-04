import { TRPCError } from "@trpc/server"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import type { SignalOpenstackServiceType } from "@cobaltcore-dev/signal-openstack"
import { projectScopedProcedure } from "@/server/trpc"
import { readCollection, readPrincipalReference, readRoleDefinition } from "../helpers/collections"
import { normalizeAssignments, paginateAssignments } from "../helpers/normalizeAssignments"
import {
  assignmentCollectionSchema,
  roleCollectionSchema,
  roleAssignmentListInputSchema,
  groupRoleDetailsInputSchema,
  groupIdentityResponseSchema,
  userRoleDetailsInputSchema,
  userIdentityResponseSchema,
  roleDetailsInputSchema,
  roleDefinitionResponseSchema,
} from "../types/roleAssignments"
import type {
  AssignmentListIssue,
  AssignmentListRow,
  AssignmentRole,
  GroupRoleDetailsResult,
  RoleAssignmentListResult,
  UserRoleDetailsResult,
  RoleDefinition,
} from "../types/roleAssignments"

const isForbidden = (error: unknown) =>
  (error instanceof TRPCError && error.code === "FORBIDDEN") ||
  (error instanceof SignalOpenstackApiError && error.statusCode === 403)

async function lookupRelatedPrincipal(
  identity: SignalOpenstackServiceType,
  principalType: "group" | "user",
  row: AssignmentListRow,
  signal: AbortSignal
) {
  let principal = { id: row.id, name: row.name }
  let identityState: GroupRoleDetailsResult["identityState"] = "available"
  try {
    const schema =
      principalType === "group"
        ? groupIdentityResponseSchema.transform((data) => data.group)
        : userIdentityResponseSchema.transform((data) => data.user)
    const response = await readPrincipalReference(identity, principalType, row.id, schema, signal)
    if (response.id !== row.id)
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity returned a different principal." })
    principal = { id: response.id, name: response.name || row.name }
  } catch (error) {
    if (signal.aborted || (error instanceof TRPCError && error.code === "UNAUTHORIZED")) throw error
    identityState =
      error instanceof TRPCError && error.code === "FORBIDDEN"
        ? "forbidden"
        : error instanceof TRPCError && error.code === "NOT_FOUND"
          ? "missing"
          : "error"
  }
  return { principal, identityState }
}

async function resolvePriorRoleLinks(
  identity: SignalOpenstackServiceType,
  roles: AssignmentRole[],
  domainId: string | undefined,
  signal: AbortSignal,
  clientSignal: AbortSignal
) {
  const candidates = new Set(
    roles.flatMap((role) =>
      role.sources.flatMap((source) =>
        source.priorRoleId && source.priorRoleId.length <= 200 && source.priorRoleId.trim() === source.priorRoleId
          ? [source.priorRoleId]
          : []
      )
    )
  )
  if (candidates.size === 0) return
  try {
    // One bounded catalog read, not a request waterfall per source. Only actual readable,
    // project-applicable definitions can link to the role detail destination.
    const catalog = await readCollection(
      identity,
      "roles",
      new URLSearchParams(),
      roleCollectionSchema,
      (data) => data.roles,
      signal
    )
    const visible = new Map(
      catalog.items.filter((role) => !role.domain_id || role.domain_id === domainId).map((role) => [role.id, role])
    )
    for (const role of roles)
      for (const source of role.sources) {
        if (source.priorRoleId) {
          source.canLinkPriorRole = candidates.has(source.priorRoleId) && visible.has(source.priorRoleId)
          if (source.canLinkPriorRole) source.priorRoleName = visible.get(source.priorRoleId)?.name || undefined
        }
      }
  } catch (error) {
    if (clientSignal.aborted || (error instanceof TRPCError && error.code === "UNAUTHORIZED")) throw error
    // Optional navigation context: catalog refusal/failure leaves the verified role sources
    // visible as text, without inventing authorization or blocking the identity detail.
  }
}

export const roleAssignmentsRouter = {
  getRoleDetails: projectScopedProcedure
    .input(roleDetailsInputSchema)
    .query(async ({ ctx, input }): Promise<RoleDefinition> => {
      const identity = ctx.openstack?.service("identity")
      if (!identity) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity service is unavailable." })
      const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(30_000)])
      const { role } = await readRoleDefinition(identity, input.role_id, roleDefinitionResponseSchema, signal)
      if (role.id !== input.role_id)
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity returned a different role." })
      const domainId = ctx.openstack?.getToken()?.tokenData.project?.domain?.id
      if (role.domain_id && role.domain_id !== domainId)
        throw new TRPCError({ code: "NOT_FOUND", message: "Role not found or not applicable to the selected project." })
      return role
    }),
  list: projectScopedProcedure
    .input(roleAssignmentListInputSchema)
    .query(async ({ ctx, input }): Promise<RoleAssignmentListResult> => {
      const identity = ctx.openstack?.service("identity")
      if (!identity) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity service is unavailable." })
      // Technical request deadline, matching Aurora's existing read-request default; not a product SLA.
      const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(30_000)])

      if (input.dataset === "roles") {
        const collection = await readCollection(
          identity,
          "roles",
          new URLSearchParams(),
          roleCollectionSchema,
          (data) => data.roles,
          signal
        )
        const domainId = ctx.openstack?.getToken()?.tokenData.project?.domain?.id
        // Global roles and role definitions belonging to the selected project's domain only.
        const roles = collection.items.filter((role) => !role.domain_id || role.domain_id === domainId)
        const complete = collection.complete && (!collection.items.some((role) => role.domain_id) || Boolean(domainId))
        const unique = [
          ...new Map(roles.map((role) => [role.id, { id: role.id, name: role.name || undefined, roles: [] }])).values(),
        ]
        unique.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id) || a.id.localeCompare(b.id))
        return paginateAssignments(unique, input, complete, complete ? [] : ["collection-incomplete"])
      }

      const params = new URLSearchParams({ "scope.project.id": input.project_id, include_names: "true" })
      const projectAssignmentsSchema = assignmentCollectionSchema.refine(
        (data) => data.role_assignments.every((assignment) => assignment.scope.project?.id === input.project_id),
        { message: "Identity returned assignments outside the selected project" }
      )
      const directPromise = readCollection(
        identity,
        "role_assignments",
        params,
        projectAssignmentsSchema,
        (data) => data.role_assignments,
        signal
      )
      if (input.dataset === "groups") {
        const direct = await directPromise
        const issues: AssignmentListIssue[] = []
        if (!direct.complete) issues.push("collection-incomplete")
        return paginateAssignments(
          normalizeAssignments(direct.items, [], "groups", input.project_id),
          input,
          direct.complete,
          issues
        )
      }

      const effectiveParams = new URLSearchParams(params)
      effectiveParams.set("effective", "")
      const [direct, effective] = await Promise.allSettled([
        directPromise,
        readCollection(
          identity,
          "role_assignments",
          effectiveParams,
          projectAssignmentsSchema,
          (data) => data.role_assignments,
          signal
        ),
      ])
      // Preserve the other dataset only for independently denied reads. Network/schema faults remain errors.
      for (const result of [direct, effective])
        if (result.status === "rejected" && !isForbidden(result.reason)) throw result.reason
      if (direct.status === "rejected" && effective.status === "rejected") throw direct.reason
      const issues: AssignmentListIssue[] = []
      if (direct.status === "rejected") issues.push("direct-forbidden")
      if (effective.status === "rejected") issues.push("effective-forbidden")
      const complete =
        direct.status === "fulfilled" &&
        effective.status === "fulfilled" &&
        direct.value.complete &&
        effective.value.complete
      if (!complete) issues.push("collection-incomplete")
      const rows = normalizeAssignments(
        direct.status === "fulfilled" ? direct.value.items : [],
        effective.status === "fulfilled" ? effective.value.items : [],
        "users",
        input.project_id
      )
      return paginateAssignments(rows, input, complete, issues)
    }),
  getGroupDetails: projectScopedProcedure
    .input(groupRoleDetailsInputSchema)
    .query(async ({ ctx, input }): Promise<GroupRoleDetailsResult> => {
      const identity = ctx.openstack?.service("identity")
      if (!identity) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity service is unavailable." })
      const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(30_000)])
      const params = new URLSearchParams({
        "scope.project.id": input.project_id,
        "group.id": input.group_id,
        include_names: "true",
      })
      const schema = assignmentCollectionSchema.refine(
        (data) =>
          data.role_assignments.every(
            (assignment) => assignment.scope.project?.id === input.project_id && assignment.group?.id === input.group_id
          ),
        { message: "Assignments do not match the requested project and group" }
      )
      const collection = await readCollection(
        identity,
        "role_assignments",
        params,
        schema,
        (data) => data.role_assignments,
        signal
      )
      const relatedGroup = normalizeAssignments(collection.items, [], "groups", input.project_id)[0]
      if (!relatedGroup) {
        throw new TRPCError({
          code: collection.complete ? "NOT_FOUND" : "PRECONDITION_FAILED",
          message: collection.complete
            ? "Group not found or not related to the selected project."
            : "The project relationship could not be established from an incomplete collection.",
        })
      }

      // Only look up a directory record after establishing its selected-project relationship.
      // Directory read authorization is independent of assignment-list authorization.
      const lookup = await lookupRelatedPrincipal(identity, "group", relatedGroup, signal)
      await resolvePriorRoleLinks(
        identity,
        relatedGroup.roles,
        ctx.openstack?.getToken()?.tokenData.project?.domain?.id,
        signal,
        ctx.signal
      )
      return {
        group: lookup.principal,
        identityState: lookup.identityState,
        roles: relatedGroup.roles,
        complete: collection.complete,
      }
    }),
  getUserDetails: projectScopedProcedure
    .input(userRoleDetailsInputSchema)
    .query(async ({ ctx, input }): Promise<UserRoleDetailsResult> => {
      const identity = ctx.openstack?.service("identity")
      if (!identity) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity service is unavailable." })
      const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(30_000)])
      const params = new URLSearchParams({
        "scope.project.id": input.project_id,
        "user.id": input.user_id,
        include_names: "true",
      })
      const effectiveParams = new URLSearchParams(params)
      effectiveParams.set("effective", "")
      const schema = assignmentCollectionSchema.refine(
        (data) =>
          data.role_assignments.every(
            (assignment) => assignment.scope.project?.id === input.project_id && assignment.user?.id === input.user_id
          ),
        { message: "Assignments do not match the requested project and user" }
      )
      const [direct, effective] = await Promise.allSettled([
        readCollection(identity, "role_assignments", params, schema, (data) => data.role_assignments, signal),
        readCollection(identity, "role_assignments", effectiveParams, schema, (data) => data.role_assignments, signal),
      ])
      for (const result of [direct, effective])
        if (result.status === "rejected" && !isForbidden(result.reason)) throw result.reason
      if (direct.status === "rejected" && effective.status === "rejected") throw direct.reason
      const complete =
        direct.status === "fulfilled" &&
        effective.status === "fulfilled" &&
        direct.value.complete &&
        effective.value.complete
      const issues: AssignmentListIssue[] = []
      if (direct.status === "rejected") issues.push("direct-forbidden")
      if (effective.status === "rejected") issues.push("effective-forbidden")
      if (!complete) issues.push("collection-incomplete")
      const relatedUser = normalizeAssignments(
        direct.status === "fulfilled" ? direct.value.items : [],
        effective.status === "fulfilled" ? effective.value.items : [],
        "users",
        input.project_id
      )[0]
      if (!relatedUser) {
        if (direct.status === "rejected") throw direct.reason
        if (effective.status === "rejected") throw effective.reason
        throw new TRPCError({
          code: complete ? "NOT_FOUND" : "PRECONDITION_FAILED",
          message: complete
            ? "User not found or not related to the selected project."
            : "The project relationship could not be established from an incomplete collection.",
        })
      }
      const lookup = await lookupRelatedPrincipal(identity, "user", relatedUser, signal)
      await resolvePriorRoleLinks(
        identity,
        relatedUser.roles,
        ctx.openstack?.getToken()?.tokenData.project?.domain?.id,
        signal,
        ctx.signal
      )
      return { user: lookup.principal, identityState: lookup.identityState, roles: relatedUser.roles, complete, issues }
    }),
}

import { z } from "zod"
import { projectScopedInputSchema } from "@/server/trpc"

export const identityReferenceSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullish(),
  domain: z.object({ id: z.string(), name: z.string().nullish() }).nullish(),
})

export const roleAssignmentSchema = z
  .object({
    role: identityReferenceSchema,
    user: identityReferenceSchema.optional(),
    group: identityReferenceSchema.optional(),
    scope: z.object({
      project: identityReferenceSchema.optional(),
      domain: identityReferenceSchema.optional(),
      "OS-INHERIT:inherited_to": z.string().optional(),
    }),
    links: z
      .object({
        assignment: z.string().nullish(),
        membership: z.string().nullish(),
        prior_role: z.string().nullish(),
      })
      .optional(),
  })
  .refine((assignment) => Boolean(assignment.user) !== Boolean(assignment.group), {
    message: "An assignment must contain exactly one principal",
  })

const collectionLinksSchema = z
  .object({
    next: z.string().nullish(),
    truncated: z.boolean().optional(),
  })
  .optional()

export const assignmentCollectionSchema = z.object({
  role_assignments: z.array(roleAssignmentSchema),
  links: collectionLinksSchema,
  truncated: z.boolean().optional(),
})

export const roleDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullish(),
  description: z.string().nullish(),
  // Role definitions use domain_id; include_names assignment references use domain objects.
  domain_id: z.string().nullish(),
})

export const roleDefinitionResponseSchema = z.object({ role: roleDefinitionSchema })

export const roleCollectionSchema = z.object({
  roles: z.array(roleDefinitionSchema),
  links: collectionLinksSchema,
  truncated: z.boolean().optional(),
})

export const roleAssignmentListInputSchema = projectScopedInputSchema.extend({
  dataset: z.enum(["users", "groups", "roles"]),
  search: z.string().trim().max(200).default(""),
  roleIds: z.array(z.string().trim().min(1).max(128)).max(50).default([]),
  page: z.number().int().min(1).max(100_000).default(1),
})

export const groupRoleDetailsInputSchema = projectScopedInputSchema.extend({
  group_id: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine((id) => id !== "." && !id.includes("..") && !/[\\/?#]/.test(id), "Invalid group ID"),
})

export const groupIdentityResponseSchema = z.object({
  group: z.object({ id: z.string().min(1), name: z.string().nullish() }),
})

export const userRoleDetailsInputSchema = projectScopedInputSchema.extend({
  user_id: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine((id) => id !== "." && !id.includes("..") && !/[\\/?#]/.test(id), "Invalid user ID"),
})

export const userIdentityResponseSchema = z.object({
  user: z.object({ id: z.string().min(1), name: z.string().nullish() }),
})

export const roleDetailsInputSchema = projectScopedInputSchema.extend({
  role_id: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine((id) => id !== "." && !id.includes("..") && !/[\\/?#]/.test(id), "Invalid role ID"),
})

export type RoleDefinition = z.infer<typeof roleDefinitionSchema>

export type RoleAssignment = z.infer<typeof roleAssignmentSchema>
export type IdentityReference = z.infer<typeof identityReferenceSchema>
export type RoleAssignmentListInput = z.infer<typeof roleAssignmentListInputSchema>

export type AssignmentSource = {
  kind: "direct" | "group" | "inherited" | "implied" | "unknown"
  groupId?: string
  groupName?: string
  originProjectId?: string
  originDomainId?: string
  priorRoleId?: string
  priorRoleName?: string
  canLinkPriorRole?: boolean
  incomplete: boolean
}

export type AssignmentRole = {
  id: string
  name?: string
  sources: AssignmentSource[]
}

export type AssignmentListRow = {
  id: string
  name?: string
  roles: AssignmentRole[]
}

export type AssignmentListIssue = "collection-incomplete" | "direct-forbidden" | "effective-forbidden"

export type GroupRoleDetailsResult = {
  group: { id: string; name?: string }
  identityState: "available" | "forbidden" | "missing" | "error"
  roles: AssignmentRole[]
  complete: boolean
}

export type UserRoleDetailsResult = {
  user: { id: string; name?: string }
  identityState: GroupRoleDetailsResult["identityState"]
  roles: AssignmentRole[]
  complete: boolean
  issues: AssignmentListIssue[]
}

export type RoleAssignmentListResult = {
  rows: AssignmentListRow[]
  roleOptions: { id: string; name?: string }[]
  complete: boolean
  totalCount?: number
  loadedCount: number
  filteredCount: number
  page: number
  pageCount: number
  issues: AssignmentListIssue[]
}

import { z } from "zod"

export const roleAssignmentSearchSchema = z.object({
  tab: z.enum(["users", "groups", "roles"]).catch("users"),
  search: z.string().trim().max(200).catch(""),
  roleIds: z.array(z.string().trim().min(1).max(128)).max(50).catch([]),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
})

export type RoleAssignmentSearch = z.infer<typeof roleAssignmentSearchSchema>

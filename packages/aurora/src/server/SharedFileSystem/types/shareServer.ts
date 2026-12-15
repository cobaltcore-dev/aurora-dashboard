import { z } from "zod"
import { projectScopedInputSchema } from "@/server/trpc"
import { optionalText, optionalBoolean } from "./fields"

/** Base share server schema — backend_details excluded, returned only when the caller has share_server:details permission. */
export const shareServerSchema = z.object({
  id: z.string().min(1),
  project_id: optionalText,
  status: optionalText,
  host: optionalText,
  share_network_id: optionalText,
  share_network_name: optionalText,
  share_network_subnet_id: optionalText,
  identifier: optionalText,
  task_state: optionalText,
  source_share_server_id: optionalText,
  is_auto_deletable: optionalBoolean,
  security_service_update_support: optionalBoolean,
  created_at: optionalText,
  updated_at: optionalText,
})

/** Share server schema with backend_details — only for callers with share_server:details permission. */
export const shareServerWithDetailsSchema = shareServerSchema.extend({
  backend_details: z.record(z.string(), z.unknown()).optional(),
})

export const listShareServersInputSchema = projectScopedInputSchema.extend({
  shareNetworkId: z.string().uuid(),
})

export const shareServerIdInputSchema = projectScopedInputSchema.extend({
  shareServerId: z.string().uuid(),
})

export type ShareServer = z.infer<typeof shareServerSchema>
export type ShareServerWithDetails = z.infer<typeof shareServerWithDetailsSchema>

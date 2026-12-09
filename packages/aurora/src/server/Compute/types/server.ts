import { z } from "zod"

const linkSchema = z.object({
  href: z.string().url().nullable().optional(),
  rel: z.string().nullable().optional(),
})

// OpenStack might return different network names than just "private".
// Nova emits the MAC and type under the namespaced keys "OS-EXT-IPS-MAC:mac_addr"
// and "OS-EXT-IPS:type"; capture both and keep flat `mac_addr`/`type` as the
// normalized output fields (populated by normalizeServerAddresses in the BFF).
// catchall keeps any other namespaced keys from being dropped.
const addressItemSchema = z
  .object({
    addr: z.string().optional(),
    mac_addr: z.string().optional(),
    type: z.string().optional(),
    version: z.number().optional(),
    "OS-EXT-IPS-MAC:mac_addr": z.string().optional(),
    "OS-EXT-IPS:type": z.string().optional(),
  })
  .catchall(z.unknown())

const addressesSchema = z.record(z.string(), z.array(addressItemSchema))

export const serverSchema = z
  .object({
    accessIPv4: z.string().optional().nullable(),
    accessIPv6: z.string().optional().nullable(),

    // More flexible addresses schema
    addresses: addressesSchema.optional(),

    created: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    // Nova returns a `fault` object for servers in the ERROR state, describing why.
    fault: z
      .object({
        code: z.number().optional(),
        created: z.string().optional(),
        message: z.string().optional(),
        details: z.string().optional(),
      })
      .optional()
      .nullable(),
    flavor: z
      .object({
        disk: z.number().optional(),
        ephemeral: z.number().optional(),
        extra_specs: z.record(z.string(), z.any()).optional(),
        original_name: z.string().optional(),
        ram: z.number().optional(),
        swap: z.number().optional(),
        vcpus: z.number().optional(),
      })
      .optional(),
    hostId: z.string().optional(),
    host_status: z
      .union([z.literal("UP"), z.literal("DOWN"), z.literal("UNKNOWN"), z.literal("MAINTENANCE"), z.literal("")])
      .optional(),
    id: z.string(),
    image: z
      .object({
        id: z.string().optional().nullable(),
        links: z.array(linkSchema).optional(),
      })
      .or(z.string()) // Sometimes OpenStack just returns the image ID as a string
      .optional()
      .nullable(),
    key_name: z.string().optional().nullable(),
    links: z.array(linkSchema).optional(),
    locked: z.boolean().optional(),
    locked_reason: z.string().optional().nullable(),
    metadata: z.record(z.string(), z.string()).optional(),
    name: z.string().optional().nullable(),
    "OS-DCF:diskConfig": z.union([z.literal("AUTO"), z.literal("MANUAL")]).optional(),
    "OS-EXT-AZ:availability_zone": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:host": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:hostname": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:hypervisor_hostname": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:instance_name": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:kernel_id": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:launch_index": z.number().optional(),
    "OS-EXT-SRV-ATTR:ramdisk_id": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:reservation_id": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:root_device_name": z.string().optional().nullable(),
    "OS-EXT-SRV-ATTR:user_data": z.string().optional().nullable(),
    "OS-EXT-STS:power_state": z.number().optional(),
    "OS-EXT-STS:task_state": z.string().optional().nullable(),
    "OS-EXT-STS:vm_state": z.string().optional().nullable(),
    // Nova returns only the id (and, from microversion 2.3, delete_on_termination) per attached volume.
    "os-extended-volumes:volumes_attached": z
      .array(
        z
          .object({
            id: z.string(),
            delete_on_termination: z.boolean().optional(),
          })
          .catchall(z.unknown())
      )
      .optional()
      .nullable(),

    // Fix 3: Accept non-hyphenated versions of these fields as well
    OS_EXT_SRV_ATTR_host: z.string().optional(),
    OS_EXT_STS_task_state: z.string().optional(),
    OS_EXT_STS_vm_state: z.string().optional(),

    progress: z.number().optional(),
    status: z
      .union([
        z.literal("ACTIVE"),
        z.literal("BUILD"),
        z.literal("DELETED"),
        z.literal("ERROR"),
        z.literal("HARD_REBOOT"),
        z.literal("MIGRATING"),
        z.literal("PASSWORD"),
        z.literal("PAUSED"),
        z.literal("REBOOT"),
        z.literal("REBUILD"),
        z.literal("RESCUE"),
        z.literal("RESIZE"),
        z.literal("REVERT_RESIZE"),
        z.literal("SHELVED"),
        z.literal("SHELVED_OFFLOADED"),
        z.literal("SOFT_DELETED"),
        z.literal("SUSPENDED"),
        z.literal("UNKNOWN"),
        z.literal("VERIFY_RESIZE"),
        z.string(),
      ])
      .optional(),
    tags: z.array(z.string()).optional(),
    tenant_id: z.string().optional().nullable(),
    updated: z.string().optional().nullable(),
  })
  .catchall(z.unknown())

export const serverResponseSchema = z.object({
  servers: z.array(serverSchema),
  servers_links: z.array(linkSchema).optional(),
})

export type Server = z.infer<typeof serverSchema>
export type ServerAddress = z.infer<typeof addressItemSchema>

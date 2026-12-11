import { describe, it, expect, vi } from "vitest"
import type { AuroraPortalContext } from "@/server/context"
import type { ShareNetwork } from "../types/shareNetwork"
import { withNeutronNames } from "./neutronNames"

const json = (data: unknown) => ({ ok: true, status: 200, json: async () => data })

function setup() {
  const get = vi.fn()
  const ctx = { openstack: { service: vi.fn().mockReturnValue({ get }) } } as unknown as AuroraPortalContext
  return { get, ctx }
}

const shareNetwork = (subnets: ShareNetwork["share_network_subnets"]): ShareNetwork => ({
  id: "sn-1",
  project_id: "project-1",
  share_network_subnets: subnets,
})

describe("withNeutronNames", () => {
  it("maps network and subnet names onto each subnet", async () => {
    const { get, ctx } = setup()
    get.mockImplementation(async (url: string) =>
      url.startsWith("v2.0/networks")
        ? json({ networks: [{ id: "net-1", name: "demo-private" }] })
        : json({ subnets: [{ id: "sub-1", name: "demo-private-v4" }] })
    )
    const result = await withNeutronNames(
      ctx,
      shareNetwork([{ id: "m-1", neutron_net_id: "net-1", neutron_subnet_id: "sub-1" }])
    )
    expect(result.share_network_subnets?.[0]).toMatchObject({
      neutron_net_name: "demo-private",
      neutron_subnet_name: "demo-private-v4",
    })
  })

  it("makes no Neutron call and gives null names without Neutron IDs", async () => {
    const { get, ctx } = setup()
    const input = shareNetwork([{ id: "m-1" }])
    const result = await withNeutronNames(ctx, input)
    expect(get).not.toHaveBeenCalled()
    expect(result).toBe(input)
  })

  it("keeps null/undefined subnets as they were", async () => {
    const { get, ctx } = setup()
    expect((await withNeutronNames(ctx, shareNetwork(null))).share_network_subnets).toBeNull()
    expect((await withNeutronNames(ctx, shareNetwork(undefined))).share_network_subnets).toBeUndefined()
    expect(get).not.toHaveBeenCalled()
  })

  it("sends one networks request for two subnets on the same network", async () => {
    const { get, ctx } = setup()
    get.mockImplementation(async (url: string) =>
      url.startsWith("v2.0/networks") ? json({ networks: [{ id: "net-1", name: "shared" }] }) : json({ subnets: [] })
    )
    const result = await withNeutronNames(
      ctx,
      shareNetwork([
        { id: "m-1", neutron_net_id: "net-1", neutron_subnet_id: "sub-1" },
        { id: "m-2", neutron_net_id: "net-1", neutron_subnet_id: "sub-2" },
      ])
    )
    const networkCalls = get.mock.calls.filter(([url]) => String(url).startsWith("v2.0/networks"))
    expect(networkCalls).toHaveLength(1)
    expect(String(networkCalls[0][0]).match(/id=net-1/g)).toHaveLength(1)
    expect(result.share_network_subnets?.map((s) => s.neutron_net_name)).toEqual(["shared", "shared"])
    expect(result.share_network_subnets?.map((s) => s.neutron_subnet_name)).toEqual([null, null])
  })

  it("gives null names when Neutron answers with an error status", async () => {
    const { get, ctx } = setup()
    get.mockResolvedValue({ ok: false, status: 403, json: async () => ({}) })
    const result = await withNeutronNames(
      ctx,
      shareNetwork([{ id: "m-1", neutron_net_id: "net-1", neutron_subnet_id: "sub-1" }])
    )
    expect(result.id).toBe("sn-1")
    expect(result.share_network_subnets?.[0]).toMatchObject({ neutron_net_name: null, neutron_subnet_name: null })
  })

  it("returns the share network unchanged when Neutron rejects", async () => {
    const { get, ctx } = setup()
    get.mockRejectedValue(new Error("boom"))
    const result = await withNeutronNames(
      ctx,
      shareNetwork([{ id: "m-1", neutron_net_id: "net-1", neutron_subnet_id: "sub-1" }])
    )
    expect(result.id).toBe("sn-1")
    expect(result.share_network_subnets?.[0].neutron_net_name).toBeNull()
  })

  it("returns the share network unchanged when the network service is missing", async () => {
    const ctx = { openstack: { service: vi.fn().mockReturnValue(undefined) } } as unknown as AuroraPortalContext
    const input = shareNetwork([{ id: "m-1", neutron_net_id: "net-1" }])
    expect(await withNeutronNames(ctx, input)).toBe(input)
  })

  it("gives null for a network missing from the answer", async () => {
    const { get, ctx } = setup()
    get.mockResolvedValue(json({ networks: [], subnets: [] }))
    const result = await withNeutronNames(ctx, shareNetwork([{ id: "m-1", neutron_net_id: "gone" }]))
    expect(result.share_network_subnets?.[0].neutron_net_name).toBeNull()
  })
})

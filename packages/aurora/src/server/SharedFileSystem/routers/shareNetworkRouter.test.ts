import { describe, it, expect } from "vitest"
import { setupManila, SHARE_NETWORK_ID, OTHER_PROJECT } from "./mockContext"

describe("shareNetworkRouter", () => {
  describe("listShareNetworks", () => {
    it("checks permission before making Manila call", async () => {
      const h = setupManila({ allowed: false })
      await expect(h.caller.sharedFileSystem.listShareNetworks({ project_id: "project-1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      })
      expect(h.get).not.toHaveBeenCalled()
    })

    it("calls the correct permission", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_networks: [] }))
      await h.caller.sharedFileSystem.listShareNetworks({ project_id: "project-1" })
      expect(h.check.mock.calls[0][1]).toBe("shared-file-system:share_networks:list")
    })

    it("sends the correct path and microversion header", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_networks: [] }))
      await h.caller.sharedFileSystem.listShareNetworks({ project_id: "project-1" })
      expect(h.get).toHaveBeenCalledWith(
        "share-networks/detail",
        expect.objectContaining({
          headers: { "X-OpenStack-Manila-API-Version": "2.65" },
        })
      )
    })

    it("filters out share networks from other projects", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(
        h.response({
          share_networks: [
            { id: "net-1", project_id: "project-1" },
            { id: "net-2", project_id: OTHER_PROJECT },
          ],
        })
      )
      const result = await h.caller.sharedFileSystem.listShareNetworks({ project_id: "project-1" })
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe("net-1")
    })

    it("makes no Neutron call and carries no name keys", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(
        h.response({
          share_networks: [
            {
              id: "net-1",
              project_id: "project-1",
              share_network_subnets: [{ id: "s-1", neutron_net_id: "n-1", neutron_subnet_id: "ns-1" }],
            },
          ],
        })
      )
      const result = await h.caller.sharedFileSystem.listShareNetworks({ project_id: "project-1" })
      expect(h.neutronGet).not.toHaveBeenCalled()
      expect(result[0].share_network_subnets?.[0]).not.toHaveProperty("neutron_net_name")
      expect(result[0].share_network_subnets?.[0]).not.toHaveProperty("neutron_subnet_name")
    })
  })

  describe("getShareNetworkById", () => {
    it("checks permission before making Manila call", async () => {
      const h = setupManila({ allowed: false })
      await expect(
        h.caller.sharedFileSystem.getShareNetworkById({ project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID })
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
      })
      expect(h.get).not.toHaveBeenCalled()
    })

    it("calls the correct permission", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_network: { id: SHARE_NETWORK_ID, project_id: "project-1" } }))
      await h.caller.sharedFileSystem.getShareNetworkById({ project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID })
      expect(h.check.mock.calls[0][1]).toBe("shared-file-system:share_networks:read")
    })

    it("sends the correct path", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_network: { id: SHARE_NETWORK_ID, project_id: "project-1" } }))
      await h.caller.sharedFileSystem.getShareNetworkById({ project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID })
      expect(h.get).toHaveBeenCalledWith(`share-networks/${SHARE_NETWORK_ID}`, expect.anything())
    })

    it("rejects invalid UUID", async () => {
      const h = setupManila()
      await expect(
        h.caller.sharedFileSystem.getShareNetworkById({ project_id: "project-1", shareNetworkId: "../other" })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
      })
      expect(h.get).not.toHaveBeenCalled()
    })

    it("returns share network when project_id matches", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_network: { id: SHARE_NETWORK_ID, project_id: "project-1" } }))
      const result = await h.caller.sharedFileSystem.getShareNetworkById({
        project_id: "project-1",
        shareNetworkId: SHARE_NETWORK_ID,
      })
      expect(result.id).toBe(SHARE_NETWORK_ID)
    })

    it("throws NOT_FOUND when project_id is different", async () => {
      const h = setupManila()
      h.get.mockResolvedValue(h.response({ share_network: { id: SHARE_NETWORK_ID, project_id: OTHER_PROJECT } }))
      await expect(
        h.caller.sharedFileSystem.getShareNetworkById({ project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
      })
    })

    it("uses list fallback when project_id is missing", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response({ share_network: { id: SHARE_NETWORK_ID } }))
      h.get.mockResolvedValueOnce(h.response({ share_networks: [{ id: SHARE_NETWORK_ID }] }))
      const result = await h.caller.sharedFileSystem.getShareNetworkById({
        project_id: "project-1",
        shareNetworkId: SHARE_NETWORK_ID,
      })
      expect(result.id).toBe(SHARE_NETWORK_ID)
      expect(h.get).toHaveBeenCalledTimes(2)
    })

    describe("Neutron names", () => {
      const withSubnet = {
        id: SHARE_NETWORK_ID,
        project_id: "project-1",
        share_network_subnets: [{ id: "s-1", neutron_net_id: "n-1", neutron_subnet_id: "ns-1" }],
      }
      const input = { project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID }

      it("returns resolved names on the subnets", async () => {
        const h = setupManila()
        h.get.mockResolvedValue(h.response({ share_network: withSubnet }))
        h.neutronGet.mockImplementation(async (url: string) =>
          h.response(
            url.startsWith("v2.0/networks")
              ? { networks: [{ id: "n-1", name: "demo-private" }] }
              : { subnets: [{ id: "ns-1", name: "demo-private-v4" }] }
          )
        )
        const result = await h.caller.sharedFileSystem.getShareNetworkById(input)
        expect(result.share_network_subnets?.[0]).toMatchObject({
          neutron_net_name: "demo-private",
          neutron_subnet_name: "demo-private-v4",
        })
        expect(h.neutronGet).toHaveBeenCalledTimes(2)
      })

      it("still returns the share network when Neutron fails", async () => {
        const h = setupManila()
        h.get.mockResolvedValue(h.response({ share_network: withSubnet }))
        const result = await h.caller.sharedFileSystem.getShareNetworkById(input)
        expect(result.id).toBe(SHARE_NETWORK_ID)
        expect(result.share_network_subnets?.[0].neutron_net_id).toBe("n-1")
        expect(result.share_network_subnets?.[0].neutron_net_name).toBeNull()
      })

      it("makes no Neutron call when forbidden", async () => {
        const h = setupManila({ allowed: false })
        await expect(h.caller.sharedFileSystem.getShareNetworkById(input)).rejects.toMatchObject({ code: "FORBIDDEN" })
        expect(h.neutronGet).not.toHaveBeenCalled()
      })

      it("makes no Neutron call for a foreign share network", async () => {
        const h = setupManila()
        h.get.mockResolvedValue(h.response({ share_network: { ...withSubnet, project_id: OTHER_PROJECT } }))
        await expect(h.caller.sharedFileSystem.getShareNetworkById(input)).rejects.toMatchObject({ code: "NOT_FOUND" })
        expect(h.neutronGet).not.toHaveBeenCalled()
      })
    })
  })
})

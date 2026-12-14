import { describe, it, expect } from "vitest"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import { setupManila, SHARE_NETWORK_ID, SHARE_SERVER_ID, OTHER_PROJECT } from "./mockContext"

const ownNetwork = { share_network: { id: SHARE_NETWORK_ID, project_id: "project-1" } }

describe("shareServerRouter", () => {
  describe("listShareServers", () => {
    const input = { project_id: "project-1", shareNetworkId: SHARE_NETWORK_ID }

    it("checks permission before making a Manila call", async () => {
      const h = setupManila({ allowed: false })
      await expect(h.caller.sharedFileSystem.listShareServers(input)).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(h.get).not.toHaveBeenCalled()
    })

    it("checks share_servers:list, then share_networks:read", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response(ownNetwork))
      h.get.mockResolvedValueOnce(h.response({ share_servers: [] }))
      await h.caller.sharedFileSystem.listShareServers(input)
      expect(h.check.mock.calls[0][1]).toBe("shared-file-system:share_servers:list")
      expect(h.check.mock.calls[1][1]).toBe("shared-file-system:share_networks:read")
    })

    it("reads the share network first, then share-servers with the filter and microversion header", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response(ownNetwork))
      h.get.mockResolvedValueOnce(h.response({ share_servers: [] }))
      await h.caller.sharedFileSystem.listShareServers(input)
      expect(h.get.mock.calls[0][0]).toBe(`share-networks/${SHARE_NETWORK_ID}`)
      expect(h.get.mock.calls[1][0]).toBe("share-servers")
      expect(h.get.mock.calls[1][1]).toMatchObject({
        queryParams: { share_network_id: SHARE_NETWORK_ID },
        headers: { "X-OpenStack-Manila-API-Version": "2.65" },
      })
    })

    it("does not list servers of a share network of another project", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response({ share_network: { id: SHARE_NETWORK_ID, project_id: OTHER_PROJECT } }))
      await expect(h.caller.sharedFileSystem.listShareServers(input)).rejects.toMatchObject({ code: "NOT_FOUND" })
      expect(h.get).toHaveBeenCalledTimes(1)
    })

    it("drops servers of another network or another project", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response(ownNetwork))
      h.get.mockResolvedValueOnce(
        h.response({
          share_servers: [
            { id: "own", project_id: "project-1", share_network_id: SHARE_NETWORK_ID },
            { id: "other-network", project_id: "project-1", share_network_id: "other-network" },
            { id: "other-project", project_id: OTHER_PROJECT, share_network_id: SHARE_NETWORK_ID },
          ],
        })
      )
      const result = await h.caller.sharedFileSystem.listShareServers(input)
      expect(result.map((server) => server.id)).toEqual(["own"])
    })

    it("never returns backend_details", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response(ownNetwork))
      h.get.mockResolvedValueOnce(
        h.response({
          share_servers: [
            {
              id: "own",
              project_id: "project-1",
              share_network_id: SHARE_NETWORK_ID,
              backend_details: { secret: "NEVER-RENDER" },
            },
          ],
        })
      )
      const result = await h.caller.sharedFileSystem.listShareServers(input)
      expect(result).toHaveLength(1)
      expect(result[0]).not.toHaveProperty("backend_details")
    })

    it("returns an empty array when there are no servers", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response(ownNetwork))
      h.get.mockResolvedValueOnce(h.response({ share_servers: [] }))
      expect(await h.caller.sharedFileSystem.listShareServers(input)).toEqual([])
    })

    it("rejects an invalid share network id", async () => {
      const h = setupManila()
      await expect(
        h.caller.sharedFileSystem.listShareServers({ project_id: "project-1", shareNetworkId: "nope" })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" })
    })
  })

  describe("getShareServerById", () => {
    const input = { project_id: "project-1", shareServerId: SHARE_SERVER_ID }

    it("checks permission before making a Manila call", async () => {
      const h = setupManila({ allowed: false })
      await expect(h.caller.sharedFileSystem.getShareServerById(input)).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(h.get).not.toHaveBeenCalled()
      expect(h.check.mock.calls[0][1]).toBe("shared-file-system:share_servers:read")
    })

    it("sends the correct path and microversion header", async () => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response({ share_server: { id: SHARE_SERVER_ID, project_id: "project-1" } }))
      await h.caller.sharedFileSystem.getShareServerById(input)
      expect(h.get).toHaveBeenCalledWith(
        `share-servers/${SHARE_SERVER_ID}`,
        expect.objectContaining({ headers: { "X-OpenStack-Manila-API-Version": "2.65" } })
      )
    })

    it("returns an own server with created_at and without backend_details when details permission is denied", async () => {
      const h = setupManila({ detailsAllowed: false })
      h.get.mockResolvedValueOnce(
        h.response({
          share_server: {
            id: SHARE_SERVER_ID,
            project_id: "project-1",
            created_at: "2026-01-01T00:00:00.000000",
            backend_details: { secret: "NEVER-RENDER" },
          },
        })
      )
      const result = await h.caller.sharedFileSystem.getShareServerById(input)
      expect(result.created_at).toBe("2026-01-01T00:00:00.000000")
      expect(result).not.toHaveProperty("backend_details")
    })

    it("returns backend_details when details permission is granted", async () => {
      const h = setupManila({ detailsAllowed: true })
      h.get.mockResolvedValueOnce(
        h.response({
          share_server: {
            id: SHARE_SERVER_ID,
            project_id: "project-1",
            created_at: "2026-01-01T00:00:00.000000",
            backend_details: { server_ip: "10.0.0.5", driver_version: "2.1.0" },
          },
        })
      )
      const result = await h.caller.sharedFileSystem.getShareServerById(input)
      expect(result.created_at).toBe("2026-01-01T00:00:00.000000")
      expect(result.backend_details).toEqual({ server_ip: "10.0.0.5", driver_version: "2.1.0" })
    })

    it.each([
      ["another project", { project_id: OTHER_PROJECT }],
      ["an empty project_id", { project_id: "" }],
      ["a missing project_id", {}],
    ])("returns NOT_FOUND for a server with %s", async (_name, extra) => {
      const h = setupManila()
      h.get.mockResolvedValueOnce(h.response({ share_server: { id: SHARE_SERVER_ID, ...extra } }))
      await expect(h.caller.sharedFileSystem.getShareServerById(input)).rejects.toMatchObject({ code: "NOT_FOUND" })
    })

    it("passes a Manila 404 through", async () => {
      const h = setupManila()
      h.get.mockRejectedValueOnce(new SignalOpenstackApiError("backend secret", 404))
      await expect(h.caller.sharedFileSystem.getShareServerById(input)).rejects.toMatchObject({ code: "NOT_FOUND" })
    })

    it("rejects an invalid share server id", async () => {
      const h = setupManila()
      await expect(
        h.caller.sharedFileSystem.getShareServerById({ project_id: "project-1", shareServerId: "nope" })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" })
      expect(h.get).not.toHaveBeenCalled()
    })
  })
})

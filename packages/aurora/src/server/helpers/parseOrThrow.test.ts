import { describe, it, expect, vi } from "vitest"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { parseOrThrow } from "./parseOrThrow"

describe("parseOrThrow", () => {
  const schema = z.object({ id: z.string(), name: z.string() })

  it("returns parsed data when input is valid", () => {
    const data = { id: "abc", name: "test" }
    const result = parseOrThrow(schema, data, "testRouter.procedure")
    expect(result).toEqual(data)
  })

  it("throws PARSE_ERROR with context in message when input is invalid", () => {
    expect(() => parseOrThrow(schema, { invalid: "data" }, "testRouter.procedure")).toThrow(
      new TRPCError({
        code: "PARSE_ERROR",
        message: "Failed to parse response in testRouter.procedure",
      })
    )
  })

  it("logs the Zod error details on parse failure", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined)

    expect(() => parseOrThrow(schema, { invalid: "data" }, "testRouter.procedure")).toThrow(TRPCError)

    expect(consoleErrorSpy).toHaveBeenCalledWith("Zod Parsing Error in testRouter.procedure:", expect.anything())

    consoleErrorSpy.mockRestore()
  })

  it("preserves branded types in the returned value", () => {
    const brandedSchema = z.object({ ts: z.string().brand("ISO8601Timestamp") })
    const result = parseOrThrow(brandedSchema, { ts: "2026-01-01T00:00:00Z" }, "ctx")
    expect(result.ts).toBe("2026-01-01T00:00:00Z")
  })
})

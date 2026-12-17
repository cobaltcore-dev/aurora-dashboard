import type { ZodType } from "zod"
import { TRPCError } from "@trpc/server"

/**
 * Parses an unknown value with a Zod schema, throwing a TRPCError on failure.
 * @param schema - Zod schema to validate against
 * @param data - Raw data to parse
 * @param context - Human-readable context string for the error log (e.g. "floatingIpRouter.list")
 */
export const parseOrThrow = <S extends ZodType>(schema: S, data: unknown, context: string) => {
  const parsed = schema.safeParse(data)

  if (!parsed.success) {
    console.error(`Zod Parsing Error in ${context}:`, parsed.error.issues)
    throw new TRPCError({
      code: "PARSE_ERROR",
      message: `Failed to parse response in ${context}`,
    })
  }

  return parsed.data
}

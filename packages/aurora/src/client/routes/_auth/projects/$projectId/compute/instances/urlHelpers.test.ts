import { describe, it, expect } from "vitest"
import type { Filter } from "@/client/components/ListToolbar/types"
import { parseFiltersFromUrl, buildFilterParams, buildUrlFilterParams } from "./urlHelpers"

const filterDefinitions: Filter[] = [
  { displayName: "Power State", filterName: "power_state", values: [], supportsMultiValue: true },
  { displayName: "Flavor", filterName: "flavor", values: [], supportsMultiValue: true },
  { displayName: "Availability Zone", filterName: "az", values: [] },
]

describe("instances urlHelpers", () => {
  it("parses the flavor filter from the URL, including multi-value", () => {
    expect(parseFiltersFromUrl({ flavor: "in:m1.small,m1.large", az: "az-1" })).toEqual([
      { name: "flavor", value: "m1.small" },
      { name: "flavor", value: "m1.large" },
      { name: "az", value: "az-1" },
    ])
  })

  it("maps the flavor filter to the BFF flavor param", () => {
    const selected = [
      { name: "flavor", value: "m1.small" },
      { name: "flavor", value: "m1.large" },
      { name: "az", value: "az-1" },
    ]
    expect(buildFilterParams(selected, filterDefinitions)).toEqual({
      flavor: "in:m1.small,m1.large",
      availability_zone: "az-1",
    })
  })

  it("writes the flavor filter to the URL and clears it when removed", () => {
    expect(buildUrlFilterParams([{ name: "flavor", value: "m1.small" }], filterDefinitions)).toEqual({
      power_state: undefined,
      flavor: "m1.small",
      az: undefined,
    })
    expect(buildUrlFilterParams([], filterDefinitions)).toEqual({
      power_state: undefined,
      flavor: undefined,
      az: undefined,
    })
  })
})

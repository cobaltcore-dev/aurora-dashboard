import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { TwoColumnDescriptionList } from "./TwoColumnDescriptionList"

describe("TwoColumnDescriptionList", () => {
  const items = [
    { label: "Name", value: "my-float" },
    { label: "Status", value: "ACTIVE" },
    { label: "IP Address", value: "10.0.0.1" },
    { label: "Region", value: "region-four" },
  ]

  it("renders all labels", () => {
    render(<TwoColumnDescriptionList items={items} />)
    for (const { label } of items) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it("renders all values", () => {
    render(<TwoColumnDescriptionList items={items} />)
    for (const { value } of items) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
  })

  it("truncates values", () => {
    render(<TwoColumnDescriptionList items={items} />)
    for (const { value } of items) {
      expect(screen.getByText(value)).toHaveClass("truncate")
    }
  })

  it("renders a value without the truncating wrapper when the item sets truncate: false", () => {
    const { container } = render(
      <TwoColumnDescriptionList
        items={[
          { label: "Name", value: "my-float" },
          { label: "Field", value: <input aria-label="field" />, truncate: false },
        ]}
      />
    )
    expect(screen.getByText("my-float")).toHaveClass("truncate")
    expect(screen.getByLabelText("field").closest(".truncate")).toBeNull()
    expect(container.querySelectorAll(".truncate")).toHaveLength(1)
  })

  it("splits items evenly across two columns", () => {
    const { container } = render(<TwoColumnDescriptionList items={items} />)
    const lists = container.querySelectorAll("dl")
    expect(lists).toHaveLength(2)
  })

  it("renders a single item in the first column", () => {
    render(<TwoColumnDescriptionList items={[{ label: "ID", value: "abc-123" }]} />)
    expect(screen.getByText("ID")).toBeInTheDocument()
    expect(screen.getByText("abc-123")).toBeInTheDocument()
  })

  it("renders an empty list without errors", () => {
    const { container } = render(<TwoColumnDescriptionList items={[]} />)
    expect(container).toBeTruthy()
  })

  it("renders a muted placeholder for empty values", () => {
    render(
      <TwoColumnDescriptionList
        items={[
          { label: "Null", value: null },
          { label: "Undefined", value: undefined },
          { label: "Empty string", value: "" },
          { label: "Empty array", value: [] },
        ]}
      />
    )
    expect(screen.getAllByText("- -")).toHaveLength(4)
  })
})

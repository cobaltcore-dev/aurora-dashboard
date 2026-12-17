import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { SharedFileSystemDescriptionList } from "./SharedFileSystemDescriptionList"

const makeItems = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `item-${i}`, label: `Label ${i}`, value: `Value ${i}` }))

describe("SharedFileSystemDescriptionList", () => {
  it("renders one DescriptionList for fewer than 8 items", () => {
    const { container } = render(<SharedFileSystemDescriptionList items={makeItems(5)} />)
    expect(container.querySelectorAll("dl")).toHaveLength(1)
    expect(screen.getByText("Label 4")).toBeInTheDocument()
    expect(screen.getByText("Value 4")).toBeInTheDocument()
  })

  it("renders two DescriptionLists from 8 items", () => {
    const { container } = render(<SharedFileSystemDescriptionList items={makeItems(8)} />)
    expect(container.querySelectorAll("dl")).toHaveLength(2)
  })

  it("renders one DescriptionList from 8 items when singleColumn", () => {
    const { container } = render(<SharedFileSystemDescriptionList items={makeItems(9)} singleColumn />)
    expect(container.querySelectorAll("dl")).toHaveLength(1)
    expect(screen.getByText("Label 8")).toBeInTheDocument()
  })

  it("shows the placeholder for empty values", () => {
    render(
      <SharedFileSystemDescriptionList
        items={[
          { label: "Empty", value: undefined },
          { label: "Blank", value: "" },
        ]}
      />
    )
    expect(screen.getAllByText("- -")).toHaveLength(2)
  })
})

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { ReactNode } from "react"
import { NeutronSubnetValue } from "./NeutronSubnetValue"

const Wrapper = ({ children }: { children: ReactNode }) => <I18nProvider i18n={i18n}>{children}</I18nProvider>

describe("NeutronSubnetValue", () => {
  afterEach(cleanup)

  it("shows the name with the copyable ID beneath", () => {
    render(<NeutronSubnetValue id="subnet-1" name="demo-private-v4" />, { wrapper: Wrapper })
    expect(screen.getByText("demo-private-v4")).toBeInTheDocument()
    expect(screen.getByText("subnet-1")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /copy subnet-1/i })).toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it.each([undefined, null, "  "])("shows only the copyable ID for name %j", (name) => {
    render(<NeutronSubnetValue id="subnet-1" name={name} />, { wrapper: Wrapper })
    expect(screen.getByText("subnet-1")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /copy subnet-1/i })).toBeInTheDocument()
    expect(screen.queryByText("- -")).not.toBeInTheDocument()
  })
})

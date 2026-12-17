import { describe, test, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor, act } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { useForm } from "@tanstack/react-form"
import { RuleTypeSection } from "./RuleTypeSection"
import { DEFAULT_VALUES } from "../types"
import { createRuleFormSchema } from "../validation/formSchema"

// ─── Test wrapper component ───────────────────────────────────────────────────

function TestWrapper({ disabled = false, defaultRuleType = "ssh" }: { disabled?: boolean; defaultRuleType?: string }) {
  const form = useForm({
    defaultValues: {
      ...DEFAULT_VALUES,
      ruleType: defaultRuleType,
    },
    validators: {
      onSubmit: createRuleFormSchema,
    },
    onSubmit: async () => {},
  })

  return (
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <RuleTypeSection form={form} disabled={disabled} />
        <form.Subscribe selector={(state) => [state.values.portFrom, state.values.portTo]}>
          {([portFrom, portTo]) => <output data-testid="ports">{`${portFrom}|${portTo}`}</output>}
        </form.Subscribe>
      </PortalProvider>
    </I18nProvider>
  )
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("RuleTypeSection", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await act(async () => {
      i18n.activate("en")
    })
  })

  describe("Rendering", () => {
    test("renders Rule Type select", () => {
      render(<TestWrapper />)
      expect(screen.getByLabelText(/Rule Type/i)).toBeInTheDocument()
    })

    test("explains what a preset does", () => {
      render(<TestWrapper />)
      expect(
        screen.getByText(
          "Service presets fill in the protocol and port. Use a custom TCP or UDP rule to set the ports, a custom ICMP rule to set the ICMP type and code, or Other Protocol for any other protocol."
        )
      ).toBeInTheDocument()
    })

    test("renders with default SSH rule type", () => {
      render(<TestWrapper />)
      // ComboBox shows the selected value in the input's placeholder
      const input = screen.getByLabelText(/Rule Type/i) as HTMLInputElement
      expect(input.placeholder).toBe("SSH")
    })

    test("renders custom rule options", async () => {
      const user = userEvent.setup()
      render(<TestWrapper />)
      // Check ComboBox input is present
      const input = screen.getByLabelText(/Rule Type/i)
      expect(input).toBeInTheDocument()

      // Open the ComboBox to check options are available
      await user.click(input)
      expect(screen.getByRole("option", { name: "SSH" })).toBeInTheDocument()
    })
  })

  describe("Placeholder", () => {
    test("shows the placeholder when no rule type is selected", () => {
      render(<TestWrapper defaultRuleType="" />)
      const input = screen.getByLabelText(/Rule Type/i) as HTMLInputElement
      expect(input.placeholder).toBe("Select a rule type...")
    })

    test("does not offer the placeholder as an option", async () => {
      const user = userEvent.setup()
      render(<TestWrapper defaultRuleType="" />)

      await user.click(screen.getByLabelText(/^Rule Type/i))

      expect(screen.getByRole("option", { name: "Custom TCP Rule" })).toBeInTheDocument()
      expect(screen.queryByRole("option", { name: "Select a rule type..." })).not.toBeInTheDocument()
    })

    test("shows the required error when the select is left without a choice", async () => {
      const user = userEvent.setup()
      render(<TestWrapper defaultRuleType="" />)

      // Opening the list is not leaving the field
      await user.click(screen.getByLabelText(/^Rule Type/i))
      expect(screen.queryByText("Rule type is required")).not.toBeInTheDocument()

      await user.keyboard("{Escape}")
      await user.tab()

      expect(await screen.findByText("Rule type is required")).toBeInTheDocument()
    })
  })

  describe("User interactions", () => {
    test("allows selecting a different rule type", async () => {
      const user = userEvent.setup()
      render(<TestWrapper />)

      const input = screen.getByLabelText(/Rule Type/i) as HTMLInputElement
      await user.click(input)

      // Find and click HTTP option
      await user.click(screen.getByRole("option", { name: "HTTP" }))

      await waitFor(() => {
        // ComboBox shows the selected value in the input's placeholder
        expect(input.placeholder).toBe("HTTP")
      })
    })

    test("can be disabled", () => {
      render(<TestWrapper disabled={true} />)
      const select = screen.getByLabelText(/Rule Type/i) as HTMLSelectElement
      expect(select).toBeDisabled()
    })
  })

  describe("Preset ports", () => {
    const choose = async (label: string) => {
      const user = userEvent.setup()
      const input = screen.getByLabelText(/^Rule Type/i)
      await user.click(input)
      // Clear any existing filter text to show all options
      await user.clear(input)
      await user.click(screen.getByRole("option", { name: label }))
    }

    test("leaves Port (to) empty for a single-port preset", async () => {
      render(<TestWrapper defaultRuleType="" />)

      await choose("HTTP")

      expect(screen.getByTestId("ports")).toHaveTextContent("80|")
    })

    test("fills both ports for a range preset", async () => {
      render(<TestWrapper defaultRuleType="" />)

      await choose("All TCP")

      expect(screen.getByTestId("ports")).toHaveTextContent("1|65535")
    })

    test("clears the ports for a custom rule", async () => {
      render(<TestWrapper defaultRuleType="" />)

      await choose("HTTP")
      await choose("Custom TCP Rule")

      // Allow form state to update
      await waitFor(() => {
        expect(screen.getByTestId("ports")).toHaveTextContent(/^\|$/)
      })
    })
  })

  describe("Initial values", () => {
    test("displays custom rule type when provided", () => {
      render(<TestWrapper defaultRuleType="custom-tcp" />)
      // ComboBox shows the selected value in the input's placeholder
      const input = screen.getByLabelText(/Rule Type/i) as HTMLInputElement
      expect(input.placeholder).toBe("Custom TCP Rule")
    })

    test("displays HTTPS rule type when provided", () => {
      render(<TestWrapper defaultRuleType="https" />)
      // ComboBox shows the selected value in the input's placeholder
      const input = screen.getByLabelText(/Rule Type/i) as HTMLInputElement
      expect(input.placeholder).toBe("HTTPS")
    })
  })
})

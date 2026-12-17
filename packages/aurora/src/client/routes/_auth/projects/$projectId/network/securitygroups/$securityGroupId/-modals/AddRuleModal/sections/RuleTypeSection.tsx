import { useState, useCallback } from "react"
import { useStore } from "@tanstack/react-form"
import { FormRow, FormSection, ComboBox, ComboBoxOption } from "@cloudoperators/juno-ui-components"
import { useLingui } from "@lingui/react/macro"
import { RULE_PRESETS } from "../rulePresets"
import { useRuleFieldError } from "../validation/fieldErrors"
import type { AddRuleFormApi } from "../AddRuleModal"

interface RuleTypeSectionProps {
  form: AddRuleFormApi
  disabled?: boolean
}

export function RuleTypeSection({ form, disabled = false }: RuleTypeSectionProps) {
  const { t } = useLingui()
  const ruleTypeError = useRuleFieldError(form, "ruleType")

  // Track the input text separately from the selected value
  const [inputValue, setInputValue] = useState("")

  // Get the label for currently selected value — reactive subscription
  const currentRuleType = useStore(form.store, (state) => state.values.ruleType)
  const selectedPreset = RULE_PRESETS.find((p) => p.value === currentRuleType)

  // Filter presets based on input
  const filteredPresets = inputValue.trim()
    ? RULE_PRESETS.filter((p) => p.label.toLowerCase().includes(inputValue.toLowerCase()))
    : RULE_PRESETS

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value)
  }, [])

  return (
    // Untitled section: gives Rule Type the same gap before the next section as the titled ones
    <FormSection>
      <form.Field name="ruleType" mode="value">
        {(field) => (
          <FormRow>
            <ComboBox
              id="ruleType"
              label={t`Rule Type`}
              value={inputValue || undefined}
              valueLabel={!inputValue && selectedPreset ? selectedPreset.label : undefined}
              onChange={(value: string) => {
                const newRuleType = String(value || "")

                // Update form field via field.handleChange for proper lifecycle tracking
                field.handleChange(newRuleType)

                // Clear input after selection
                setInputValue("")

                // Update dependent fields when preset changes
                const preset = RULE_PRESETS.find((p) => p.value === newRuleType)
                if (!preset) return

                // Update protocol field
                form.setFieldValue("protocol", preset.protocol)

                // For TCP/UDP presets: update port fields
                if (preset.protocol === "tcp" || preset.protocol === "udp") {
                  if (preset.portRangeMin !== null && preset.portRangeMax !== null) {
                    form.setFieldValue("portFrom", String(preset.portRangeMin))
                    form.setFieldValue(
                      "portTo",
                      preset.portRangeMax !== preset.portRangeMin ? String(preset.portRangeMax) : ""
                    )
                  } else {
                    form.setFieldValue("portFrom", "")
                    form.setFieldValue("portTo", "")
                  }
                } else {
                  form.setFieldValue("portFrom", "")
                  form.setFieldValue("portTo", "")
                }

                // No preset carries an ICMP type/code: start from "all types and codes" on every change
                form.setFieldValue("icmpType", "")
                form.setFieldValue("icmpCode", "")
              }}
              onInputChange={handleInputChange}
              onBlur={field.handleBlur}
              disabled={disabled}
              placeholder={selectedPreset?.label ?? t`Select a rule type...`}
              required
              errortext={ruleTypeError}
              helptext={t`Service presets fill in the protocol and port. Use a custom TCP or UDP rule to set the ports, a custom ICMP rule to set the ICMP type and code, or Other Protocol for any other protocol.`}
            >
              {filteredPresets.map((preset) => (
                <ComboBoxOption key={preset.value} value={preset.value} label={preset.label}>
                  {preset.label}
                </ComboBoxOption>
              ))}
            </ComboBox>
          </FormRow>
        )}
      </form.Field>
    </FormSection>
  )
}

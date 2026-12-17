import { useState, useCallback } from "react"
import { useStore } from "@tanstack/react-form"
import {
  FormRow,
  FormSection,
  TextInput,
  ComboBox,
  ComboBoxOption,
  RadioGroup,
  Radio,
} from "@cloudoperators/juno-ui-components"
import { useLingui } from "@lingui/react/macro"
import type { AddRuleFormApi } from "../AddRuleModal"
import { useRuleFieldError, hideRuleFieldError } from "../validation/fieldErrors"
import { EthertypeSection } from "./DirectionEthertypeSection"

interface RemoteSourceSectionProps {
  form: AddRuleFormApi
  disabled?: boolean
  availableSecurityGroups: Array<{ id: string; name: string | null }>
}

export function RemoteSourceSection({ form, disabled = false, availableSecurityGroups }: RemoteSourceSectionProps) {
  const { t } = useLingui()
  const remoteCidrError = useRuleFieldError(form, "remoteCidr")
  const remoteSecurityGroupError = useRuleFieldError(form, "remoteSecurityGroupId")

  // Track input text for security group ComboBox
  const [sgInputValue, setSgInputValue] = useState("")

  // Get label for currently selected security group — reactive subscription
  const currentSecurityGroupId = useStore(form.store, (state) => state.values.remoteSecurityGroupId)
  const selectedSg = availableSecurityGroups.find((sg) => sg.id === currentSecurityGroupId)

  // Filter security groups based on input
  const filteredSecurityGroups = sgInputValue.trim()
    ? availableSecurityGroups.filter(
        (sg) =>
          (sg.name?.toLowerCase().includes(sgInputValue.toLowerCase()) ?? false) ||
          sg.id.toLowerCase().includes(sgInputValue.toLowerCase())
      )
    : availableSecurityGroups

  const handleSgInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSgInputValue(e.target.value)
  }, [])

  return (
    // #1426: designers asked for Remote and its dependent fields to read as one titled section
    <FormSection title={t`Remote`}>
      {/* Remote Source Type Toggle */}
      <form.Field name="remoteSourceType" mode="value">
        {(remoteSourceTypeField) => (
          <FormRow>
            <RadioGroup
              name="remoteSourceType"
              // The FormSection title "Remote" is the group's visible label
              aria-label={t`Remote type`}
              selected={remoteSourceTypeField.state.value}
              onChange={(value: string) =>
                remoteSourceTypeField.handleChange(String(value) as "cidr" | "security_group")
              }
              disabled={disabled}
              helptext={t`The other end of the traffic: where it comes from (ingress) or where it goes to (egress). CIDR is recommended.`}
            >
              <div className="flex gap-4">
                <Radio value="cidr" label={t`CIDR`} />
                <Radio value="security_group" label={t`Security Group`} />
              </div>
            </RadioGroup>
          </FormRow>
        )}
      </form.Field>

      {/* Remote CIDR (conditional) */}
      <form.Field name="remoteSourceType">
        {(remoteSourceTypeField) =>
          remoteSourceTypeField.state.value === "cidr" ? (
            <form.Field name="remoteCidr">
              {(remoteCidrField) => (
                <FormRow>
                  <TextInput
                    id="remoteCidr"
                    name="remoteCidr"
                    label={t`Remote IP Prefix`}
                    value={remoteCidrField.state.value}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      remoteCidrField.handleChange(e.target.value)
                      hideRuleFieldError(form, "remoteCidr")
                    }}
                    onBlur={remoteCidrField.handleBlur}
                    errortext={remoteCidrError}
                    helptext={t`IPv4 or IPv6 CIDR, e.g. 10.0.0.0/24 or ::/0. Leave empty to allow any IPv4 address.`}
                    disabled={disabled}
                  />
                </FormRow>
              )}
            </form.Field>
          ) : null
        }
      </form.Field>

      {/* Remote Security Group + IP Version (conditional) */}
      <form.Field name="remoteSourceType">
        {(remoteSourceTypeField) =>
          remoteSourceTypeField.state.value === "security_group" ? (
            <>
              <form.Field name="remoteSecurityGroupId">
                {(field) => (
                  <FormRow>
                    <ComboBox
                      id="remoteSecurityGroupId"
                      label={t`Remote Security Group`}
                      value={sgInputValue || undefined}
                      valueLabel={!sgInputValue && selectedSg ? selectedSg.name || selectedSg.id : undefined}
                      onChange={(value: string) => {
                        field.handleChange(String(value))
                        setSgInputValue("")
                      }}
                      onInputChange={handleSgInputChange}
                      onBlur={field.handleBlur}
                      placeholder={selectedSg ? selectedSg.name || selectedSg.id : t`Select a security group...`}
                      required
                      errortext={remoteSecurityGroupError}
                      helptext={t`Applies to traffic to or from any instance in the selected group.`}
                      disabled={disabled}
                    >
                      {filteredSecurityGroups.map((sg) => (
                        <ComboBoxOption key={sg.id} value={sg.id} label={sg.name || sg.id}>
                          {sg.name || sg.id}
                        </ComboBoxOption>
                      ))}
                    </ComboBox>
                  </FormRow>
                )}
              </form.Field>
              <EthertypeSection form={form} disabled={disabled} />
            </>
          ) : null
        }
      </form.Field>
    </FormSection>
  )
}

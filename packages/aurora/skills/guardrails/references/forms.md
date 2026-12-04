# Form guardrails

Rules for forms, inputs, and fields. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **FORM-1** `[scope: design-system]` Every form input element **must have a persistent label**. A placeholder should never act as a label.
- **FORM-2** `[scope: design-system]` A placeholder should communicate how the expected input of the element should be formed, not what it should be.
- **FORM-3** `[scope: design-system]` A form input with placeholder must also have a label.
- **FORM-4** `[scope: design-system]` Use helptext only where it supplies meaningful, additional information that neither the label nor a placeholder convey. A helptext should never just mirror or repeat the label or the placeholder.
- **FORM-5** `[scope: design-system]` Set a field's label, help text, and error text through the component's own `label` / `helptext` / `errortext` props — never via a manually placed adjacent `<p>`. Using the props also wires up `aria-describedby` automatically.
- **FORM-6** `[scope: design-system]` Mark required fields with a visible indicator, not color alone.
- **FORM-7** `[scope: design-system]` Keep validation and error wording consistent across forms: the same failure must produce the same message everywhere (e.g. one agreed phrasing for a required-field error), not ad-hoc per-field variations.
- **FORM-8** `[scope: aurora]` Preferred form stack: `@tanstack/react-form` with Zod schema validators.

  ```tsx
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: z.object({ name: z.string().min(1) }) },
    onSubmit: async ({ value }) => { ... },
  })
  <form.Field name="name">
    {(field) => (
      <TextInput
        label={t`Name`}
        required
        value={field.state.value}
        onChange={(e) => field.handleChange(e.target.value)}
        onBlur={field.handleBlur}
        invalid={field.state.meta.errors.length > 0}
        errortext={field.state.meta.errors[0]}
      />
    )}
  </form.Field>
  ```

- **FORM-9** `[scope: design-system]` Validate **on blur** by default; always re-validate all fields **on submit**. Validate **as-you-type** only for strict-format fields (slug, key pattern). Never show errors on untouched fields before submit.
- **FORM-10** `[scope: design-system]` Inline errors below the field for single-field failures; `<Message variant="error">` at the form top for cross-field or multi-field failures — never both for the same error. Cross-field errors go on the dependent field, not the first field filled in.
- **FORM-11** `[scope: design-system]` `autoFocus` on the primary input; `disabled={isMutating}` on all inputs during in-flight mutations.
- **FORM-12** `[scope: design-system]` Submit button: primary action rightmost, cancel to its left; show a busy state and disable both on submit to prevent duplicate submissions; use `primary-danger` when the submit is destructive. Disable submit button while validation errors exist or mandatory fields are unfilled.
- **FORM-13** `[scope: design-system]` On success: navigate to the new/edited entity's detail view, **or** (modal) close and show a confirming toast, **or** show an inline confirmation — never combine a toast with an inline confirmation for the same action.
- **FORM-14** `[scope: design-system]` Distinguish failures: validation errors stay inline and keep the form open; server-side errors show a `Message` at the form top (or inside the modal) explaining what went wrong and whether retry helps.

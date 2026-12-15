import { Trans } from "@lingui/react/macro"
import { t } from "@lingui/core/macro"
import { Button, Stack } from "@cloudoperators/juno-ui-components"

export function getCrosslinkBackToast(source: string, onBack: () => void, onDismiss: () => void) {
  return {
    message: (
      <Stack
        direction="horizontal"
        gap="0"
        className="app-crosslink-notification bg-theme-background-lvl-1 border-theme-default shadow-theme-default max-w-full items-center rounded border p-0.5"
      >
        <Button
          size="small"
          variant="subdued"
          icon="chevronLeft"
          aria-label={t`Back to ${source}`}
          className="!bg-transparent"
          onClick={onBack}
        >
          <Trans>Back to {source}</Trans>
        </Button>
        <Button
          size="xs"
          variant="subdued"
          icon="close"
          aria-label={t`Dismiss back shortcut`}
          className="!bg-transparent [&_.juno-icon]:size-4"
          onClick={onDismiss}
        />
      </Stack>
    ),
    description: undefined,
  }
}

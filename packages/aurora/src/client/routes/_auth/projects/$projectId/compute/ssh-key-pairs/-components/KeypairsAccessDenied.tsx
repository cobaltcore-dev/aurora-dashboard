import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"

export const KeypairsAccessDenied = () => {
  const { t } = useLingui()

  return (
    <Status
      status="error"
      title={t`Access Denied`}
      body={t`You don't have permission to view SSH key pairs in this project. Contact your administrator to grant you the necessary permissions.`}
    />
  )
}

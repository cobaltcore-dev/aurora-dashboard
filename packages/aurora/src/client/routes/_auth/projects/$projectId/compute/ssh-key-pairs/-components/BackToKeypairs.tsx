import { useNavigate } from "@tanstack/react-router"
import { Button } from "@cloudoperators/juno-ui-components"
import { useLingui } from "@lingui/react/macro"
import { useProjectId } from "@/client/hooks"

export const BackToKeypairs = () => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  return (
    <Button
      variant="primary"
      onClick={() => navigate({ to: "/projects/$projectId/compute/ssh-key-pairs", params: { projectId } })}
    >
      {t`Back to SSH Key Pairs`}
    </Button>
  )
}

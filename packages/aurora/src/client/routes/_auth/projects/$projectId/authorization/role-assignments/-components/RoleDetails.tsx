import { Suspense } from "react"
import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { ErrorBoundary } from "react-error-boundary"
import { TRPCClientError } from "@trpc/client"
import { useLingui } from "@lingui/react/macro"
import {
  Button,
  Container,
  DescriptionDefinition,
  DescriptionList,
  DescriptionTerm,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"
import ClipboardText from "@/client/components/ClipboardText"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"

type Props = { projectId: string; roleId: string; routeId: string }

export function RoleDetails(props: Props) {
  const { t } = useLingui()
  const { reset } = useQueryErrorResetBoundary()
  return (
    <ErrorBoundary
      onReset={reset}
      resetKeys={[props.projectId, props.roleId]}
      fallbackRender={({ error, resetErrorBoundary }) => {
        const code = error instanceof TRPCClientError ? error.data?.code : undefined
        const upstreamStatus =
          error instanceof TRPCClientError
            ? /^Identity read request failed \(HTTP (\d{3})\)\.$/.exec(error.message)?.[1]
            : undefined
        const status =
          upstreamStatus ??
          (error instanceof TRPCClientError ? error.data?.httpStatus : undefined) ??
          ({ UNAUTHORIZED: 401, FORBIDDEN: 403, NOT_FOUND: 404 } as Record<string, number>)[code ?? ""] ??
          500
        return (
          <>
            <ContentHeader title={t`Role Details`} projectId={props.projectId} />
            <RouteIdLevelDefaultError
              code={status}
              errorTitle={
                code === "UNAUTHORIZED"
                  ? t`Session Expired`
                  : code === "FORBIDDEN"
                    ? t`Access Denied`
                    : code === "NOT_FOUND"
                      ? t`Role Not Found`
                      : t`Failed to Load Role Details`
              }
              errorDescription={
                code === "FORBIDDEN"
                  ? t`You do not have the required permissions to access this resource.`
                  : code === "NOT_FOUND"
                    ? t`The role is missing or is not applicable to this project.`
                    : t`The request could not be completed. Try again.`
              }
              action={<Button label={t`Try Again`} onClick={resetErrorBoundary} />}
            />
          </>
        )
      }}
    >
      <Suspense
        fallback={
          <>
            <ContentHeader title={t`Role Details`} projectId={props.projectId} />
            <Status status="progress" role="status" title={t`Loading Role Details`} />
          </>
        }
      >
        <RoleDetailsContent {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}

function RoleDetailsContent({ projectId, roleId, routeId }: Props) {
  const { t } = useLingui()
  const [role, query] = trpcReact.roleAssignments.getRoleDetails.useSuspenseQuery(
    { project_id: projectId, role_id: roleId },
    { retry: false, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
  )
  useSetBreadcrumb(routeId, role.name || t`Role Details`)
  // Do not present previously loaded definitions after a failed read, including revoked access.
  if (query.isError) throw query.error
  const fields = [
    { label: t`Name`, value: role.name || "- -" },
    { label: t`ID`, value: <ClipboardText text={role.id} className="max-w-full break-all" /> },
    { label: t`Description`, value: role.description || "- -" },
    { label: t`Scope`, value: role.domain_id ? t`Domain` : t`Global` },
    ...(role.domain_id
      ? [{ label: t`Domain ID`, value: <ClipboardText text={role.domain_id} className="max-w-full break-all" /> }]
      : []),
  ]
  return (
    <>
      <ContentHeader title={role.name && role.name !== role.id ? role.name : t`Role Details`} projectId={projectId} />
      <Container px={false}>
        <Stack direction="vertical" gap="2">
          <h2>{t`General Role Data`}</h2>
          <DescriptionList>
            {fields.flatMap(({ label, value }) => [
              <DescriptionTerm key={`${label}-term`}>{label}</DescriptionTerm>,
              <DescriptionDefinition key={`${label}-definition`} className="break-words">
                {value}
              </DescriptionDefinition>,
            ])}
          </DescriptionList>
        </Stack>
      </Container>
    </>
  )
}

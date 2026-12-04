import { Suspense } from "react"
import { Link } from "@tanstack/react-router"
import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { ErrorBoundary } from "react-error-boundary"
import { TRPCClientError } from "@trpc/client"
import { Trans, useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Button,
  Container,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  DescriptionDefinition,
  DescriptionList,
  DescriptionTerm,
  Message,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type {
  AssignmentListIssue,
  AssignmentRole,
  AssignmentSource,
  GroupRoleDetailsResult,
} from "@/server/RoleAssignments/types/roleAssignments"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import ClipboardText from "@/client/components/ClipboardText"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"

type Props = { projectId: string; principalId: string; principalType: "user" | "group"; routeId: string }
type Details = {
  principal: { id: string; name?: string }
  identityState: GroupRoleDetailsResult["identityState"]
  roles: AssignmentRole[]
  complete: boolean
  issues: AssignmentListIssue[]
}

export function IdentityRoleAssignmentDetails(props: Props) {
  const { t } = useLingui()
  const { reset } = useQueryErrorResetBoundary()
  const pageTitle = props.principalType === "group" ? t`Group Details` : t`User Details`
  return (
    <ErrorBoundary
      onReset={reset}
      resetKeys={[props.projectId, props.principalId, props.principalType]}
      fallbackRender={({ error, resetErrorBoundary }) => {
        const code = error instanceof TRPCClientError ? error.data?.code : undefined
        const upstreamStatus =
          error instanceof TRPCClientError
            ? /^Identity read request failed \(HTTP (\d{3})\)\.$/.exec(error.message)?.[1]
            : undefined
        const status = upstreamStatus
          ? Number(upstreamStatus)
          : error instanceof TRPCClientError
            ? (error.data?.httpStatus ??
              (
                { UNAUTHORIZED: 401, FORBIDDEN: 403, NOT_FOUND: 404, PRECONDITION_FAILED: 412 } as Record<
                  string,
                  number
                >
              )[code ?? ""] ??
              500)
            : 500
        const title =
          code === "UNAUTHORIZED"
            ? t`Session Expired`
            : code === "FORBIDDEN"
              ? t`Access Denied`
              : code === "NOT_FOUND"
                ? props.principalType === "group"
                  ? t`Group Not Found`
                  : t`User Not Found`
                : props.principalType === "group"
                  ? t`Failed to Load Group Details`
                  : t`Failed to Load User Details`
        return (
          <>
            <ContentHeader title={pageTitle} projectId={props.projectId} />
            <RouteIdLevelDefaultError
              errorTitle={title}
              errorDescription={
                code === "FORBIDDEN"
                  ? t`You do not have the required permissions to access this resource.`
                  : code === "NOT_FOUND"
                    ? props.principalType === "group"
                      ? t`The group is missing or is not related to this project.`
                      : t`The user is missing or is not related to this project.`
                    : t`The request could not be completed. Try again.`
              }
              code={status}
              action={<Button label={t`Try Again`} onClick={resetErrorBoundary} />}
            />
          </>
        )
      }}
    >
      <Suspense
        fallback={
          <>
            <ContentHeader title={pageTitle} projectId={props.projectId} />
            <Status
              status="progress"
              role="status"
              title={props.principalType === "group" ? t`Loading Group Details` : t`Loading User Details`}
            />
          </>
        }
      >
        {props.principalType === "group" ? <GroupDetailsContent {...props} /> : <UserDetailsContent {...props} />}
      </Suspense>
    </ErrorBoundary>
  )
}

function GroupDetailsContent(props: Props) {
  const [data, query] = trpcReact.roleAssignments.getGroupDetails.useSuspenseQuery(
    { project_id: props.projectId, group_id: props.principalId },
    { retry: false, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
  )
  return (
    <IdentityDetailsContent
      {...props}
      data={{
        principal: data.group,
        identityState: data.identityState,
        roles: data.roles,
        complete: data.complete,
        issues: [],
      }}
      query={query}
    />
  )
}

function UserDetailsContent(props: Props) {
  const [data, query] = trpcReact.roleAssignments.getUserDetails.useSuspenseQuery(
    { project_id: props.projectId, user_id: props.principalId },
    { retry: false, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
  )
  return (
    <IdentityDetailsContent
      {...props}
      data={{
        principal: data.user,
        identityState: data.identityState,
        roles: data.roles,
        complete: data.complete,
        issues: data.issues,
      }}
      query={query}
    />
  )
}

function IdentityDetailsContent({
  projectId,
  principalType,
  routeId,
  data,
  query,
}: Props & { data: Details; query: { isError: boolean; error?: unknown } }) {
  const { t } = useLingui()
  const pageTitle = principalType === "group" ? t`Group Details` : t`User Details`
  useSetBreadcrumb(routeId, data.principal.name || pageTitle)
  const roleCount = data.roles.length
  if (
    query.error instanceof TRPCClientError &&
    ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "PRECONDITION_FAILED"].includes(query.error.data?.code ?? "")
  )
    throw query.error
  return (
    <>
      <ContentHeader
        title={data.principal.name && data.principal.name !== data.principal.id ? data.principal.name : pageTitle}
        projectId={projectId}
      />
      <Stack direction="vertical" gap="8">
        {query.isError && (
          <Message
            variant="error"
            role="alert"
            aria-live="assertive"
          >{t`The request failed. Previously loaded identity data is still displayed.`}</Message>
        )}
        <Container px={false}>
          <Stack direction="vertical" gap="2">
            <h2>{principalType === "group" ? t`General Group Data` : t`General User Data`}</h2>
            {data.identityState !== "available" && (
              <IdentityLookupState principalType={principalType} state={data.identityState} />
            )}
            <DescriptionList>
              <DescriptionTerm>{t`Name`}</DescriptionTerm>
              <DescriptionDefinition className="break-words">
                {data.principal.name && data.principal.name !== data.principal.id ? data.principal.name : "- -"}
              </DescriptionDefinition>
              <DescriptionTerm>{t`ID`}</DescriptionTerm>
              <DescriptionDefinition>
                <ClipboardText text={data.principal.id} className="max-w-full break-all" />
              </DescriptionDefinition>
              <DescriptionTerm>
                {principalType === "group" ? t`Direct Role Count` : t`Project Role Count`}
              </DescriptionTerm>
              <DescriptionDefinition>{data.complete ? roleCount : t`${roleCount} Loaded`}</DescriptionDefinition>
            </DescriptionList>
          </Stack>
        </Container>
        <Container px={false}>
          <Stack direction="vertical" gap="2">
            <h2>{principalType === "group" ? t`Direct Project Roles` : t`Project Roles`}</h2>
            {data.issues.includes("direct-forbidden") && (
              <Message variant="warning">{t`Keystone denied the direct-assignment read. Available effective assignments remain visible.`}</Message>
            )}
            {data.issues.includes("effective-forbidden") && (
              <Message variant="warning">{t`Keystone denied the effective-assignment read. Available direct assignments remain visible.`}</Message>
            )}
            {!data.complete && (
              <Message variant="warning">
                {principalType === "group"
                  ? t`The direct-role collection is incomplete. Only loaded grants are shown.`
                  : t`The project-role collection is incomplete. Only loaded roles are shown.`}
              </Message>
            )}
            <DataGrid columns={3}>
              <DataGridRow>
                <DataGridHeadCell>{t`Role`}</DataGridHeadCell>
                <DataGridHeadCell>{t`ID`}</DataGridHeadCell>
                <DataGridHeadCell>{t`Source`}</DataGridHeadCell>
              </DataGridRow>
              {data.roles.length === 0 && (
                <DataGridRow>
                  <DataGridCell colSpan={3}>
                    <Status
                      status="empty"
                      title={principalType === "group" ? t`No Direct Project Roles` : t`No Project Roles`}
                    />
                  </DataGridCell>
                </DataGridRow>
              )}
              {data.roles.map((role) => (
                <DataGridRow key={role.id}>
                  <DataGridCell textContain="break-word">
                    <Link
                      to="/projects/$projectId/authorization/role-assignments/roles/$roleId"
                      params={{ projectId, roleId: role.id }}
                      search={{ tab: "roles", search: "", roleIds: [], page: 1 }}
                      className="text-inherit no-underline hover:underline"
                    >
                      {role.name && role.name !== role.id ? role.name : role.id}
                    </Link>
                  </DataGridCell>
                  <DataGridCell textContain="break-word">
                    <ClipboardText text={role.id} className="max-w-full break-all" />
                  </DataGridCell>
                  <DataGridCell textContain="break-word">
                    <Stack direction="vertical" gap="2">
                      {role.sources.map((source, index) => (
                        <RoleSource key={index} source={source} projectId={projectId} />
                      ))}
                    </Stack>
                  </DataGridCell>
                </DataGridRow>
              ))}
            </DataGrid>
          </Stack>
        </Container>
      </Stack>
    </>
  )
}

function IdentityLookupState({
  state,
  principalType,
}: {
  state: Exclude<GroupRoleDetailsResult["identityState"], "available">
  principalType: "user" | "group"
}) {
  const { t } = useLingui()
  return (
    <Status
      status="error"
      role="alert"
      aria-live="assertive"
      title={
        state === "forbidden"
          ? principalType === "group"
            ? t`Group Details Access Denied`
            : t`User Details Access Denied`
          : state === "missing"
            ? principalType === "group"
              ? t`Group Not Found`
              : t`User Not Found`
            : principalType === "group"
              ? t`Group Details Unavailable`
              : t`User Details Unavailable`
      }
      body={
        principalType === "group"
          ? t`The group detail lookup failed. Available project-assignment information remains visible.`
          : t`The user detail lookup failed. Available project-assignment information remains visible.`
      }
    />
  )
}

function RoleSource({ source, projectId }: { source: AssignmentSource; projectId: string }) {
  const { t } = useLingui()
  const { originProjectId, originDomainId, priorRoleId } = source
  const priorRoleLabel = source.priorRoleName || priorRoleId
  const group = source.groupName || source.groupId
  const labels: Record<AssignmentSource["kind"], string> = {
    direct: t`Direct Project Grant`,
    group: t`Group-Based`,
    inherited: t`Inherited`,
    implied: t`Implied`,
    unknown: t`Unknown Source`,
  }
  return (
    <Stack direction="vertical" gap="1">
      {!(source.kind === "implied" && priorRoleId) && <span>{labels[source.kind]}</span>}
      {source.groupId && <span>{t`Via Group ${group}`}</span>}
      {originProjectId && <span>{t`From Project ${originProjectId}`}</span>}
      {originDomainId && <span>{t`From Domain ${originDomainId}`}</span>}
      {priorRoleId &&
        (source.canLinkPriorRole ? (
          <span>
            <Trans>
              Implied by Role{" "}
              <Link
                to="/projects/$projectId/authorization/role-assignments/roles/$roleId"
                params={{ projectId, roleId: priorRoleId }}
                search={{ tab: "roles", search: "", roleIds: [], page: 1 }}
                className="text-inherit no-underline hover:underline"
              >
                {priorRoleLabel}
              </Link>
            </Trans>
          </span>
        ) : (
          <span>{t`Implied by Role ${priorRoleLabel}`}</span>
        ))}
      {source.incomplete && !(source.kind === "implied" && priorRoleId) && (
        <span className="text-theme-light text-sm">{t`Source Information Incomplete`}</span>
      )}
    </Stack>
  )
}

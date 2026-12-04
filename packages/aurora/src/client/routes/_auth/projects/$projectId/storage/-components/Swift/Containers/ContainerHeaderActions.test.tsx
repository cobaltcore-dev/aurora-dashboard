import { describe, test, expect, vi, beforeAll } from "vitest"
import { render, screen, act } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { ContainerHeaderActions, type ContainerModalType } from "./ContainerHeaderActions"
import type { SwiftPermissions } from "../hooks/useSwiftPermissions"

const ALL_PERMISSIONS: SwiftPermissions = {
  canCreateContainer: true,
  canDeleteContainer: true,
  canEmptyContainer: true,
  canUpdateContainer: true,
  canUpdateAcls: true,
  canCreateObject: true,
  canDeleteObject: true,
  canCopyObject: true,
  canMoveObject: true,
  canShareObject: true,
  canUpdateObjectMetadata: true,
  canCreateFolder: true,
  canDeleteFolder: true,
}

const renderActions = (onOpenModal = vi.fn(), permissions = ALL_PERMISSIONS) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ContainerHeaderActions onOpenModal={onOpenModal} permissions={permissions} />
      </PortalProvider>
    </I18nProvider>
  )

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Container actions" }))
}

describe("ContainerHeaderActions", () => {
  beforeAll(async () => {
    await act(async () => {
      i18n.activate("en")
    })
  })

  test("toggle button renders with the accessible name 'Container actions'", () => {
    renderActions()
    expect(screen.getByRole("button", { name: "Container actions" })).toBeInTheDocument()
  })

  test("all six items are present after opening the menu", async () => {
    const user = userEvent.setup()
    renderActions()
    await openMenu(user)

    expect(screen.getByTestId("container-actions-manage-access")).toBeInTheDocument()
    expect(screen.getByTestId("container-actions-edit-metadata")).toBeInTheDocument()
    expect(screen.getByTestId("container-actions-configure-versioning")).toBeInTheDocument()
    expect(screen.getByTestId("container-actions-configure-static-website")).toBeInTheDocument()
    expect(screen.getByTestId("container-actions-empty")).toBeInTheDocument()
    expect(screen.getByTestId("container-actions-delete")).toBeInTheDocument()
  })

  test("items appear in the agreed order", async () => {
    const user = userEvent.setup()
    renderActions()
    await openMenu(user)

    const items = screen.getAllByRole("menuitem")
    expect(items.map((item) => item.textContent)).toEqual([
      "Manage Access",
      "Edit/Preview Metadata",
      "Configure Versioning",
      "Configure Static Website",
      "Empty Container",
      "Delete Container",
    ])
  })

  test.each<[string, ContainerModalType]>([
    ["container-actions-manage-access", "manageAccess"],
    ["container-actions-edit-metadata", "editMetadata"],
    ["container-actions-configure-versioning", "configureVersioning"],
    ["container-actions-configure-static-website", "configureStaticWebsite"],
    ["container-actions-empty", "emptyContainer"],
    ["container-actions-delete", "deleteContainer"],
  ])("clicking %s invokes onOpenModal with '%s'", async (testId, expectedModal) => {
    const onOpenModal = vi.fn()
    const user = userEvent.setup()
    renderActions(onOpenModal)
    await openMenu(user)

    await user.click(screen.getByTestId(testId))

    expect(onOpenModal).toHaveBeenCalledTimes(1)
    expect(onOpenModal).toHaveBeenCalledWith(expectedModal)
  })

  describe("Permission gating", () => {
    const noPerms = (overrides: Partial<SwiftPermissions>): SwiftPermissions => ({
      ...ALL_PERMISSIONS,
      ...overrides,
    })

    const openMenuWith = async (user: ReturnType<typeof userEvent.setup>, permissions: SwiftPermissions) => {
      renderActions(vi.fn(), permissions)
      await openMenu(user)
    }

    test("hides Manage Access when canUpdateAcls is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canUpdateAcls: false }))
      expect(screen.queryByTestId("container-actions-manage-access")).not.toBeInTheDocument()
    })

    test("shows 'Preview Metadata' label when canUpdateContainer is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canUpdateContainer: false }))
      const item = screen.getByTestId("container-actions-edit-metadata")
      expect(item).toBeInTheDocument()
      expect(item).toHaveTextContent("Preview Metadata")
    })

    test("shows 'Edit/Preview Metadata' label when canUpdateContainer is true", async () => {
      const user = userEvent.setup()
      renderActions()
      await openMenu(user)
      const item = screen.getByTestId("container-actions-edit-metadata")
      expect(item).toHaveTextContent("Edit/Preview Metadata")
    })

    test("hides Configure Versioning when canUpdateContainer is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canUpdateContainer: false }))
      expect(screen.queryByTestId("container-actions-configure-versioning")).not.toBeInTheDocument()
    })

    test("hides Configure Static Website when canUpdateContainer is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canUpdateContainer: false }))
      expect(screen.queryByTestId("container-actions-configure-static-website")).not.toBeInTheDocument()
    })

    test("hides Empty Container when canEmptyContainer is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canEmptyContainer: false }))
      expect(screen.queryByTestId("container-actions-empty")).not.toBeInTheDocument()
    })

    test("hides Delete Container when canDeleteContainer is false", async () => {
      const user = userEvent.setup()
      await openMenuWith(user, noPerms({ canDeleteContainer: false }))
      expect(screen.queryByTestId("container-actions-delete")).not.toBeInTheDocument()
    })

    test("shows all items when all permissions are true", async () => {
      const user = userEvent.setup()
      renderActions()
      await openMenu(user)
      expect(screen.getByTestId("container-actions-manage-access")).toBeInTheDocument()
      expect(screen.getByTestId("container-actions-edit-metadata")).toBeInTheDocument()
      expect(screen.getByTestId("container-actions-configure-versioning")).toBeInTheDocument()
      expect(screen.getByTestId("container-actions-configure-static-website")).toBeInTheDocument()
      expect(screen.getByTestId("container-actions-empty")).toBeInTheDocument()
      expect(screen.getByTestId("container-actions-delete")).toBeInTheDocument()
    })
  })
})

import React from "react"
import { describe, test, expect, vi, beforeEach } from "vitest"
import { render, screen, act, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PortalProvider, toast } from "@cloudoperators/juno-ui-components"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { SwiftObjects } from "./"
import type { ObjectSummary } from "@/server/Storage/types/swift"

// ─── Mock the Juno toast API ──────────────────────────────────────────────────
// The component now fires notifications through the NotificationManager (Sonner)
// instead of rendering a local <Toast>. Tests assert the right builder function
// and toast method were called; rendering/auto-dismiss is the library's job.

vi.mock("@cloudoperators/juno-ui-components", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@cloudoperators/juno-ui-components")>()
  return {
    ...actual,
    toast: Object.assign(actual.toast, { success: vi.fn(), error: vi.fn(), warning: vi.fn() }),
  }
})

// ─── Hoisted mocks ───────────────────────────────────────────────────────────
// vi.mock factories are hoisted to the top of the file by Vitest, so any
// variables they reference must also be hoisted via vi.hoisted().

const { mockNavigate, mockUseSearch, resetSearch } = vi.hoisted(() => {
  let currentSearch: Record<string, string | undefined> = {
    prefix: undefined,
    sortBy: undefined,
    sortDirection: undefined,
    search: undefined,
  }

  const mockUseSearch = vi.fn(() => currentSearch)

  const mockNavigate = vi.fn(({ search }: { search?: (prev: typeof currentSearch) => typeof currentSearch }) => {
    if (typeof search === "function") {
      currentSearch = search(currentSearch)
      mockUseSearch.mockReturnValue(currentSearch)
    }
  })

  return {
    mockNavigate,
    mockUseSearch,
    getSearch: () => currentSearch,
    resetSearch: () => {
      currentSearch = { prefix: undefined, sortBy: undefined, sortDirection: undefined, search: undefined }
      mockUseSearch.mockReturnValue(currentSearch)
    },
  }
})

// ─── Mock TanStack Router ─────────────────────────────────────────────────────

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual("@tanstack/react-router")
  return {
    ...actual,
    useParams: vi.fn(() => ({
      accountId: "test-account",
      projectId: "test-project",
      storageType: "containers",
    })),
    useNavigate: vi.fn(() => mockNavigate),
  }
})

// ─── Mock Route (search params + fullPath) ────────────────────────────────────

vi.mock("../../../$provider/$storageType/$containerName/objects", () => ({
  Route: {
    fullPath: "/_auth/projects/$projectId/storage/$provider/$storageType/$containerName/objects/",
    useSearch: mockUseSearch,
    useParams: vi.fn(() => ({
      accountId: "test-account",
      projectId: "test-project",
      storageType: "containers",
    })),
  },
}))

// ─── Mock child components ────────────────────────────────────────────────────
// We test index.tsx in isolation — child components are tested separately.

// Capture the latest callbacks so tests can invoke them directly
let capturedOnDeleteFolderSuccess: ((folderName: string, deletedCount: number) => void) | undefined
let capturedOnDownloadError: ((objectName: string, errorMessage: string) => void) | undefined
let capturedOnCopyObjectSuccess: ((objectName: string, targetContainer: string, targetPath: string) => void) | undefined
let capturedOnCopyObjectError: ((objectName: string, errorMessage: string) => void) | undefined
let capturedOnMoveObjectSuccess: ((objectName: string, targetContainer: string, targetPath: string) => void) | undefined
let capturedOnMoveObjectError: ((objectName: string, errorMessage: string) => void) | undefined
let capturedOnTempUrlCopySuccess: ((objectName: string) => void) | undefined
let capturedOnEditMetadataSuccess: ((objectName: string) => void) | undefined
let capturedOnUploadSuccess: ((objectName: string) => void) | undefined
let capturedOnUploadError: ((objectName: string, errorMessage: string) => void) | undefined
let capturedOnUploadCancelled: ((objectName: string) => void) | undefined

vi.mock("./ObjectsTableView", () => ({
  ObjectsTableView: vi.fn(
    ({
      container,
      rows,
      searchTerm,
      onDeleteFolderSuccess,
      onDeleteFolderError,
      onDownloadError,
      onDeleteObjectSuccess,
      onDeleteObjectError,
      onCopyObjectSuccess,
      onCopyObjectError,
      onMoveObjectSuccess,
      onMoveObjectError,
      onTempUrlCopySuccess,
      onEditMetadataSuccess,
      selectedObjects,
      setSelectedObjects,
    }) => {
      capturedOnDeleteFolderSuccess = onDeleteFolderSuccess
      capturedOnDownloadError = onDownloadError
      capturedOnCopyObjectSuccess = onCopyObjectSuccess
      capturedOnCopyObjectError = onCopyObjectError
      capturedOnMoveObjectSuccess = onMoveObjectSuccess
      capturedOnMoveObjectError = onMoveObjectError
      capturedOnTempUrlCopySuccess = onTempUrlCopySuccess
      capturedOnEditMetadataSuccess = onEditMetadataSuccess
      return (
        <div
          data-testid="objects-table-view"
          data-container={container}
          data-row-count={rows.length}
          data-search={searchTerm}
          data-has-delete-success={typeof onDeleteFolderSuccess === "function" ? "true" : "false"}
          data-has-delete-error={typeof onDeleteFolderError === "function" ? "true" : "false"}
          data-has-download-error={typeof onDownloadError === "function" ? "true" : "false"}
          data-has-delete-object-success={typeof onDeleteObjectSuccess === "function" ? "true" : "false"}
          data-has-delete-object-error={typeof onDeleteObjectError === "function" ? "true" : "false"}
          data-has-copy-object-success={typeof onCopyObjectSuccess === "function" ? "true" : "false"}
          data-has-copy-object-error={typeof onCopyObjectError === "function" ? "true" : "false"}
          data-has-move-object-success={typeof onMoveObjectSuccess === "function" ? "true" : "false"}
          data-has-move-object-error={typeof onMoveObjectError === "function" ? "true" : "false"}
          data-has-temp-url-copy-success={typeof onTempUrlCopySuccess === "function" ? "true" : "false"}
          data-has-edit-metadata-success={typeof onEditMetadataSuccess === "function" ? "true" : "false"}
          data-selected-count={selectedObjects?.length ?? 0}
          data-has-set-selected={typeof setSelectedObjects === "function" ? "true" : "false"}
        >
          {/* Expose checkboxes so Delete All button tests can drive selection */}
          <button data-testid="simulate-select-object" onClick={() => setSelectedObjects?.(["file-a.txt"])}>
            SimulateSelectOne
          </button>
          <button data-testid="simulate-select-two" onClick={() => setSelectedObjects?.(["file-a.txt", "file-b.png"])}>
            SimulateSelectTwo
          </button>
          <button data-testid="simulate-deselect-all" onClick={() => setSelectedObjects?.([])}>
            SimulateDeselectAll
          </button>
        </div>
      )
    }
  ),
}))

vi.mock("./ObjectsFileNavigation", () => ({
  ObjectsFileNavigation: vi.fn(({ containerName, currentPrefix }) => (
    <div data-testid="objects-file-navigation" data-container={containerName} data-prefix={currentPrefix} />
  )),
}))

// CreateFolderModal uses tRPC hooks internally — mock it to keep index tests isolated.
vi.mock("./CreateFolderModal", () => ({
  CreateFolderModal: vi.fn(({ isOpen, onClose }) =>
    isOpen ? (
      <div data-testid="create-folder-modal">
        <button onClick={onClose}>Cancel</button>
      </div>
    ) : null
  ),
}))

// UploadObjectModal uses tRPC hooks internally — mock it to keep index tests isolated.
vi.mock("./UploadObjectModal", () => ({
  UploadObjectModal: vi.fn(({ isOpen, onClose, onSuccess, onError, onCancelled }) => {
    capturedOnUploadSuccess = onSuccess
    capturedOnUploadError = onError
    capturedOnUploadCancelled = onCancelled
    return isOpen ? (
      <div data-testid="upload-object-modal">
        <button onClick={onClose}>Cancel</button>
      </div>
    ) : null
  }),
}))

vi.mock("./DeleteObjectsModal", () => ({
  DeleteObjectsModal: vi.fn(({ isOpen, objectNames, objectKeys, onClose, onSuccess, onError }) =>
    isOpen ? (
      <div
        data-testid="delete-objects-modal"
        data-object-count={objectKeys.length}
        data-object-names-count={objectNames?.length ?? 0}
      >
        <button onClick={onClose}>CloseDeleteAll</button>
        <button onClick={() => onSuccess?.(objectKeys.length)}>SimulateBulkDeleteSuccess</button>
        <button onClick={() => onError?.("bulk delete failed", [])}>SimulateBulkDeleteError</button>
      </div>
    ) : null
  ),
}))

// ─── Mock tRPC ────────────────────────────────────────────────────────────────

const mockObjects: ObjectSummary[] = [
  { name: "file-a.txt", hash: "abc", bytes: 100, content_type: "text/plain", last_modified: "2024-03-01T08:00:00" },
  { name: "file-b.png", hash: "def", bytes: 2048, content_type: "image/png", last_modified: "2024-02-01T08:00:00" },
  {
    name: "folder/",
    hash: "000",
    bytes: 0,
    content_type: "application/directory",
    last_modified: "2024-01-01T08:00:00",
  },
]

let trpcState = {
  objects: mockObjects as ObjectSummary[] | undefined,
  isLoading: false,
  error: null as { message: string } | null,
}

let permissionsState: { results: boolean[] | null; isLoading: boolean; isError: boolean } = {
  results: Array(13).fill(true),
  isLoading: false,
  isError: false,
}

vi.mock("./ObjectToastNotifications", () => ({
  getContainerAccessErrorToast: vi.fn(() => ({ message: null, description: null })),
  getFolderCreatedToast: vi.fn(() => ({ message: null, description: null })),
  getFolderCreateErrorToast: vi.fn(() => ({ message: null, description: null })),
  getFolderDeletedToast: vi.fn(() => ({ message: null, description: null })),
  getFolderDeleteErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectDownloadErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectDeletedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectDeleteErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectCopiedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectCopyErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectMovedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectMoveErrorToast: vi.fn(() => ({ message: null, description: null })),
  getTempUrlCopiedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectMetadataUpdatedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectMetadataUpdateErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectUploadedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectUploadCancelledToast: vi.fn(() => ({ message: null, description: null })),
  getObjectUploadErrorToast: vi.fn(() => ({ message: null, description: null })),
  getObjectsBulkDeletedToast: vi.fn(() => ({ message: null, description: null })),
  getObjectsBulkDeleteErrorToast: vi.fn(() => ({ message: null, description: null })),
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    storage: {
      canUser: {
        useQuery: (_args: unknown, opts: { select?: (data: boolean[]) => unknown } | undefined) => {
          const raw = permissionsState.results
          const data =
            permissionsState.isLoading || permissionsState.isError
              ? undefined
              : raw != null && opts?.select
                ? opts.select(raw)
                : (raw ?? undefined)
          return { data, isLoading: permissionsState.isLoading, isError: permissionsState.isError }
        },
      },
      swift: {
        listObjects: {
          useQuery: () => ({
            data: trpcState.objects,
            isLoading: trpcState.isLoading,
            error: trpcState.error,
          }),
        },
        downloadObject: {
          useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
        },
        bulkDelete: {
          useMutation: vi.fn(
            (options: {
              onSuccess?: (r: unknown) => void
              onError?: (e: { message: string }) => void
              onSettled?: () => void
            }) => ({
              mutate: vi.fn().mockImplementation(() => {
                options.onSuccess?.({ numberDeleted: 2, numberNotFound: 0, errors: [] })
                options.onSettled?.()
              }),
              reset: vi.fn(),
              isPending: false,
            })
          ),
        },
      },
    },
  },
}))

// ─── Render helper ────────────────────────────────────────────────────────────

const renderObjects = () =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <SwiftObjects provider="swift" containerName="test-container" />
      </PortalProvider>
    </I18nProvider>
  )

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SwiftObjects (index)", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    resetSearch()
    trpcState = { objects: mockObjects, isLoading: false, error: null }
    permissionsState = { results: Array(13).fill(true), isLoading: false, isError: false }
    await act(async () => {
      i18n.activate("en")
    })
  })

  describe("Loading state", () => {
    test("shows loading spinner while fetching", () => {
      trpcState.isLoading = true
      trpcState.objects = undefined
      renderObjects()
      expect(screen.getByText(/Loading Objects/i)).toBeInTheDocument()
    })

    test("does not render table view while loading", () => {
      trpcState.isLoading = true
      trpcState.objects = undefined
      renderObjects()
      expect(screen.queryByTestId("objects-table-view")).not.toBeInTheDocument()
    })
  })

  describe("Error state", () => {
    test("redirects to the container list and shows a toast when the query fails", async () => {
      trpcState.error = { message: "Resource not found container: missing" }
      trpcState.objects = undefined
      const { getContainerAccessErrorToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await waitFor(() => {
        expect(getContainerAccessErrorToast).toHaveBeenCalledWith("test-container")
        expect(toast.error).toHaveBeenCalled()
        expect(mockNavigate).toHaveBeenCalled()
      })
    })

    test("does not render the object browser on error", () => {
      trpcState.error = { message: "Network error" }
      trpcState.objects = undefined
      renderObjects()
      expect(screen.queryByTestId("objects-table-view")).not.toBeInTheDocument()
      // The technical error text is no longer rendered (#1142) — we redirect instead.
      expect(screen.queryByText(/Error Loading Objects/i)).not.toBeInTheDocument()
    })
  })

  describe("Rendering", () => {
    test("renders ObjectsFileNavigation with correct container name", () => {
      renderObjects()
      const nav = screen.getByTestId("objects-file-navigation")
      expect(nav).toBeInTheDocument()
      expect(nav).toHaveAttribute("data-container", "test-container")
    })

    test("renders ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toBeInTheDocument()
    })

    test("passes correct row count to ObjectsTableView", () => {
      renderObjects()
      // 2 files + 1 folder from mockObjects
      const view = screen.getByTestId("objects-table-view")
      expect(view).toHaveAttribute("data-row-count", "3")
    })

    test("shows Create Folder action in the overflow menu", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /More Actions/i }))
      expect(screen.getByRole("menuitem", { name: /Create Folder/i })).toBeInTheDocument()
    })

    test("renders Upload Object button as the primary action", () => {
      renderObjects()
      expect(screen.getByRole("button", { name: /Upload Object/i })).toBeInTheDocument()
    })

    test("Actions button returns to disabled after selection is cleared externally", async () => {
      const user = userEvent.setup()
      renderObjects()
      // Select some objects first
      await user.click(screen.getByTestId("simulate-select-object"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeEnabled())
      // Simulate selection being cleared (e.g. via navigateToPrefix calling setSelectedObjects([]))
      await user.click(screen.getByTestId("simulate-deselect-all"))
      await waitFor(() => {
        expect(screen.getByRole("button", { name: /^Actions/i })).toBeDisabled()
      })
    })

    test("Create folder modal is closed by default", () => {
      renderObjects()
      expect(screen.queryByTestId("create-folder-modal")).not.toBeInTheDocument()
    })

    test("passes onDeleteFolderSuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-delete-success", "true")
    })

    test("passes onDeleteFolderError callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-delete-error", "true")
    })

    test("passes container name to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-container", "test-container")
    })

    test("passes onDownloadError callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-download-error", "true")
    })

    test("onDownloadError shows error toast via getObjectDownloadErrorToast", async () => {
      const { getObjectDownloadErrorToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnDownloadError?.("report.pdf", "403 Forbidden")
      })
      expect(getObjectDownloadErrorToast).toHaveBeenCalledWith("report.pdf", "403 Forbidden")
    })

    test("passes onDeleteObjectSuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-delete-object-success", "true")
    })

    test("passes onDeleteObjectError callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-delete-object-error", "true")
    })

    test("passes onCopyObjectSuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-copy-object-success", "true")
    })

    test("passes onCopyObjectError callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-copy-object-error", "true")
    })

    test("onCopyObjectSuccess shows success toast via getObjectCopiedToast", async () => {
      const { getObjectCopiedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnCopyObjectSuccess?.("report.pdf", "dest-container", "archive/")
      })
      expect(getObjectCopiedToast).toHaveBeenCalledWith("report.pdf", "dest-container", "archive/")
    })

    test("onCopyObjectError shows error toast via getObjectCopyErrorToast", async () => {
      const { getObjectCopyErrorToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnCopyObjectError?.("report.pdf", "403 Forbidden")
      })
      expect(getObjectCopyErrorToast).toHaveBeenCalledWith("report.pdf", "403 Forbidden")
    })

    test("passes onMoveObjectSuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-move-object-success", "true")
    })

    test("passes onMoveObjectError callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-move-object-error", "true")
    })

    test("onMoveObjectSuccess shows success toast via getObjectMovedToast", async () => {
      const { getObjectMovedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnMoveObjectSuccess?.("report.pdf", "dest-container", "archive/")
      })
      expect(getObjectMovedToast).toHaveBeenCalledWith("report.pdf", "dest-container", "archive/")
    })

    test("onMoveObjectError shows error toast via getObjectMoveErrorToast", async () => {
      const { getObjectMoveErrorToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnMoveObjectError?.("report.pdf", "403 Forbidden")
      })
      expect(getObjectMoveErrorToast).toHaveBeenCalledWith("report.pdf", "403 Forbidden")
    })

    test("passes onTempUrlCopySuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-temp-url-copy-success", "true")
    })

    test("onTempUrlCopySuccess shows success toast via getTempUrlCopiedToast", async () => {
      const { getTempUrlCopiedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnTempUrlCopySuccess?.("report.pdf")
      })
      expect(getTempUrlCopiedToast).toHaveBeenCalledWith("report.pdf")
    })

    test("passes onEditMetadataSuccess callback to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-edit-metadata-success", "true")
    })

    test("onEditMetadataSuccess shows success toast via getObjectMetadataUpdatedToast", async () => {
      const { getObjectMetadataUpdatedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      await act(async () => {
        capturedOnEditMetadataSuccess?.("sample.txt")
      })
      expect(getObjectMetadataUpdatedToast).toHaveBeenCalledWith("sample.txt")
    })

    test("subtracts 1 from deletedCount before passing to getFolderDeletedToast", async () => {
      const { getFolderDeletedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      // Simulate ObjectsTableView calling onDeleteFolderSuccess with Swift's raw count (includes placeholder)
      await act(async () => {
        capturedOnDeleteFolderSuccess?.("my-folder", 4)
      })
      // nestedCount = 4 - 1 = 3 should be passed to the toast factory
      expect(getFolderDeletedToast).toHaveBeenCalledWith("my-folder", 3)
    })
  })

  describe("Info block", () => {
    test("renders objects-info-block", () => {
      renderObjects()
      expect(screen.getByTestId("objects-info-block")).toBeInTheDocument()
    })

    test("shows total item count when no search is active", () => {
      renderObjects()
      // mockObjects builds 3 rows: 2 files + 1 folder
      expect(screen.getByText(/3 items/i)).toBeInTheDocument()
    })

    test("shows filtered count when search is active", () => {
      mockUseSearch.mockReturnValue({
        prefix: undefined,
        sortBy: undefined,
        sortDirection: undefined,
        search: "file-a",
      })
      renderObjects()
      expect(screen.getByText(/1 of 3 item/i)).toBeInTheDocument()
    })

    test("shows total count when search is cleared", () => {
      mockUseSearch.mockReturnValue({
        prefix: undefined,
        sortBy: undefined,
        sortDirection: undefined,
        search: "",
      })
      renderObjects()
      expect(screen.getByText(/3 items/i)).toBeInTheDocument()
    })
  })

  describe("Create folder modal", () => {
    test("opens modal when Create Folder is clicked from the overflow menu", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /More Actions/i }))
      await user.click(screen.getByRole("menuitem", { name: /Create Folder/i }))
      expect(screen.getByTestId("create-folder-modal")).toBeInTheDocument()
    })

    test("closes modal when onClose is called", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /More Actions/i }))
      await user.click(screen.getByRole("menuitem", { name: /Create Folder/i }))
      expect(screen.getByTestId("create-folder-modal")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: /Cancel/i }))
      expect(screen.queryByTestId("create-folder-modal")).not.toBeInTheDocument()
    })
  })

  describe("Upload object modal", () => {
    test("Upload object modal is closed by default", () => {
      renderObjects()
      expect(screen.queryByTestId("upload-object-modal")).not.toBeInTheDocument()
    })

    test("opens modal when Upload Object button is clicked", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /Upload Object/i }))
      expect(screen.getByTestId("upload-object-modal")).toBeInTheDocument()
    })

    test("closes modal when onClose is called", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /Upload Object/i }))
      expect(screen.getByTestId("upload-object-modal")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: /Cancel/i }))
      expect(screen.queryByTestId("upload-object-modal")).not.toBeInTheDocument()
    })
  })

  describe("Upload object toast notifications", () => {
    test("shows success toast when upload succeeds", async () => {
      const { getObjectUploadedToast } = await import("./ObjectToastNotifications")
      renderObjects()
      act(() => {
        capturedOnUploadSuccess?.("report.pdf")
      })
      expect(getObjectUploadedToast).toHaveBeenCalledWith("report.pdf")
    })

    test("shows error toast when upload fails", async () => {
      const { getObjectUploadErrorToast } = await import("./ObjectToastNotifications")
      renderObjects()
      act(() => {
        capturedOnUploadError?.("report.pdf", "Quota exceeded")
      })
      expect(getObjectUploadErrorToast).toHaveBeenCalledWith("report.pdf", "Quota exceeded")
    })

    test("shows warning toast when upload is cancelled", async () => {
      const { getObjectUploadCancelledToast } = await import("./ObjectToastNotifications")
      renderObjects()
      act(() => {
        capturedOnUploadCancelled?.("report.pdf")
      })
      expect(getObjectUploadCancelledToast).toHaveBeenCalledWith("report.pdf")
      // Cancellation dispatches via toast.warning, not toast.success/error.
      expect(toast.warning).toHaveBeenCalled()
    })
  })

  describe("Bulk actions menu", () => {
    // The bulk Delete control lives inside the Zone 3 "Actions" popup menu,
    // labelled with the live selection count: "Delete 1 Object" / "Delete N Objects".
    const openActionsMenu = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(screen.getByRole("button", { name: /^Actions/i }))
    }

    test("renders the Actions button", () => {
      renderObjects()
      expect(screen.getByRole("button", { name: /^Actions/i })).toBeInTheDocument()
    })

    test("Actions button is disabled when no objects are selected", () => {
      renderObjects()
      expect(screen.getByRole("button", { name: /^Actions/i })).toBeDisabled()
    })

    test("no Delete item is reachable when no objects are selected", () => {
      renderObjects()
      expect(screen.getByRole("button", { name: /^Actions/i })).toBeDisabled()
      expect(screen.queryByText(/^Delete \d+ Object/)).not.toBeInTheDocument()
    })

    test("passes selectedObjects and setSelectedObjects to ObjectsTableView", () => {
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-has-set-selected", "true")
    })

    test("Actions button is enabled and exposes the Delete item after selecting an object", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByTestId("simulate-select-object"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeEnabled())
      await openActionsMenu(user)
      expect(await screen.findByText("Delete 1 Object")).toBeInTheDocument()
    })

    test("Delete item label becomes plural as more objects are selected", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByTestId("simulate-select-two"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeEnabled())
      await openActionsMenu(user)
      expect(await screen.findByText("Delete 2 Objects")).toBeInTheDocument()
    })

    test("Actions button returns to disabled after deselecting all", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByTestId("simulate-select-object"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeEnabled())
      await user.click(screen.getByTestId("simulate-deselect-all"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeDisabled())
    })
  })

  describe("Bulk delete modal", () => {
    // Select an object, open the Zone 3 Actions menu, then click the Delete item
    // to open the bulk-delete modal.
    const selectOneAndOpenModal = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(screen.getByTestId("simulate-select-object"))
      await waitFor(() => expect(screen.getByRole("button", { name: /^Actions/i })).toBeEnabled())
      await user.click(screen.getByRole("button", { name: /^Actions/i }))
      await user.click(await screen.findByText("Delete 1 Object"))
    }

    test("modal is not visible by default", () => {
      renderObjects()
      expect(screen.queryByTestId("delete-objects-modal")).not.toBeInTheDocument()
    })

    test("clicking the Delete item opens the modal", async () => {
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => {
        expect(screen.getByTestId("delete-objects-modal")).toBeInTheDocument()
      })
    })

    test("modal receives the selected object count", async () => {
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => {
        expect(screen.getByTestId("delete-objects-modal")).toHaveAttribute("data-object-count", "1")
      })
    })

    test("modal receives objectNames matching the selected objects", async () => {
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => {
        expect(screen.getByTestId("delete-objects-modal")).toHaveAttribute("data-object-names-count", "1")
      })
    })

    test("closing the modal hides it", async () => {
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => expect(screen.getByTestId("delete-objects-modal")).toBeInTheDocument())
      await user.click(screen.getByRole("button", { name: "CloseDeleteAll" }))
      await waitFor(() => {
        expect(screen.queryByTestId("delete-objects-modal")).not.toBeInTheDocument()
      })
    })

    test("shows success toast and clears selection after successful bulk delete", async () => {
      const { getObjectsBulkDeletedToast } = await import("./ObjectToastNotifications")
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => expect(screen.getByTestId("delete-objects-modal")).toBeInTheDocument())
      await user.click(screen.getByRole("button", { name: "SimulateBulkDeleteSuccess" }))
      await waitFor(() => {
        expect(getObjectsBulkDeletedToast).toHaveBeenCalledWith(1)
        // Selection cleared → the Actions toggle is disabled again.
        expect(screen.getByRole("button", { name: /^Actions/i })).toBeDisabled()
      })
    })

    test("shows error toast when bulk delete fails", async () => {
      const { getObjectsBulkDeleteErrorToast } = await import("./ObjectToastNotifications")
      const user = userEvent.setup()
      renderObjects()
      await selectOneAndOpenModal(user)
      await waitFor(() => expect(screen.getByTestId("delete-objects-modal")).toBeInTheDocument())
      await user.click(screen.getByRole("button", { name: "SimulateBulkDeleteError" }))
      await waitFor(() => {
        expect(getObjectsBulkDeleteErrorToast).toHaveBeenCalledWith("bulk delete failed")
      })
    })
  })

  describe("Search filtering", () => {
    test("calls navigate with search term when input changes", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.type(screen.getByPlaceholderText(/Search/i), "file-a")
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalled()
      })
    })

    test("filters rows by search term from URL param", () => {
      // Simulate URL already containing a search param — component reads it from
      // Route.useSearch() on mount and passes filtered rows to ObjectsTableView.
      mockUseSearch.mockReturnValue({
        prefix: undefined,
        sortBy: undefined,
        sortDirection: undefined,
        search: "file-a",
      })
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-row-count", "1")
    })

    test("search filtering is case-insensitive", () => {
      mockUseSearch.mockReturnValue({
        prefix: undefined,
        sortBy: undefined,
        sortDirection: undefined,
        search: "FILE-A",
      })
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-row-count", "1")
    })

    test("shows all rows when search param is empty", () => {
      mockUseSearch.mockReturnValue({ prefix: undefined, sortBy: undefined, sortDirection: undefined, search: "" })
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-row-count", "3")
    })

    test("shows all rows when search param is undefined", () => {
      mockUseSearch.mockReturnValue({
        prefix: undefined,
        sortBy: undefined,
        sortDirection: undefined,
        search: undefined,
      })
      renderObjects()
      expect(screen.getByTestId("objects-table-view")).toHaveAttribute("data-row-count", "3")
    })
  })

  describe("Permission gating", () => {
    // permissions array index map (from PERMISSION_MAP in useSwiftPermissions.ts):
    // 0=canCreateContainer, 1=canDeleteContainer, 2=canEmptyContainer, 3=canUpdateContainer,
    // 4=canUpdateAcls, 5=canCreateObject, 6=canDeleteObject, 7=canCopyObject, 8=canMoveObject,
    // 9=canShareObject, 10=canUpdateObjectMetadata, 11=canCreateFolder, 12=canDeleteFolder

    test("hides Upload Object button when canCreateObject (index 5) is false", () => {
      const results = Array(13).fill(true)
      results[5] = false
      permissionsState = { results, isLoading: false, isError: false }
      renderObjects()
      expect(screen.queryByRole("button", { name: /Upload Object/i })).not.toBeInTheDocument()
    })

    test("shows Upload Object button when canCreateObject is true", () => {
      renderObjects()
      expect(screen.getByRole("button", { name: /Upload Object/i })).toBeInTheDocument()
    })

    test("hides More Actions menu (Create Folder) when canCreateFolder (index 11) is false", () => {
      const results = Array(13).fill(true)
      results[11] = false
      permissionsState = { results, isLoading: false, isError: false }
      renderObjects()
      expect(screen.queryByRole("button", { name: /More Actions/i })).not.toBeInTheDocument()
    })

    test("shows More Actions menu when canCreateFolder is true", async () => {
      const user = userEvent.setup()
      renderObjects()
      await user.click(screen.getByRole("button", { name: /More Actions/i }))
      expect(screen.getByRole("menuitem", { name: /Create Folder/i })).toBeInTheDocument()
    })

    test("hides Actions button (bulk delete) when canDeleteObject (index 6) is false", async () => {
      const results = Array(13).fill(true)
      results[6] = false
      permissionsState = { results, isLoading: false, isError: false }
      renderObjects()
      expect(screen.queryByRole("button", { name: /^Actions/i })).not.toBeInTheDocument()
    })

    test("fail-closed: hides all write controls while permissions are loading", () => {
      permissionsState = { results: Array(13).fill(true), isLoading: true, isError: false }
      renderObjects()
      expect(screen.queryByRole("button", { name: /Upload Object/i })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: /More Actions/i })).not.toBeInTheDocument()
    })
  })
})

/**
 * Same rule as the Ceph browser: a folder exists only as the common start of some object
 * names, so an empty listing for a non-empty prefix means there is no such folder.
 */
describe("SwiftObjects - a folder that isn't there", () => {
  const DOCS_PREFIX = "ZG9jcy8=" // "docs/"

  beforeEach(async () => {
    vi.clearAllMocks()
    resetSearch()
    trpcState = { objects: mockObjects, isLoading: false, error: null }
    permissionsState = { results: Array(13).fill(true), isLoading: false, isError: false }
    await act(async () => {
      i18n.activate("en")
    })
  })

  test("reports a prefix that matches nothing as a missing folder, without the write actions", () => {
    mockUseSearch.mockReturnValue({ prefix: DOCS_PREFIX, sortBy: undefined, sortDirection: undefined, search: "" })
    trpcState.objects = []

    renderObjects()

    expect(screen.getByText("Folder Not Found")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /back to container root/i })).toBeInTheDocument()
    // Upload writes to `currentPrefix + name`, so it must not survive the message.
    expect(screen.queryByTestId("objects-table-view")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /upload object/i })).not.toBeInTheDocument()
  })

  test("leaves an empty container root alone — there is no prefix to disprove", () => {
    trpcState.objects = []

    renderObjects()

    expect(screen.queryByText("Folder Not Found")).not.toBeInTheDocument()
    expect(screen.getByTestId("objects-table-view")).toBeInTheDocument()
  })

  test("treats a folder holding only its own directory marker as real", () => {
    mockUseSearch.mockReturnValue({ prefix: DOCS_PREFIX, sortBy: undefined, sortDirection: undefined, search: "" })
    // Swift's empty folder is a real object: the prefix itself, typed as a directory. The row
    // builder drops it, so only the raw listing shows the folder is there.
    trpcState.objects = [
      { name: "docs/", bytes: 0, content_type: "application/directory", last_modified: "2024-01-01T08:00:00" },
    ] as ObjectSummary[]

    renderObjects()

    expect(screen.queryByText("Folder Not Found")).not.toBeInTheDocument()
    expect(screen.getByTestId("objects-table-view")).toBeInTheDocument()
  })

  test("the exit stays inside the container", async () => {
    const user = userEvent.setup()
    mockUseSearch.mockReturnValue({ prefix: DOCS_PREFIX, sortBy: undefined, sortDirection: undefined, search: "" })
    trpcState.objects = []

    renderObjects()
    await user.click(screen.getByRole("button", { name: /back to container root/i }))

    expect(mockNavigate).toHaveBeenCalledWith({ search: expect.any(Function) })
  })
})

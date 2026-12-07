import type { RegisteredRouter, RouteIds } from "@tanstack/react-router"
import type { FileRoutesByTo } from "@/client/routeTree.gen"

/**
 * Route IDs and paths checked against the generated route tree. The breadcrumb helpers take plain
 * strings (`useSetBreadcrumb`'s `to`, a route ID compared with `useMatches()`), so a typo or a renamed
 * route would otherwise pass tsc and the tests and only break the crumb at runtime.
 */
export type SharedFileSystemRouteId = RouteIds<RegisteredRouter["routeTree"]>
export type SharedFileSystemRoutePath = keyof FileRoutesByTo

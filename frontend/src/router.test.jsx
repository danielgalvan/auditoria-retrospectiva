import { describe, expect, it } from "vitest";

import router from "./router";

function collectRoutePaths(routes, parentPath = "") {
  return routes.flatMap((route) => {
    const path = route.path
      ? `${parentPath.replace(/\/$/, "")}/${route.path}`.replace(/\/+/g, "/")
      : parentPath || "/";
    return [path, ...collectRoutePaths(route.children || [], path)];
  });
}

describe("application routes", () => {
  it("registers login, audit, message, catalog, and support routes", () => {
    const paths = collectRoutePaths(router.routes);

    expect(paths).toEqual(
      expect.arrayContaining([
        "/login",
        "/",
        "/audits/:auditNumber/interchange-report",
        "/audits/:auditNumber/history",
        "/audits/:auditNumber/audit",
        "/audits/:auditNumber/messages",
        "/analyses/:analysisSequence/internal-messages",
        "/cadastros/grupos",
        "/cadastros/grupos/:classificationSequence",
        "/cadastros/perfis",
        "/about",
      ]),
    );
  });

  it("provides an error boundary on the main application route", () => {
    const mainRoute = router.routes.find((route) => route.path === "/");

    expect(mainRoute.errorElement).toBeDefined();
  });
});

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Outlet, RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProfileCatalogAccessContext } from "./contexts/profileCatalogAccess";
import router from "./router";

vi.mock("./App", () => ({
  default: () => <Outlet />,
}));

vi.mock("./pages/audit/Audit", () => ({ default: () => <div>Audit route</div> }));
vi.mock("./pages/auditDetail/AuditDetailPage", () => ({
  default: () => <div>Audit detail route</div>,
}));
vi.mock("./pages/auditHistory/AuditHistoryPage", () => ({
  default: () => <div>Audit history route</div>,
}));
vi.mock("./pages/auditAccount/AuditAccountPage", () => ({
  default: () => <div>Audit account route</div>,
}));
vi.mock("./pages/auditMessages/AuditMessagesPage", () => ({
  default: () => <div>Audit messages route</div>,
}));
vi.mock("./pages/internalAuditMessages/InternalAuditMessagesPage", () => ({
  default: () => <div>Internal messages route</div>,
}));
vi.mock("./components/interchangeReport/InterchangeReport", () => ({
  default: () => <div>Interchange report route</div>,
}));
vi.mock("./pages/auditProtocols/AuditProtocolsPage", () => ({
  default: () => <div>Audit protocols route</div>,
}));
vi.mock("./pages/auditProtocolItem/AuditProtocolItemPage", () => ({
  default: () => <div>Audit protocol item route</div>,
}));
vi.mock("./pages/applicationLogs/ApplicationLogs", () => ({
  default: () => <div>Logs route</div>,
}));
vi.mock("./pages/profileSwitcher/ProfileSwitcherPage", () => ({
  default: () => <div>Profile switcher route</div>,
}));
vi.mock("./pages/catalogs/CatalogsLayout", async () => {
  const { Outlet: RouteOutlet } = await import("react-router-dom");
  return {
    default: () => (
      <>
        <div>Catalogs route</div>
        <RouteOutlet />
      </>
    ),
  };
});
vi.mock("./pages/groupClassifications/classifications/GroupClassificationsPage", () => ({
  default: () => <div>Group classifications route</div>,
}));
vi.mock("./pages/groupClassifications/auditors/GroupAuditorsPage", () => ({
  default: () => <div>Group auditors route</div>,
}));
vi.mock("./pages/profileAuditors/ProfileAuditorsPage", () => ({
  default: () => <div>Profile auditors route</div>,
}));
vi.mock("./pages/discountReasons/DiscountReasonsPage", () => ({
  default: () => <div>Discount reasons route</div>,
}));
vi.mock("./pages/discountReasons/ReleaseReasonsPage", () => ({
  default: () => <div>Release reasons route</div>,
}));
vi.mock("./pages/usersAndTeam/UsersAndTeamPage", () => ({
  default: () => <div>Users and team route</div>,
}));
vi.mock("./pages/About", () => ({ default: () => <div>About route</div> }));
vi.mock("./pages/occurrences/OccurrencesPage", () => ({
  default: () => <div>Occurrences route</div>,
}));

function collectRoutePaths(routes, parentPath = "") {
  return routes.flatMap((route) => {
    const path = route.path
      ? `${parentPath.replace(/\/$/, "")}/${route.path}`.replace(/\/+/g, "/")
      : parentPath || "/";
    return [path, ...collectRoutePaths(route.children || [], path)];
  });
}

describe("application routes", () => {
  afterEach(cleanup);

  it("registers login, audit, message, catalog, and support routes", () => {
    const paths = collectRoutePaths(router.routes);

    expect(paths).toEqual(
      expect.arrayContaining([
        "/login",
        "/",
        "/audits/:auditNumber/interchange-report",
        "/audits/:auditNumber/protocols",
        "/audits/:auditNumber/protocol-item",
        "/audits/:auditNumber/history",
        "/audits/:auditNumber/audit",
        "/audits/:auditNumber/messages",
        "/analyses/:analysisSequence/internal-messages",
        "/cadastros/grupos",
        "/cadastros/grupos/:classificationSequence",
        "/cadastros/perfis",
        "/cadastros/equipe-usuarios",
        "/cadastros/usuarios",
        "/cadastros/medicos-intercambio",
        "/cadastros/ocorrencias",
        "/about",
      ]),
    );
  });

  it("provides an error boundary on the main application route", () => {
    const mainRoute = router.routes.find((route) => route.path === "/");

    expect(mainRoute.errorElement).toBeDefined();
  });

  it("initializes the router and resolves lazy routes across the application", async () => {
    const memoryRouter = createMemoryRouter(router.routes, {
      initialEntries: ["/"],
    });
    render(
      <ProfileCatalogAccessContext.Provider
        value={{
          auditAccess: { canView: true, loading: false },
          secondConsultationAccess: { canView: true, loading: false },
        }}
      >
        <RouterProvider router={memoryRouter} />
      </ProfileCatalogAccessContext.Provider>,
    );

    const routes = [
      ["/", "Audit route"],
      ["/audits/9885", "Audit detail route"],
      ["/audits/9885/history", "Audit history route"],
      ["/audits/9885/audit", "Audit account route"],
      ["/audits/9885/messages", "Audit messages route"],
      ["/analyses/9885/internal-messages", "Internal messages route"],
      ["/audits/9885/interchange-report", "Interchange report route"],
      ["/audits/9885/protocols", "Audit protocols route"],
      ["/audits/9885/protocol-item", "Audit protocol item route"],
      ["/logs", "Logs route"],
      ["/trocar-perfil", "Profile switcher route"],
      ["/cadastros", "Catalogs route"],
      ["/cadastros/grupos", "Group classifications route"],
      ["/cadastros/grupos/12", "Group auditors route"],
      ["/cadastros/perfis", "Profile auditors route"],
      ["/cadastros/motivos-glosa", "Discount reasons route"],
      ["/cadastros/motivos-liberacao", "Release reasons route"],
      ["/cadastros/equipe-usuarios", "Users and team route"],
      ["/cadastros/ocorrencias", "Occurrences route"],
      ["/about", "About route"],
    ];

    for (const [path, label] of routes) {
      await memoryRouter.navigate(path);
      expect(await screen.findByText(label)).toBeVisible();
    }
  });

  it.each(["/cadastros/usuarios", "/cadastros/medicos-intercambio"])(
    "redirects the legacy catalog route %s to the unified page",
    async (path) => {
      const memoryRouter = createMemoryRouter(router.routes, { initialEntries: [path] });
      render(<RouterProvider router={memoryRouter} />);

      await waitFor(() =>
        expect(memoryRouter.state.location.pathname).toBe("/cadastros/equipe-usuarios"),
      );
      expect(await screen.findByText("Users and team route")).toBeVisible();
    },
  );
});

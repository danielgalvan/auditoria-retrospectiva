import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";

import App from "./App";

const pages = {
  audit: lazy(() => import("./pages/audit/Audit")),
  auditDetail: lazy(() => import("./pages/auditDetail/AuditDetailPage")),
  auditHistory: lazy(() => import("./pages/auditHistory/AuditHistoryPage")),
  auditAccount: lazy(() => import("./pages/auditAccount/AuditAccountPage")),
  auditMessages: lazy(() => import("./pages/auditMessages/AuditMessagesPage")),
  internalMessages: lazy(() => import("./pages/internalAuditMessages/InternalAuditMessagesPage")),
  interchangeReport: lazy(() => import("./components/interchangeReport/InterchangeReport")),
  denialReasons: lazy(() => import("./pages/denialReasons/DenialReasonsPage")),
  applicationLogs: lazy(() => import("./pages/applicationLogs/ApplicationLogs")),
  about: lazy(() => import("./pages/About")),
};
import Login from "./components/login/Login";
import ErrorPage from "./pages/errorPage/ErrorPage";

function lazyPage(Component) {
  return (
    <Suspense fallback={<p className="route-loading">Carregando...</p>}>
      <Component />
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/audits/:auditNumber/interchange-report",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.interchangeReport),
      },
    ],
  },
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: lazyPage(pages.audit),
      },
      {
        path: "audits/:auditNumber",
        element: lazyPage(pages.auditDetail),
      },
      {
        path: "audits/:auditNumber/history",
        element: lazyPage(pages.auditHistory),
      },
      {
        path: "audits/:auditNumber/audit",
        element: lazyPage(pages.auditAccount),
      },
      {
        path: "audits/:auditNumber/messages",
        element: lazyPage(pages.auditMessages),
      },
      {
        path: "audits/:auditNumber/internal-messages",
        element: lazyPage(pages.internalMessages),
      },
      {
        path: "denial-reasons",
        element: lazyPage(pages.denialReasons),
      },
      {
        path: "logs",
        element: lazyPage(pages.applicationLogs),
      },
      {
        path: "about",
        element: lazyPage(pages.about),
      },
    ],
  },
]);

export default router;

import { createBrowserRouter } from "react-router-dom";

import App from "./App";

import Audit from "./pages/audit/Audit";
import AuditDetailPage from "./pages/auditDetail/AuditDetailPage";
import AuditHistoryPage from "./pages/auditHistory/AuditHistoryPage";
import AuditAccountPage from "./pages/auditAccount/AuditAccountPage";
import AuditMessagesPage from "./pages/auditMessages/AuditMessagesPage";
import InternalAuditMessagesPage from "./pages/internalAuditMessages/InternalAuditMessagesPage";
import InterchangeReport from "./components/interchangeReport/InterchangeReport";
import DenialReasonsPage from "./pages/denialReasons/DenialReasonsPage";
import ApplicationLogs from "./pages/applicationLogs/ApplicationLogs";

import About from "./pages/About";
import Login from "./components/login/Login";
import ErrorPage from "./pages/errorPage/ErrorPage";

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
        element: <InterchangeReport />,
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
        element: <Audit />,
      },
      {
        path: "audits/:auditNumber",
        element: <AuditDetailPage />,
      },
      {
        path: "audits/:auditNumber/history",
        element: <AuditHistoryPage />,
      },
      {
        path: "audits/:auditNumber/audit",
        element: <AuditAccountPage />,
      },
      {
        path: "audits/:auditNumber/messages",
        element: <AuditMessagesPage />,
      },
      {
        path: "audits/:auditNumber/internal-messages",
        element: <InternalAuditMessagesPage />,
      },
      {
        path: "denial-reasons",
        element: <DenialReasonsPage />,
      },
      {
        path: "logs",
        element: <ApplicationLogs />,
      },
      {
        path: "about",
        element: <About />,
      },
    ],
  },
]);

export default router;

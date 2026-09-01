import { createBrowserRouter } from "react-router-dom";

import App from "./App";

import Audit from "./pages/audit/Audit";
import AuditDetailPage from "./pages/auditDetail/AuditDetailPage";
import AuditHistoryPage from "./pages/auditHistory/AuditHistoryPage";
import AuditAccountPage from "./pages/auditAccount/AuditAccountPage";
import InterchangeReport from "./components/interchangeReport/InterchangeReport";
import InterchangeReportDetail from "./components/interchangeReport/InterchangeReportDetail";
import AuditorDoctorsPage from "./pages/auditorDoctors/AuditorDoctorsPage";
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
        path: "audits/:auditNumber/interchange-report",
        element: <InterchangeReport />,
      },
      {
        path: "audits/:auditNumber/interchange-report/:nrSequencia",
        element: <InterchangeReportDetail />,
      },
      {
        path: "auditor-doctors",
        element: <AuditorDoctorsPage />,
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

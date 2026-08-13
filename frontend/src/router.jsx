import { createBrowserRouter } from "react-router-dom";

import App from "./App";
import Audit from "./pages/audit/Audit";
import AuditDetailPage from "./pages/auditDetail/AuditDetailPage";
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
        path: "about",
        element: <About />,
      },
    ],
  },
]);

export default router;
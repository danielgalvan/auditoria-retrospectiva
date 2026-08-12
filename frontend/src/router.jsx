import { createBrowserRouter } from "react-router-dom";

import App from "./App";
import Audit from "./pages/audit/Audit";
import About from "./pages/About";
import Login from "./components/login/Login";

const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/",
    element: <App />,
    children: [
      {
        index: true,
        element: <Audit />,
      },
      {
        path: "about",
        element: <About />,
      },
    ],
  },
]);

export default router;
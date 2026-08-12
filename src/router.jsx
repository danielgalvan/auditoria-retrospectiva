import { createBrowserRouter } from "react-router-dom";

import App from "./App";
import Audit from "./pages/audit/Audit";
import About from "./pages/About";

const router = createBrowserRouter([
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
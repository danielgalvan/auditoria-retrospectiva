import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

import Sidebar from "./components/sidebar/Sidebar";
import Header from "./components/header/Header";
import { getSession } from "./services/authService";

function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    getSession()
      .then((activeSession) => {
        sessionStorage.setItem("connection", activeSession.connection);
        sessionStorage.setItem("loggedUser", activeSession.display_name);
        setSession(activeSession);
      })
      .catch(() => {
        sessionStorage.removeItem("connection");
        sessionStorage.removeItem("loggedUser");
        setSession(null);
      });
  }, []);

  if (session === undefined) {
    return null;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app">
      <Sidebar />

      <div className="main">
        <Header />

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default App;

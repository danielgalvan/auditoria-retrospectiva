import { useEffect, useRef, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

import Sidebar from "./components/sidebar/Sidebar";
import Header from "./components/header/Header";
import { getSession } from "./services/authService";

function App({ standalone = false }) {
  const [session, setSession] = useState(() => (
    sessionStorage.getItem("connection") ? undefined : null
  ));
  const sessionRestorationAttempted = useRef(false);

  useEffect(() => {
    if (session !== undefined || sessionRestorationAttempted.current) {
      return undefined;
    }
    sessionRestorationAttempted.current = true;

    getSession()
      .then((activeSession) => {
        sessionStorage.setItem("connection", activeSession.connection);
        sessionStorage.setItem("loggedUser", activeSession.display_name);
        sessionStorage.setItem("database", activeSession.database);
        sessionStorage.setItem("tasyVersion", activeSession.tasy_version);
        sessionStorage.setItem("establishment", String(activeSession.establishment));
        sessionStorage.setItem("establishmentName", activeSession.establishment_name);
        sessionStorage.setItem("profileName", activeSession.profile_name);
        setSession(activeSession);
      })
      .catch(() => {
        sessionStorage.removeItem("connection");
        sessionStorage.removeItem("loggedUser");
        sessionStorage.removeItem("database");
        sessionStorage.removeItem("tasyVersion");
        sessionStorage.removeItem("establishment");
        sessionStorage.removeItem("establishmentName");
        sessionStorage.removeItem("profileName");
        setSession(null);
      });
  }, [session]);

  useEffect(() => {
    if (!session) return undefined;

    const disableAutocomplete = (element) => {
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
        element.autocomplete = "off";
      }

      element.querySelectorAll?.("input, textarea, select").forEach((field) => {
        field.autocomplete = "off";
      });
    };

    disableAutocomplete(document.body);

    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) disableAutocomplete(node);
        });
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [session]);

  useEffect(() => {
    if (standalone && session === null && window.opener) {
      window.close();
    }
  }, [session, standalone]);

  if (session === undefined) {
    return null;
  }

  if (!session) {
    if (standalone && window.opener) {
      return null;
    }
    return <Navigate to="/login" replace />;
  }

  if (standalone) {
    return (
      <main className="content standalone-content">
        <Outlet />
      </main>
    );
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

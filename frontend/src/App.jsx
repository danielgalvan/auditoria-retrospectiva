import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import Sidebar from "./components/sidebar/Sidebar";
import Header from "./components/header/Header";
import { ProfileCatalogAccessProvider } from "./contexts/ProfileCatalogAccessContext";
import { InterfaceConfigurationProvider } from "./contexts/InterfaceConfigurationProvider";
import { BillingItemBatchJobsProvider } from "./contexts/BillingItemBatchJobsContext.jsx";
import BillingItemBatchNotice from "./components/auditAccount/actions/discounts/bulk/BillingItemBatchNotice";
import { getSession } from "./services/auth/authService";
import { getScreenCode, recordScreenOpened } from "./services/observability/accessEventsService";
import {
  clearAuthenticatedSession,
  getAuthenticatedSession,
  saveAuthenticatedSession,
} from "./utils/authenticatedSession";

function App({ standalone = false }) {
  const { pathname } = useLocation();
  const screenCode = getScreenCode(pathname);
  const isAuditListRoute = pathname === "/" || pathname === "/auditorias/segunda-consulta";
  const isAuditAccountRoute = /^\/audits\/[^/]+\/audit\/?$/.test(pathname);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [session, setSession] = useState(() => getAuthenticatedSession() || undefined);
  const sessionRestorationAttempted = useRef(false);
  const lastScreenCode = useRef(null);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);

  useEffect(() => {
    if (session !== undefined || sessionRestorationAttempted.current) {
      return undefined;
    }
    sessionRestorationAttempted.current = true;

    getSession()
      .then((activeSession) => {
        saveAuthenticatedSession(activeSession);
        setSession(activeSession);
      })
      .catch(() => {
        clearAuthenticatedSession();
        setSession(null);
      });
  }, [session]);

  useEffect(() => {
    if (!session) {
      lastScreenCode.current = null;
      return;
    }
    if (!screenCode || lastScreenCode.current === screenCode) return;
    lastScreenCode.current = screenCode;
    recordScreenOpened(screenCode).catch(() => {});
  }, [screenCode, session]);

  useEffect(() => {
    if (!session) return undefined;

    const disableAutocomplete = (element) => {
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement
      ) {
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
      <InterfaceConfigurationProvider>
        <main className="content standalone-content">
          <Outlet />
        </main>
      </InterfaceConfigurationProvider>
    );
  }

  return (
    <InterfaceConfigurationProvider>
      <ProfileCatalogAccessProvider>
        <BillingItemBatchJobsProvider>
          <div className="app">
            <Sidebar isMobileNavOpen={mobileNavOpen} onCloseMobileNav={closeMobileNav} />

            <div
              className={`main${isAuditListRoute ? " audit-list-layout" : ""}${isAuditAccountRoute ? " audit-account-layout" : ""}`}
            >
              <Header
                mobileNavOpen={mobileNavOpen}
                onMenuToggle={() => setMobileNavOpen((open) => !open)}
              />
              <BillingItemBatchNotice />

              <main
                className={`content${isAuditListRoute ? " audit-list-page-content" : ""}${isAuditAccountRoute ? " audit-account-page-content" : ""}`}
              >
                <Outlet />
              </main>
            </div>
          </div>
        </BillingItemBatchJobsProvider>
      </ProfileCatalogAccessProvider>
    </InterfaceConfigurationProvider>
  );
}

export default App;

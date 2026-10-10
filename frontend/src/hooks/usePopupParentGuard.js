import { useEffect } from "react";

export function usePopupParentGuard() {
  useEffect(() => {
    if (!window.opener) return undefined;

    const closeWhenParentIsUnavailable = () => {
      if (window.opener.closed) return window.close();
      try {
        if (new URL(window.opener.location.href).pathname === "/login") window.close();
      } catch {
        window.close();
      }
    };

    closeWhenParentIsUnavailable();
    const intervalId = window.setInterval(closeWhenParentIsUnavailable, 1000);
    return () => window.clearInterval(intervalId);
  }, []);
}

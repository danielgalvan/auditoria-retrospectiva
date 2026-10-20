import { useCallback, useState } from "react";

import { renewTasySession } from "../services/auth/authService";

const DEFAULT_RENEWAL_ERROR = "Não foi possível renovar a sessão Tasy.";

export function useTasySessionRenewal(onRenewed, fallbackMessage = DEFAULT_RENEWAL_ERROR) {
  const [isSessionRenewing, setIsSessionRenewing] = useState(false);
  const [sessionRenewalError, setSessionRenewalError] = useState("");

  const resetSessionRenewalError = useCallback(() => setSessionRenewalError(""), []);
  const renewTasyAndRetry = useCallback(async () => {
    if (isSessionRenewing) return;

    setIsSessionRenewing(true);
    setSessionRenewalError("");
    try {
      await renewTasySession();
      await onRenewed?.();
    } catch (error) {
      setSessionRenewalError(error?.message || fallbackMessage);
    } finally {
      setIsSessionRenewing(false);
    }
  }, [fallbackMessage, isSessionRenewing, onRenewed]);

  return {
    isSessionRenewing,
    renewTasyAndRetry,
    resetSessionRenewalError,
    sessionRenewalError,
  };
}

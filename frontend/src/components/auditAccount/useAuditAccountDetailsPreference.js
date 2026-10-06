import { useCallback, useEffect, useRef, useState } from "react";

import {
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../services/auditTablePreferencesService";
import { getAuthenticatedSessionValue } from "../../utils/authenticatedSession";

const PREFERENCE_CONTEXT = "account_details";
const PREFERENCE_ERROR =
  "Não foi possível carregar ou salvar sua preferência de exibição dos detalhes no servidor.";

function getPreferenceIdentity() {
  return JSON.stringify([
    getAuthenticatedSessionValue("username"),
    getAuthenticatedSessionValue("connection"),
  ]);
}

export function useAuditAccountDetailsPreference() {
  const [preferenceIdentity] = useState(getPreferenceIdentity);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);
  const [preferenceError, setPreferenceError] = useState("");
  const expandedRef = useRef(false);
  const userInteractedRef = useRef(false);
  const mountedRef = useRef(false);
  const saveQueueRef = useRef(Promise.resolve());
  const saveRevisionRef = useRef(0);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;

    getAuditTablePreference("layout", "user", PREFERENCE_CONTEXT)
      .then((result) => {
        if (!active || userInteractedRef.current) return;

        const savedValue = result?.found && result.preference?.expanded === true;
        expandedRef.current = savedValue;
        setIsDetailsExpanded(savedValue);
        setPreferenceError("");
      })
      .catch(() => {
        if (active && !userInteractedRef.current) setPreferenceError(PREFERENCE_ERROR);
      });

    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, []);

  const toggleDetails = useCallback(() => {
    userInteractedRef.current = true;
    const nextValue = !expandedRef.current;
    expandedRef.current = nextValue;
    setIsDetailsExpanded(nextValue);
    setPreferenceError("");

    const revision = ++saveRevisionRef.current;
    const saveOperation = saveQueueRef.current
      .catch(() => undefined)
      .then(() => {
        if (getPreferenceIdentity() !== preferenceIdentity) return;
        return saveAuditTablePreference(
          "layout",
          "user",
          { expanded: nextValue },
          PREFERENCE_CONTEXT,
        );
      });
    saveQueueRef.current = saveOperation;

    saveOperation
      .then(() => {
        if (mountedRef.current && revision === saveRevisionRef.current) {
          setPreferenceError("");
        }
      })
      .catch(() => {
        if (mountedRef.current && revision === saveRevisionRef.current) {
          setPreferenceError(PREFERENCE_ERROR);
        }
      });
  }, [preferenceIdentity]);

  return { isDetailsExpanded, preferenceError, toggleDetails };
}

import { useCallback, useEffect, useState } from "react";

import {
  getInterfaceConfigurations,
  saveShowAuditValues,
} from "../services/admin/configurations/interfaceConfigurationService";
import { InterfaceConfigurationContext } from "./interfaceConfiguration";

export function InterfaceConfigurationProvider({ children }) {
  const [showAuditValues, setShowAuditValues] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getInterfaceConfigurations()
      .then((configuration) => {
        if (active) setShowAuditValues(configuration.showAuditValues);
      })
      .catch((requestError) => {
        if (active) {
          setShowAuditValues(false);
          setError(requestError.message || "Não foi possível carregar as configurações.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateShowAuditValues = useCallback(async (enabled) => {
    setSaving(true);
    setError("");
    try {
      const configuration = await saveShowAuditValues(enabled);
      setShowAuditValues(configuration.showAuditValues);
      return true;
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a configuração.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  return (
    <InterfaceConfigurationContext.Provider
      value={{ showAuditValues, loading, saving, error, updateShowAuditValues }}
    >
      {children}
    </InterfaceConfigurationContext.Provider>
  );
}

import { useCallback, useEffect, useState } from "react";

import {
  saveDiscountQuantityInput,
  saveDefaultReleaseMotive,
  getInterfaceConfigurations,
  saveShowProfileSwitcher,
  saveShowAuditValues,
} from "../services/admin/configurations/interfaceConfigurationService";
import { InterfaceConfigurationContext } from "./interfaceConfiguration";

export function InterfaceConfigurationProvider({ children }) {
  const [showAuditValues, setShowAuditValues] = useState(true);
  const [discountQuantityInput, setDiscountQuantityInput] = useState("discounted");
  const [defaultReleaseMotiveId, setDefaultReleaseMotiveId] = useState("");
  const [showProfileSwitcher, setShowProfileSwitcher] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getInterfaceConfigurations()
      .then((configuration) => {
        if (active) {
          setShowAuditValues(configuration.showAuditValues);
          setDiscountQuantityInput(configuration.discountQuantityInput || "discounted");
          setDefaultReleaseMotiveId(configuration.defaultReleaseMotiveId || "");
          setShowProfileSwitcher(configuration.showProfileSwitcher ?? true);
        }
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

  const persistConfiguration = useCallback(async (save, value, setValue, resultKey) => {
    setSaving(true);
    setError("");
    try {
      const configuration = await save(value);
      setValue(configuration[resultKey]);
      return true;
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a configuração.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const updateDiscountQuantityInput = useCallback(
    (mode) =>
      persistConfiguration(
        saveDiscountQuantityInput,
        mode,
        setDiscountQuantityInput,
        "discountQuantityInput",
      ),
    [persistConfiguration],
  );

  const updateShowAuditValues = useCallback(
    (enabled) =>
      persistConfiguration(saveShowAuditValues, enabled, setShowAuditValues, "showAuditValues"),
    [persistConfiguration],
  );

  const updateDefaultReleaseMotiveId = useCallback(
    (motiveId) =>
      persistConfiguration(
        saveDefaultReleaseMotive,
        motiveId,
        setDefaultReleaseMotiveId,
        "defaultReleaseMotiveId",
      ),
    [persistConfiguration],
  );

  const updateShowProfileSwitcher = useCallback(
    (enabled) =>
      persistConfiguration(
        saveShowProfileSwitcher,
        enabled,
        setShowProfileSwitcher,
        "showProfileSwitcher",
      ),
    [persistConfiguration],
  );

  return (
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues,
        discountQuantityInput,
        defaultReleaseMotiveId,
        showProfileSwitcher,
        loading,
        saving,
        error,
        updateShowAuditValues,
        updateDiscountQuantityInput,
        updateDefaultReleaseMotiveId,
        updateShowProfileSwitcher,
      }}
    >
      {children}
    </InterfaceConfigurationContext.Provider>
  );
}

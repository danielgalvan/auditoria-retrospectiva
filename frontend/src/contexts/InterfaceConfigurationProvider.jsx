import { useCallback, useEffect, useState } from "react";

import {
  saveDiscountQuantityInput,
  getInterfaceConfigurations,
  saveShowAuditValues,
} from "../services/admin/configurations/interfaceConfigurationService";
import { InterfaceConfigurationContext } from "./interfaceConfiguration";

export function InterfaceConfigurationProvider({ children }) {
  const [showAuditValues, setShowAuditValues] = useState(true);
  const [discountQuantityInput, setDiscountQuantityInput] = useState("discounted");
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

  return (
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues,
        discountQuantityInput,
        loading,
        saving,
        error,
        updateShowAuditValues,
        updateDiscountQuantityInput,
      }}
    >
      {children}
    </InterfaceConfigurationContext.Provider>
  );
}

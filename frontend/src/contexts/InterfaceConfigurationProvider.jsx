import { useCallback, useEffect, useState } from "react";

import {
  saveDiscountQuantityInput,
  getInterfaceConfigurations,
  saveRoleAssignmentMode,
  saveShowProfileSwitcher,
  saveShowAuditValues,
} from "../services/admin/configurations/interfaceConfigurationService";
import { InterfaceConfigurationContext } from "./interfaceConfiguration";

export function InterfaceConfigurationProvider({ children }) {
  const [showAuditValues, setShowAuditValues] = useState(true);
  const [discountQuantityInput, setDiscountQuantityInput] = useState("discounted");
  const [roleAssignmentMode, setRoleAssignmentMode] = useState("profile");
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
          setRoleAssignmentMode(configuration.roleAssignmentMode || "profile");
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

  const updateRoleAssignmentMode = useCallback(
    (mode) =>
      persistConfiguration(
        saveRoleAssignmentMode,
        mode,
        setRoleAssignmentMode,
        "roleAssignmentMode",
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
        roleAssignmentMode,
        showProfileSwitcher,
        loading,
        saving,
        error,
        updateShowAuditValues,
        updateDiscountQuantityInput,
        updateRoleAssignmentMode,
        updateShowProfileSwitcher,
      }}
    >
      {children}
    </InterfaceConfigurationContext.Provider>
  );
}

import { useCallback, useEffect, useState } from "react";

import {
  saveDiscountQuantityInput,
  saveDefaultReleaseMotive,
  saveDefaultGlosaMotive,
  saveDefaultSecondConsultationGlosaMotive,
  saveDefaultSecondConsultationReleaseMotive,
  saveHonorariaExpenseType,
  getInterfaceConfigurations,
  saveShowProfileSwitcher,
  saveShowAuditValues,
} from "../services/admin/configurations/interfaceConfigurationService";
import { InterfaceConfigurationContext } from "./interfaceConfiguration";

export function InterfaceConfigurationProvider({ children }) {
  const [showAuditValues, setShowAuditValues] = useState(true);
  const [discountQuantityInput, setDiscountQuantityInput] = useState("released");
  const [defaultReleaseMotiveId, setDefaultReleaseMotiveId] = useState("");
  const [defaultGlosaMotiveId, setDefaultGlosaMotiveId] = useState("");
  const [defaultSecondConsultationGlosaMotiveId, setDefaultSecondConsultationGlosaMotiveId] =
    useState("");
  const [defaultSecondConsultationReleaseMotiveId, setDefaultSecondConsultationReleaseMotiveId] =
    useState("");
  const [honorariaExpenseTypeId, setHonorariaExpenseTypeId] = useState("");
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
          setDiscountQuantityInput(configuration.discountQuantityInput || "released");
          setDefaultReleaseMotiveId(configuration.defaultReleaseMotiveId || "");
          setDefaultGlosaMotiveId(configuration.defaultGlosaMotiveId || "");
          setDefaultSecondConsultationGlosaMotiveId(
            configuration.defaultSecondConsultationGlosaMotiveId || "",
          );
          setDefaultSecondConsultationReleaseMotiveId(
            configuration.defaultSecondConsultationReleaseMotiveId || "",
          );
          setHonorariaExpenseTypeId(configuration.honorariaExpenseTypeId || "");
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

  const updateShowAuditValues = useCallback(
    (enabled) =>
      persistConfiguration(saveShowAuditValues, enabled, setShowAuditValues, "showAuditValues"),
    [persistConfiguration],
  );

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

  const updateDefaultGlosaMotiveId = useCallback(
    (motiveId) =>
      persistConfiguration(
        saveDefaultGlosaMotive,
        motiveId,
        setDefaultGlosaMotiveId,
        "defaultGlosaMotiveId",
      ),
    [persistConfiguration],
  );

  const updateDefaultSecondConsultationGlosaMotiveId = useCallback(
    (motiveId) =>
      persistConfiguration(
        saveDefaultSecondConsultationGlosaMotive,
        motiveId,
        setDefaultSecondConsultationGlosaMotiveId,
        "defaultSecondConsultationGlosaMotiveId",
      ),
    [persistConfiguration],
  );

  const updateDefaultSecondConsultationReleaseMotiveId = useCallback(
    (motiveId) =>
      persistConfiguration(
        saveDefaultSecondConsultationReleaseMotive,
        motiveId,
        setDefaultSecondConsultationReleaseMotiveId,
        "defaultSecondConsultationReleaseMotiveId",
      ),
    [persistConfiguration],
  );

  const updateHonorariaExpenseTypeId = useCallback(
    (revenueGroupId) =>
      persistConfiguration(
        saveHonorariaExpenseType,
        revenueGroupId,
        setHonorariaExpenseTypeId,
        "honorariaExpenseTypeId",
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
        defaultGlosaMotiveId,
        defaultSecondConsultationGlosaMotiveId,
        defaultSecondConsultationReleaseMotiveId,
        honorariaExpenseTypeId,
        showProfileSwitcher,
        loading,
        saving,
        error,
        updateShowAuditValues,
        updateDiscountQuantityInput,
        updateDefaultReleaseMotiveId,
        updateDefaultGlosaMotiveId,
        updateDefaultSecondConsultationGlosaMotiveId,
        updateDefaultSecondConsultationReleaseMotiveId,
        updateHonorariaExpenseTypeId,
        updateShowProfileSwitcher,
      }}
    >
      {children}
    </InterfaceConfigurationContext.Provider>
  );
}

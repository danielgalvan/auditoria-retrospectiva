import { createContext, useContext } from "react";

const DEFAULT_CONFIGURATION = {
  showAuditValues: true,
  discountQuantityInput: "released",
  defaultReleaseMotiveId: "",
  defaultGlosaMotiveId: "",
  defaultSecondConsultationGlosaMotiveId: "",
  defaultSecondConsultationReleaseMotiveId: "",
  honorariaExpenseTypeId: "",
  showProfileSwitcher: true,
  loading: false,
  saving: false,
  error: "",
  updateShowAuditValues: async () => false,
  updateDiscountQuantityInput: async () => false,
  updateDefaultReleaseMotiveId: async () => false,
  updateDefaultGlosaMotiveId: async () => false,
  updateDefaultSecondConsultationGlosaMotiveId: async () => false,
  updateDefaultSecondConsultationReleaseMotiveId: async () => false,
  updateHonorariaExpenseTypeId: async () => false,
  updateShowProfileSwitcher: async () => false,
};

export const InterfaceConfigurationContext = createContext(DEFAULT_CONFIGURATION);

export function useInterfaceConfiguration() {
  return useContext(InterfaceConfigurationContext) || DEFAULT_CONFIGURATION;
}

export function useAuditValuesVisibility() {
  const { showAuditValues, loading } = useInterfaceConfiguration();
  return !loading && showAuditValues;
}

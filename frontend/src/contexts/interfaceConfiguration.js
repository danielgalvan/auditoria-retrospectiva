import { createContext, useContext } from "react";

const DEFAULT_CONFIGURATION = {
  showAuditValues: true,
  discountQuantityInput: "discounted",
  loading: false,
  saving: false,
  error: "",
  updateShowAuditValues: async () => false,
  updateDiscountQuantityInput: async () => false,
};

export const InterfaceConfigurationContext = createContext(DEFAULT_CONFIGURATION);

export function useInterfaceConfiguration() {
  return useContext(InterfaceConfigurationContext) || DEFAULT_CONFIGURATION;
}

export function useAuditValuesVisibility() {
  const { showAuditValues, loading } = useInterfaceConfiguration();
  return !loading && showAuditValues;
}

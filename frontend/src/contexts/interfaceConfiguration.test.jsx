import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  InterfaceConfigurationContext,
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "./interfaceConfiguration";

describe("useInterfaceConfiguration", () => {
  it("usa os valores padrão quando o contexto está indisponível", async () => {
    const wrapper = ({ children }) => (
      <InterfaceConfigurationContext.Provider value={null}>
        {children}
      </InterfaceConfigurationContext.Provider>
    );
    const { result } = renderHook(() => useInterfaceConfiguration(), { wrapper });

    expect(result.current.showAuditValues).toBe(true);
    expect(result.current.loading).toBe(false);
    await expect(result.current.updateShowAuditValues()).resolves.toBe(false);
    await expect(result.current.updateDiscountQuantityInput()).resolves.toBe(false);
    await expect(result.current.updateDefaultReleaseMotiveId()).resolves.toBe(false);
    await expect(result.current.updateDefaultGlosaMotiveId()).resolves.toBe(false);
    await expect(result.current.updateHonorariaExpenseTypeId()).resolves.toBe(false);
    await expect(result.current.updateShowProfileSwitcher()).resolves.toBe(false);
  });
});

describe("useAuditValuesVisibility", () => {
  it("retorna falso durante o carregamento", () => {
    const wrapper = ({ children }) => (
      <InterfaceConfigurationContext.Provider value={{ showAuditValues: true, loading: true }}>
        {children}
      </InterfaceConfigurationContext.Provider>
    );
    const { result } = renderHook(() => useAuditValuesVisibility(), { wrapper });

    expect(result.current).toBe(false);
  });

  it("retorna falso quando a configuração está desmarcada", () => {
    const wrapper = ({ children }) => (
      <InterfaceConfigurationContext.Provider value={{ showAuditValues: false, loading: false }}>
        {children}
      </InterfaceConfigurationContext.Provider>
    );
    const { result } = renderHook(() => useAuditValuesVisibility(), { wrapper });

    expect(result.current).toBe(false);
  });

  it("retorna verdadeiro quando valores estão habilitados e carregados", () => {
    const wrapper = ({ children }) => (
      <InterfaceConfigurationContext.Provider value={{ showAuditValues: true, loading: false }}>
        {children}
      </InterfaceConfigurationContext.Provider>
    );
    const { result } = renderHook(() => useAuditValuesVisibility(), { wrapper });

    expect(result.current).toBe(true);
  });
});

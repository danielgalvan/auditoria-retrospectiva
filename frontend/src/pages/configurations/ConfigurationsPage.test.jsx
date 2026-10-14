import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationContext } from "../../contexts/interfaceConfiguration";
import ConfigurationsPage from "./ConfigurationsPage";

afterEach(cleanup);

function renderPage(configuration) {
  return render(
    <InterfaceConfigurationContext.Provider value={configuration}>
      <ConfigurationsPage />
    </InterfaceConfigurationContext.Provider>,
  );
}

describe("ConfigurationsPage", () => {
  it("exibe o estado de carregamento", () => {
    renderPage({ loading: true });

    expect(screen.getByRole("status")).toHaveTextContent("Carregando configurações");
  });

  it("altera a opção e desabilita o checkbox enquanto salva", () => {
    const updateShowAuditValues = vi.fn();
    const { rerender } = renderPage({
      showAuditValues: true,
      loading: false,
      saving: false,
      error: "",
      updateShowAuditValues,
    });
    const checkbox = screen.getByRole("checkbox", { name: /Mostrar Valores na Auditoria/ });

    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(updateShowAuditValues).toHaveBeenCalledWith(false);

    rerender(
      <InterfaceConfigurationContext.Provider
        value={{
          showAuditValues: true,
          loading: false,
          saving: true,
          error: "",
          updateShowAuditValues,
        }}
      >
        <ConfigurationsPage />
      </InterfaceConfigurationContext.Provider>,
    );

    expect(screen.getByRole("checkbox", { name: /Exibir troca de perfil/ })).toBeDisabled();
    expect(screen.getByText("Salvando...")).toBeInTheDocument();
  });

  it("salva o modo de quantidade informado na glosa", () => {
    const updateDiscountQuantityInput = vi.fn();
    renderPage({
      showAuditValues: true,
      discountQuantityInput: "discounted",
      loading: false,
      saving: false,
      error: "",
      updateShowAuditValues: vi.fn(),
      updateDiscountQuantityInput,
    });

    const select = screen.getByRole("combobox", { name: "Quantidade informada na glosa" });
    expect(select).toHaveValue("discounted");
    fireEvent.change(select, { target: { value: "released" } });

    expect(updateDiscountQuantityInput).toHaveBeenCalledWith("released");
  });

  it("altera o modo de atribuição de papéis e a visibilidade da troca de perfil", () => {
    const updateRoleAssignmentMode = vi.fn();
    const updateShowProfileSwitcher = vi.fn();
    renderPage({
      showAuditValues: true,
      discountQuantityInput: "discounted",
      roleAssignmentMode: "user",
      showProfileSwitcher: false,
      loading: false,
      saving: false,
      error: "",
      updateShowAuditValues: vi.fn(),
      updateDiscountQuantityInput: vi.fn(),
      updateRoleAssignmentMode,
      updateShowProfileSwitcher,
    });

    const roleMode = screen.getByRole("combobox", { name: "Definir papel por" });
    expect(roleMode).toHaveValue("user");
    fireEvent.change(roleMode, { target: { value: "profile" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Exibir troca de perfil/ }));

    expect(updateRoleAssignmentMode).toHaveBeenCalledWith("profile");
    expect(updateShowProfileSwitcher).toHaveBeenCalledWith(true);
  });

  it("mostra erros de configuração", () => {
    renderPage({
      showAuditValues: false,
      discountQuantityInput: "discounted",
      loading: false,
      saving: false,
      error: "Configuração indisponível",
      updateShowAuditValues: vi.fn(),
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Configuração indisponível");
    expect(
      screen.getByRole("checkbox", { name: /Mostrar Valores na Auditoria/ }),
    ).not.toBeChecked();
  });
});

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

    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(screen.getByText("Salvando...")).toBeInTheDocument();
  });

  it("mostra erros de configuração", () => {
    renderPage({
      showAuditValues: false,
      loading: false,
      saving: false,
      error: "Configuração indisponível",
      updateShowAuditValues: vi.fn(),
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Configuração indisponível");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});

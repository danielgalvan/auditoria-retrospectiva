import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationProvider } from "./InterfaceConfigurationProvider";
import { useInterfaceConfiguration } from "./interfaceConfiguration";

const mocks = vi.hoisted(() => ({
  getInterfaceConfigurations: vi.fn(),
  saveShowAuditValues: vi.fn(),
  saveDiscountQuantityInput: vi.fn(),
  saveRoleAssignmentMode: vi.fn(),
  saveShowProfileSwitcher: vi.fn(),
}));

vi.mock("../services/admin/configurations/interfaceConfigurationService", () => mocks);

function ConfigurationConsumer() {
  const {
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
  } = useInterfaceConfiguration();

  return (
    <>
      <output>{loading ? "loading" : showAuditValues ? "visible" : "hidden"}</output>
      <output>{discountQuantityInput}</output>
      <output>{roleAssignmentMode}</output>
      <output>{showProfileSwitcher ? "switcher-visible" : "switcher-hidden"}</output>
      {saving && <span>saving</span>}
      {error && <p role="alert">{error}</p>}
      <button onClick={() => updateShowAuditValues(!showAuditValues)}>Alternar valores</button>
      <button onClick={() => updateDiscountQuantityInput("released")}>
        Usar quantidade liberada
      </button>
      <button onClick={() => updateRoleAssignmentMode("user")}>Definir papel por usuário</button>
      <button onClick={() => updateShowProfileSwitcher(false)}>Ocultar troca de perfil</button>
    </>
  );
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getInterfaceConfigurations.mockResolvedValue({
    showAuditValues: true,
    discountQuantityInput: "discounted",
    roleAssignmentMode: "profile",
    showProfileSwitcher: true,
  });
  mocks.saveShowAuditValues.mockResolvedValue({ showAuditValues: false });
  mocks.saveDiscountQuantityInput.mockResolvedValue({ discountQuantityInput: "released" });
  mocks.saveRoleAssignmentMode.mockResolvedValue({ roleAssignmentMode: "user" });
  mocks.saveShowProfileSwitcher.mockResolvedValue({ showProfileSwitcher: false });
});

describe("InterfaceConfigurationProvider", () => {
  it("carrega configuração, salva alteração e atualiza o estado compartilhado", async () => {
    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    expect(screen.getByText("loading")).toBeInTheDocument();
    expect(await screen.findByText("visible")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Alternar valores" }));

    expect(mocks.saveShowAuditValues).toHaveBeenCalledWith(false);
    expect(await screen.findByText("hidden")).toBeInTheDocument();
    expect(screen.queryByText("saving")).not.toBeInTheDocument();
  });

  it("oculta os valores e mostra erro se a leitura falhar", async () => {
    mocks.getInterfaceConfigurations.mockRejectedValue(new Error("Falha ao carregar"));

    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    expect(await screen.findByText("hidden")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar");
  });

  it("mantém a configuração atual e mostra erro se a gravação falhar", async () => {
    mocks.saveShowAuditValues.mockRejectedValue(new Error("Falha ao salvar"));

    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    await screen.findByText("visible");
    fireEvent.click(screen.getByRole("button", { name: "Alternar valores" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Falha ao salvar"));
    expect(screen.getByText("visible")).toBeInTheDocument();
  });

  it("carrega e salva o modo de quantidade liberada", async () => {
    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    expect(await screen.findByText("discounted")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Usar quantidade liberada" }));

    expect(mocks.saveDiscountQuantityInput).toHaveBeenCalledWith("released");
    expect(await screen.findByText("released")).toBeInTheDocument();
  });

  it("mantém o modo atual e mostra erro quando não consegue salvar a quantidade liberada", async () => {
    mocks.saveDiscountQuantityInput.mockRejectedValue(new Error("Falha ao salvar modo"));

    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    expect(await screen.findByText("discounted")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Usar quantidade liberada" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Falha ao salvar modo"),
    );
    expect(screen.getByText("discounted")).toBeInTheDocument();
  });

  it("carrega e salva o papel por usuário e a ocultação da troca de perfil", async () => {
    render(
      <InterfaceConfigurationProvider>
        <ConfigurationConsumer />
      </InterfaceConfigurationProvider>,
    );

    expect(await screen.findByText("profile")).toBeInTheDocument();
    expect(screen.getByText("switcher-visible")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Definir papel por usuário" }));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar troca de perfil" }));

    expect(mocks.saveRoleAssignmentMode).toHaveBeenCalledWith("user");
    expect(mocks.saveShowProfileSwitcher).toHaveBeenCalledWith(false);
    expect(await screen.findByText("user")).toBeInTheDocument();
    expect(await screen.findByText("switcher-hidden")).toBeInTheDocument();
  });
});

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationProvider } from "./InterfaceConfigurationProvider";
import { useInterfaceConfiguration } from "./interfaceConfiguration";

const mocks = vi.hoisted(() => ({
  getInterfaceConfigurations: vi.fn(),
  saveShowAuditValues: vi.fn(),
}));

vi.mock("../services/admin/configurations/interfaceConfigurationService", () => mocks);

function ConfigurationConsumer() {
  const { showAuditValues, loading, saving, error, updateShowAuditValues } =
    useInterfaceConfiguration();

  return (
    <>
      <output>{loading ? "loading" : showAuditValues ? "visible" : "hidden"}</output>
      {saving && <span>saving</span>}
      {error && <p role="alert">{error}</p>}
      <button onClick={() => updateShowAuditValues(!showAuditValues)}>Alternar valores</button>
    </>
  );
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getInterfaceConfigurations.mockResolvedValue({ showAuditValues: true });
  mocks.saveShowAuditValues.mockResolvedValue({ showAuditValues: false });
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
});

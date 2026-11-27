import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditColumnLayoutDialog from "./AuditColumnLayoutDialog";
import { DEFAULT_AUDIT_COLUMN_ORDER } from "../../auditColumns";
import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../../../services/audit/preferences/auditTablePreferencesService";

vi.mock("../../../../services/audit/preferences/auditTablePreferencesService", () => ({
  deleteAuditTablePreference: vi.fn(),
  getAuditTablePreference: vi.fn(),
  saveAuditTablePreference: vi.fn(),
}));

afterEach(cleanup);

function createDataTransfer() {
  const values = {};
  return {
    effectAllowed: "",
    dropEffect: "",
    setData: (type, value) => {
      values[type] = value;
    },
    getData: (type) => values[type] ?? "",
  };
}

beforeEach(() => {
  globalThis.applicationState.set("profileCode", "15");
  globalThis.applicationState.set("profileName", "Perfil Batata");
  globalThis.applicationState.set("profileRoleName", "Enfermagem");
  vi.clearAllMocks();
  getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
});

describe("AuditColumnLayoutDialog", () => {
  it("mantém Status fixa, visível e em primeiro lugar", () => {
    render(
      <AuditColumnLayoutDialog
        columnOrder={["provider", "status", "auditNumber"]}
        visibleColumnIds={["provider", "auditNumber"]}
        onApply={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const visibleList = screen.getByRole("listbox", { name: "Colunas visíveis" });
    const visibleOptions = within(visibleList).getAllByRole("option");

    expect(visibleOptions[0]).toHaveTextContent("Status");
    expect(screen.getByRole("button", { name: "Ocultar coluna" })).toBeDisabled();

    fireEvent.click(screen.getByRole("option", { name: /Status/ }));
    expect(screen.getByRole("button", { name: "Ocultar coluna" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Mover coluna para cima" })).toBeDisabled();
  });

  it("move colunas entre as listas e aplica a ordem escolhida", () => {
    const onApply = vi.fn();
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber", "responsible", "provider"]}
        onApply={onApply}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("option", { name: "Responsável" }));
    fireEvent.click(screen.getByRole("button", { name: "Mover coluna para cima" }));
    fireEvent.click(screen.getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar coluna" }));
    fireEvent.click(screen.getByRole("option", { name: "Beneficiário" }));
    fireEvent.click(screen.getByRole("button", { name: "Mostrar coluna" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        visibleColumnIds: ["status", "responsible", "auditNumber", "beneficiary"],
      }),
    );
    expect(onApply.mock.calls[0][0].columnOrder.slice(0, 4)).toEqual([
      "status",
      "responsible",
      "auditNumber",
      "beneficiary",
    ]);
  });

  it("reordena colunas visíveis por arrasto sem mover Status", () => {
    const onApply = vi.fn();
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber", "responsible", "provider"]}
        onApply={onApply}
        onClose={vi.fn()}
      />,
    );

    const visibleList = screen.getByRole("listbox", { name: "Colunas visíveis" });
    const status = within(visibleList).getByRole("option", { name: /Status/ });
    const draggedColumn = within(visibleList).getByRole("option", { name: "Prestador" });
    const dropTarget = within(visibleList).getByRole("option", { name: "Responsável" });
    const dataTransfer = createDataTransfer();

    expect(status).toHaveAttribute("draggable", "false");
    expect(draggedColumn).toHaveAttribute("draggable", "true");

    fireEvent.dragStart(draggedColumn, { dataTransfer });
    fireEvent.dragOver(dropTarget, { dataTransfer });
    fireEvent.drop(dropTarget, { dataTransfer });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        visibleColumnIds: ["status", "auditNumber", "provider", "responsible"],
      }),
    );
  });

  it("cancela sem aplicar as alterações locais", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        onApply={onApply}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Mostrar coluna" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onApply).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("preserva as larguras associadas aos IDs ao aplicar a organização", () => {
    const onApply = vi.fn();
    const columnWidths = { auditNumber: 180, provider: 360 };
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber", "provider"]}
        columnWidths={columnWidths}
        onApply={onApply}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Mover coluna para cima" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ columnWidths }));
  });

  it("carrega o padrão do sistema sem excluir nem salvar configurações", async () => {
    const onPreferenceActivated = vi.fn();
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "profile", found: true, updatedBy: "ZE" }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Carregar preferência de" }), {
      target: { value: "system" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Carregar padrão" }));

    await waitFor(() =>
      expect(screen.getByText(/As configurações salvas foram mantidas/)).toBeInTheDocument(),
    );
    expect(getAuditTablePreference).toHaveBeenCalledWith("layout", "system");
    expect(deleteAuditTablePreference).not.toHaveBeenCalled();
    expect(saveAuditTablePreference).not.toHaveBeenCalled();
    expect(onPreferenceActivated).toHaveBeenCalledWith(
      expect.objectContaining({ visibleColumnIds: expect.arrayContaining(["status"]) }),
      expect.objectContaining({ source: "system", found: false }),
    );
  });

  it("pede confirmação antes de sobrescrever uma preferência de perfil compartilhada", async () => {
    const onPreferenceActivated = vi.fn();
    const columnWidths = { auditNumber: 180, provider: 360 };
    getAuditTablePreference.mockResolvedValueOnce({
      source: "profile",
      found: true,
      updatedBy: "ZE",
    });
    saveAuditTablePreference.mockResolvedValue({
      targetScope: "profile",
      scopeKey: "15",
      updatedBy: "DANIEL",
      preference: {
        columnOrder: DEFAULT_AUDIT_COLUMN_ORDER,
        visibleColumnIds: ["status"],
        columnWidths,
      },
    });
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        columnWidths={columnWidths}
        origin={{ source: "system", found: false }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "profile" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar preferência" }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/alterada por ZE/);
    expect(saveAuditTablePreference).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar sobrescrita" }));
    await waitFor(() => expect(saveAuditTablePreference).toHaveBeenCalledOnce());
    expect(saveAuditTablePreference).toHaveBeenCalledWith(
      "layout",
      "profile",
      expect.objectContaining({ columnWidths }),
    );
    expect(onPreferenceActivated).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ source: "profile", updatedBy: "DANIEL", found: true }),
    );
  });

  it("cancela a sobrescrita compartilhada sem salvar nem descartar o layout exibido", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({
      source: "profile",
      found: true,
      updatedBy: "ZE",
    });
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "system", found: false }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    const visibleList = screen.getByRole("listbox", { name: "Colunas visíveis" });
    fireEvent.click(
      within(screen.getByRole("listbox", { name: "Colunas ocultas" })).getByRole("option", {
        name: "Prestador",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mostrar coluna" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "profile" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar preferência" }));

    const confirmation = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmation).getByRole("button", { name: "Cancelar" }));

    expect(saveAuditTablePreference).not.toHaveBeenCalled();
    expect(onPreferenceActivated).not.toHaveBeenCalled();
    expect(within(visibleList).getByRole("option", { name: "Prestador" })).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Preferências de colunas")).getByRole("status"),
    ).toHaveTextContent("Origem carregada: Padrão do sistema");
  });

  it("mostra erro ao salvar preferência compartilhada sem trocar o layout atual", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({
      source: "profile",
      found: true,
      updatedBy: "ZE",
    });
    saveAuditTablePreference.mockRejectedValueOnce(new Error("Falha ao salvar no Oracle."));
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "system", found: false }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "profile" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar preferência" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar sobrescrita" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao salvar no Oracle.");
    expect(saveAuditTablePreference).toHaveBeenCalledOnce();
    expect(onPreferenceActivated).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("listbox", { name: "Colunas visíveis" })).getByRole("option", {
        name: "Número",
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Preferências de colunas")).getByRole("status"),
    ).toHaveTextContent("Origem carregada: Padrão do sistema");
  });

  it("mostra erro ao excluir sem aplicar fallback nem alterar o layout atual", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({
      source: "area",
      found: true,
      updatedBy: "ZE",
    });
    deleteAuditTablePreference.mockRejectedValueOnce(new Error("Falha ao excluir no Oracle."));
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "area", found: true, updatedBy: "ZE" }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "area" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Excluir configuração" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar exclusão" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao excluir no Oracle.");
    expect(deleteAuditTablePreference).toHaveBeenCalledWith("layout", "area");
    expect(onPreferenceActivated).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("listbox", { name: "Colunas visíveis" })).getByRole("option", {
        name: "Número",
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Preferências de colunas")).getByRole("status"),
    ).toHaveTextContent("Origem carregada: Área do perfil");
  });

  it("confirma a exclusão compartilhada e aplica a preferência seguinte", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({
      source: "area",
      found: true,
      updatedBy: "ZE",
    });
    deleteAuditTablePreference.mockResolvedValue({
      removed: true,
      nextPreference: {
        source: "user",
        found: true,
        updatedBy: "DANIEL",
        preference: {
          columnOrder: ["status", "provider"],
          visibleColumnIds: ["status", "provider"],
          columnWidths: { provider: 350 },
        },
      },
    });
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "area", found: true, updatedBy: "ZE" }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "area" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Excluir configuração" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/outras pessoas/i);
    expect(deleteAuditTablePreference).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await waitFor(() => expect(deleteAuditTablePreference).toHaveBeenCalledWith("layout", "area"));
    expect(onPreferenceActivated).toHaveBeenCalledWith(
      expect.objectContaining({
        visibleColumnIds: [
          "status",
          "providerCode",
          "provider",
          "providerProtocolNumber",
          "attendanceDate",
          "beneficiaryType",
        ],
        columnWidths: { provider: 350 },
      }),
      expect.objectContaining({ source: "user", updatedBy: "DANIEL" }),
    );
  });

  it("não altera o layout quando uma origem explícita não tem configuração", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({ source: "area", found: false });
    render(
      <AuditColumnLayoutDialog
        columnOrder={DEFAULT_AUDIT_COLUMN_ORDER}
        visibleColumnIds={["status", "auditNumber"]}
        origin={{ source: "profile", found: true, updatedBy: "ZE" }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Carregar preferência de" }), {
      target: { value: "area" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Carregar preferência" }));

    expect(await screen.findByText(/configuração atual foi mantida/)).toBeInTheDocument();
    expect(onPreferenceActivated).not.toHaveBeenCalled();
    expect(deleteAuditTablePreference).not.toHaveBeenCalled();
  });
});

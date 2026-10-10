import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditMultiSortDialog from "./AuditMultiSortDialog";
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

const visibleColumnIds = ["status", "auditNumber", "provider", "beneficiary"];
const columnOrder = ["status", "auditNumber", "provider", "beneficiary"];

afterEach(cleanup);

beforeEach(() => {
  globalThis.applicationState.set("profileCode", "15");
  globalThis.applicationState.set("profileName", "Perfil Batata");
  globalThis.applicationState.set("profileRoleName", "Enfermagem");
  vi.clearAllMocks();
  getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
});

describe("AuditMultiSortDialog", () => {
  it("reduz prioridade e remove critérios antes de aplicar", () => {
    const onApply = vi.fn();
    render(
      <AuditMultiSortDialog
        visibleColumnIds={visibleColumnIds}
        columnOrder={columnOrder}
        criteria={[
          { columnId: "provider", direction: "asc" },
          { columnId: "beneficiary", direction: "desc" },
        ]}
        origin={{ source: "system", found: false }}
        onApply={onApply}
        onPreferenceActivated={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const criteria = screen.getByRole("list", { name: "Critérios de ordenação" });
    fireEvent.click(within(criteria).getByRole("button", { name: /Prestador/ }));
    fireEvent.click(screen.getByRole("button", { name: "Diminuir prioridade" }));
    expect(within(criteria).getAllByRole("button")[0]).toHaveTextContent("Beneficiário");
    fireEvent.click(screen.getByRole("button", { name: "Remover critério" }));
    expect(within(criteria).queryByRole("button", { name: /Prestador/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(onApply).toHaveBeenCalledWith({
      criteria: [{ columnId: "beneficiary", direction: "desc" }],
    });
  });
  it("oferece somente colunas visíveis, prioriza critérios e configura as direções", () => {
    const onApply = vi.fn();
    render(
      <AuditMultiSortDialog
        visibleColumnIds={visibleColumnIds}
        columnOrder={columnOrder}
        criteria={[]}
        origin={{ source: "system", found: false }}
        onApply={onApply}
        onPreferenceActivated={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const availableList = screen.getByRole("listbox", { name: "Colunas visíveis" });
    expect(screen.getByRole("button", { name: "Adicionar critério" })).toHaveTextContent("→");
    expect(screen.getByRole("button", { name: "Adicionar critério" })).not.toHaveTextContent(
      "Adicionar",
    );
    expect(within(availableList).getByRole("option", { name: "Prestador" })).toBeInTheDocument();
    expect(
      within(availableList).queryByRole("option", { name: "Grupo responsável" }),
    ).not.toBeInTheDocument();

    fireEvent.click(within(availableList).getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar critério" }));
    fireEvent.click(within(availableList).getByRole("option", { name: "Beneficiário" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar critério" }));

    const criteriaList = screen.getByRole("list", { name: "Critérios de ordenação" });
    fireEvent.click(within(criteriaList).getByRole("button", { name: /Beneficiário/ }));
    expect(screen.getByRole("button", { name: "Aumentar prioridade" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Aumentar prioridade" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Direção de Beneficiário" }), {
      target: { value: "desc" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(onApply).toHaveBeenCalledWith({
      criteria: [
        { columnId: "beneficiary", direction: "desc" },
        { columnId: "provider", direction: "asc" },
      ],
    });
  });

  it("carrega a origem e salva o modelo de múltipla ordenação no destino selecionado", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValue({
      source: "profile",
      found: false,
    });
    saveAuditTablePreference.mockResolvedValue({
      targetScope: "user",
      preference: { criteria: [{ columnId: "provider", direction: "asc" }] },
      updatedBy: "DANIEL",
    });
    render(
      <AuditMultiSortDialog
        visibleColumnIds={visibleColumnIds}
        columnOrder={columnOrder}
        criteria={[]}
        origin={{ source: "system", found: false }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    const availableList = screen.getByRole("listbox", { name: "Colunas visíveis" });
    fireEvent.click(within(availableList).getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar critério" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "user" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar preferência" }));

    await waitFor(() =>
      expect(saveAuditTablePreference).toHaveBeenCalledWith("multi_sort", "user", {
        criteria: [{ columnId: "provider", direction: "asc" }],
      }),
    );
    expect(getAuditTablePreference).toHaveBeenCalledWith("multi_sort", "user");
    expect(onPreferenceActivated).toHaveBeenCalledWith(
      { criteria: [{ columnId: "provider", direction: "asc" }] },
      expect.objectContaining({ source: "user", updatedBy: "DANIEL", found: true }),
    );
  });

  it("confirma a exclusão compartilhada e ativa a próxima ordenação disponível", async () => {
    const onPreferenceActivated = vi.fn();
    getAuditTablePreference.mockResolvedValueOnce({
      source: "profile",
      found: true,
      updatedBy: "ZE",
    });
    deleteAuditTablePreference.mockResolvedValue({
      removed: true,
      nextPreference: {
        source: "area",
        found: true,
        updatedBy: "MARIA",
        preference: { criteria: [{ columnId: "auditNumber", direction: "desc" }] },
      },
    });
    render(
      <AuditMultiSortDialog
        visibleColumnIds={visibleColumnIds}
        columnOrder={columnOrder}
        criteria={[{ columnId: "provider", direction: "asc" }]}
        origin={{ source: "profile", found: true, updatedBy: "ZE" }}
        onApply={vi.fn()}
        onPreferenceActivated={onPreferenceActivated}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Destino da preferência" }), {
      target: { value: "profile" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Excluir configuração" }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/alterada por ZE/);
    expect(deleteAuditTablePreference).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(deleteAuditTablePreference).toHaveBeenCalledWith("multi_sort", "profile"),
    );
    expect(onPreferenceActivated).toHaveBeenCalledWith(
      { criteria: [{ columnId: "auditNumber", direction: "desc" }] },
      expect.objectContaining({ source: "area", updatedBy: "MARIA", found: true }),
    );
  });
});

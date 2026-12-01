import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditTable from "../AuditTable";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../../services/audit/listing/auditSearchService";
import { getResponsibleGroups } from "../../../services/audit/workflow/responsibleGroupsService";
import { getAuditTablePreference } from "../../../services/audit/preferences/auditTablePreferencesService";
import { getAvailableAuditCriteria } from "../../../services/admin/catalogs/auditCriteriaService";

vi.mock("../../../services/audit/workflow/auditEditabilityService", () => ({
  clearStartAnalysisDecision: vi.fn().mockResolvedValue({}),
}));

vi.mock("../../../services/audit/listing/auditSearchService", () => ({
  searchAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
}));

vi.mock("../../../services/audit/workflow/responsibleGroupsService", () => ({
  getResponsibleGroups: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../../services/audit/preferences/auditTablePreferencesService", () => ({
  getAuditTablePreference: vi.fn(),
}));

vi.mock("../../../services/admin/catalogs/auditCriteriaService", () => ({
  getAvailableAuditCriteria: vi.fn(),
}));

beforeEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  searchAudits.mockResolvedValue({ audits: [] });
  searchBeneficiaries.mockResolvedValue([]);
  searchProviders.mockResolvedValue([]);
  getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
  getAvailableAuditCriteria.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  globalThis.applicationState.clear();
});

describe("AuditTable group filters", () => {
  it("filtra grupos pelas opções de papel e pesquisa pelo grupo escolhido", async () => {
    getResponsibleGroups.mockResolvedValueOnce([
      { id: 151, name: "Grupo de Gestão", role: "G" },
      { id: 152, name: "Grupo de Enfermagem", role: "E" },
      { id: 153, name: "Grupo sem papel", role: null },
    ]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    const roleFilter = screen.getByLabelText("Papel do grupo");
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Todos" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Gestão" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Enfermagem" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Médica" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Sem grupo atual" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Outros Grupos" }));
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Grupo de Gestão" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("option", { name: "Grupo sem papel" })).toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "E" } });

    expect(screen.getByRole("option", { name: "Grupo de Enfermagem" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Grupo de Gestão" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Grupo sem papel" })).not.toBeInTheDocument();

    fireEvent.change(groupFilter, { target: { value: "152" } });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: 152, group_role: "E" }),
    );
    expect(await screen.findByText("Grupo auditor:")).toBeInTheDocument();
    expect(await screen.findByText("Grupo de Enfermagem")).toBeInTheDocument();
  }, 15_000);

  it("pesquisa todos os grupos quando há papel selecionado sem grupo específico", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "G" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "G" }),
    );
  });

  it("limpa o grupo atual quando o papel selecionado muda", async () => {
    getResponsibleGroups.mockResolvedValueOnce([
      { id: 151, name: "Grupo de Gestão", role: "G" },
      { id: 152, name: "Grupo de Enfermagem", role: "E" },
    ]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Grupo de Gestão" })).toBeInTheDocument(),
    );
    fireEvent.change(groupFilter, { target: { value: "151" } });
    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "E" },
    });

    expect(groupFilter).toHaveValue("");
  });

  it("filtra auditorias sem grupo atual e desabilita o filtro de grupo", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const roleFilter = screen.getByLabelText("Papel do grupo");
    const groupFilter = screen.getByLabelText("Grupo auditor");
    fireEvent.change(roleFilter, { target: { value: "N" } });

    expect(groupFilter).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "N" }),
    );
  });

  it("filtra outros grupos e desabilita a seleção de um grupo específico", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "O" },
    });

    expect(groupFilter).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "O" }),
    );
  });
});

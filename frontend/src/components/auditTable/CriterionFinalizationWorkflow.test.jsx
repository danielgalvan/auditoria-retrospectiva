import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  executeCriterionFinalization,
  getAuditCriteria,
  previewCriterionFinalization,
} from "../../services/admin/catalogs/auditCriteriaService";
import CriterionFinalizationWorkflow from "./CriterionFinalizationWorkflow";

vi.mock("../../services/admin/catalogs/auditCriteriaService", () => ({
  executeCriterionFinalization: vi.fn(),
  getAuditCriteria: vi.fn(),
  previewCriterionFinalization: vi.fn(),
}));

const openerDescriptor = Object.getOwnPropertyDescriptor(window, "opener");

function makeAudit(auditNumber, groupNumber) {
  return {
    auditNumber,
    status: "Pendente",
    receivedDate: "10/11/2026",
    startDate: "11/11/2026",
    releaseDate: null,
    analysisDeadline: null,
    calculatedValue: "R$ 100,00",
    discountedValue: "R$ 0,00",
    releasedValue: "R$ 100,00",
    criterionType: "V",
    valueType: "C",
    groups: [{ groupNumber, groupName: `Grupo ${groupNumber}` }],
  };
}

beforeEach(() => {
  globalThis.applicationState.clear();
  globalThis.applicationState.set("profileRole", "G");
  getAuditCriteria.mockResolvedValue([
    {
      sequence: 7,
      name: "Valor calculado menor que R$ 200",
      active: true,
      validityStatus: "V",
    },
    { sequence: 8, name: "Fora da vigência", active: true, validityStatus: "F" },
  ]);
  previewCriterionFinalization.mockResolvedValue({
    auditCount: 2,
    audits: [makeAudit(1001, 61), makeAudit(1002, 62)],
  });
  executeCriterionFinalization.mockResolvedValue({
    successCount: 1,
    failureCount: 1,
    results: [
      {
        auditNumber: 1001,
        groupNumber: 61,
        groupHistorySequence: 901,
        groupName: "Grupo 61",
        success: true,
      },
      {
        auditNumber: 1001,
        groupNumber: 63,
        groupHistorySequence: 902,
        groupName: "Grupo 63",
        success: false,
        message: "Falha simulada",
      },
    ],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  globalThis.applicationState.clear();
  if (openerDescriptor) Object.defineProperty(window, "opener", openerDescriptor);
  else delete window.opener;
});

describe("CriterionFinalizationWorkflow", () => {
  it("permite selecionar auditorias, executar a seleção e notificar a janela de origem", async () => {
    const opener = { closed: false, postMessage: vi.fn() };
    Object.defineProperty(window, "opener", { configurable: true, value: opener });

    render(<CriterionFinalizationWorkflow />);

    await screen.findByRole("combobox", { name: "Critério vigente" });
    expect(
      screen.getByRole("option", { name: "Valor calculado menor que R$ 200" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Fora da vigência" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Critério vigente" }), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Consultar análises" }));

    const firstAudit = await screen.findByRole("checkbox", { name: "Selecionar auditoria 1001" });
    const secondAudit = screen.getByRole("checkbox", { name: "Selecionar auditoria 1002" });
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar todas as auditorias" }));
    expect(firstAudit).toBeChecked();
    expect(secondAudit).toBeChecked();
    fireEvent.click(secondAudit);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar finalização (1 auditoria)" }));

    await screen.findByText("Finalização concluída");
    expect(previewCriterionFinalization).toHaveBeenCalledWith("7");
    expect(executeCriterionFinalization).toHaveBeenCalledWith("7", [1001]);
    expect(screen.getByText("1 grupo(s) finalizado(s) · 1 falha(s)")).toBeInTheDocument();
    expect(screen.getByText("Falha simulada")).toBeInTheDocument();
    await waitFor(() => expect(opener.postMessage).toHaveBeenCalledOnce());
    expect(opener.postMessage).toHaveBeenCalledWith(
      { type: "audit-criteria-finalization-completed" },
      window.location.origin,
    );
  });
});

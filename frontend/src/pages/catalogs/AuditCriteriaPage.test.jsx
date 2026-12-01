import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getAuditCriteria,
  saveAuditCriterion,
  setAuditCriterionActive,
  updateAuditCriterion,
} from "../../services/admin/catalogs/auditCriteriaService";
import AuditCriteriaPage from "./AuditCriteriaPage";

vi.mock("../../services/admin/catalogs/auditCriteriaService", () => ({
  getAuditCriteria: vi.fn(),
  saveAuditCriterion: vi.fn(),
  setAuditCriterionActive: vi.fn(),
  updateAuditCriterion: vi.fn(),
}));

beforeEach(() => {
  getAuditCriteria.mockResolvedValue([]);
  saveAuditCriterion.mockResolvedValue({ sequence: 1 });
  updateAuditCriterion.mockResolvedValue({ sequence: 1 });
  setAuditCriterionActive.mockResolvedValue({ active: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditCriteriaPage", () => {
  it("carrega e exibe regras, datas e os dois estados do critério", async () => {
    getAuditCriteria.mockResolvedValueOnce([
      {
        sequence: 1,
        name: "Valor calculado",
        ruleType: "V",
        validFrom: "2026-11-01T00:00:00",
        validTo: null,
        active: true,
        validityStatus: "V",
      },
      {
        sequence: 2,
        name: "Procedimentos antigos",
        ruleType: "P",
        validFrom: "2025-01-01",
        validTo: "2025-12-31",
        active: false,
        validityStatus: "F",
      },
    ]);

    render(<AuditCriteriaPage />);

    expect(await screen.findByText("Valor calculado")).toBeInTheDocument();
    expect(screen.getByText("Faixa de valores")).toBeInTheDocument();
    expect(screen.getByText("01/11/2026 – Sem fim")).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    expect(screen.getByText("Vigente")).toBeInTheDocument();
    expect(screen.getByText("Procedimentos antigos")).toBeInTheDocument();
    expect(screen.getByText("01/01/2025 – 31/12/2025")).toBeInTheDocument();
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(screen.getByText("Fora da vigência")).toBeInTheDocument();
  });

  it("exibe estado vazio e erro quando o catálogo falha", async () => {
    getAuditCriteria.mockRejectedValueOnce(new Error("Falha ao carregar critérios."));

    render(<AuditCriteriaPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao carregar critérios.");
    expect(screen.getByText("Nenhum critério cadastrado.")).toBeInTheDocument();
  });

  it("cria um critério e atualiza a lista após salvar", async () => {
    render(<AuditCriteriaPage />);
    await screen.findByText("Nenhum critério cadastrado.");
    fireEvent.click(screen.getByRole("button", { name: "Novo critério" }));

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Regra nova" } });
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(saveAuditCriterion).toHaveBeenCalledOnce());
    expect(saveAuditCriterion).toHaveBeenCalledWith({
      name: "Regra nova",
      rule_type: "V",
      valid_from: expect.any(String),
      valid_to: null,
      value_type: "C",
      operator: "LT",
      minimum_value: 100,
      maximum_value: null,
      procedures: [],
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Critério salvo.");
    expect(getAuditCriteria).toHaveBeenCalledTimes(2);
  });

  it("edita um critério e exibe falha de salvamento no formulário", async () => {
    getAuditCriteria.mockResolvedValueOnce([
      {
        sequence: 4,
        name: "Regra existente",
        ruleType: "V",
        validFrom: "2026-01-01",
        validTo: null,
        valueType: "L",
        operator: "GT",
        minimumValue: 50,
        maximumValue: null,
        active: true,
        validityStatus: "V",
      },
    ]);
    updateAuditCriterion.mockRejectedValueOnce(new Error("Erro ao salvar."));

    render(<AuditCriteriaPage />);
    const row = (await screen.findByText("Regra existente")).closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Editar" }));
    expect(screen.getByLabelText("Tipo de valor")).toHaveValue("L");
    expect(screen.getByLabelText("Regra")).toHaveValue("GT");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Regra ajustada" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro ao salvar.");
    expect(updateAuditCriterion).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ name: "Regra ajustada", rule_type: "V" }),
    );
  });

  it("altera a situação, recarrega a lista e mostra erros da operação", async () => {
    getAuditCriteria.mockResolvedValueOnce([
      {
        sequence: 9,
        name: "Regra ativa",
        ruleType: "V",
        validFrom: "2026-01-01",
        active: true,
        validityStatus: "V",
      },
    ]);
    setAuditCriterionActive.mockRejectedValueOnce(new Error("Falha ao inativar."));

    render(<AuditCriteriaPage />);
    const row = (await screen.findByText("Regra ativa")).closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Inativar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao inativar.");
    expect(setAuditCriterionActive).toHaveBeenCalledWith(9, false);
    expect(getAuditCriteria).toHaveBeenCalledTimes(1);
  });

  it("ativa um critério inativo e recarrega o catálogo", async () => {
    getAuditCriteria.mockResolvedValueOnce([
      {
        sequence: 10,
        name: "Regra inativa",
        ruleType: "P",
        validFrom: "2026-01-01",
        active: false,
        validityStatus: "V",
      },
    ]);

    render(<AuditCriteriaPage />);
    const row = (await screen.findByText("Regra inativa")).closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Ativar" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Critério ativado.");
    expect(setAuditCriterionActive).toHaveBeenCalledWith(10, true);
    expect(getAuditCriteria).toHaveBeenCalledTimes(2);
  });
});

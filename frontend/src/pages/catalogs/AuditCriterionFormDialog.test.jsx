import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { searchAuditCriterionProcedures } from "../../services/admin/catalogs/auditCriteriaService";
import AuditCriterionFormDialog from "./AuditCriterionFormDialog";

vi.mock("../../services/admin/catalogs/auditCriteriaService", () => ({
  searchAuditCriterionProcedures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("AuditCriterionFormDialog", () => {
  it("envia uma regra de faixa inclusiva e bloqueia o fechamento enquanto salva", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <AuditCriterionFormDialog
        criterion={null}
        saving={false}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "  Faixa teste  " } });
    fireEvent.change(screen.getByLabelText("Regra"), { target: { value: "BT" } });
    fireEvent.change(screen.getByLabelText("Valor mínimo"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Valor máximo"), { target: { value: "200" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith({
      name: "Faixa teste",
      rule_type: "V",
      valid_from: expect.any(String),
      valid_to: null,
      value_type: "C",
      operator: "BT",
      minimum_value: 100,
      maximum_value: 200,
      procedures: [],
    });
  });

  it("desabilita ações e oculta fechar enquanto salva", () => {
    render(<AuditCriterionFormDialog criterion={null} saving onClose={vi.fn()} onSave={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Fechar diálogo" })).not.toBeInTheDocument();
  });

  it("pesquisa, inclui, não duplica e remove procedimentos selecionados", async () => {
    const procedure = {
      origin: "T",
      code: "10101012",
      description: "Radiografia de tórax",
      originDescription: "TUSS",
    };
    searchAuditCriterionProcedures.mockResolvedValue([procedure]);

    render(
      <AuditCriterionFormDialog
        criterion={null}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Tipo de critério"), { target: { value: "P" } });
    fireEvent.change(screen.getByLabelText("Buscar procedimento por código ou descrição"), {
      target: { value: "radiografia" },
    });

    await waitFor(() => expect(searchAuditCriterionProcedures).toHaveBeenCalledWith("radiografia"));

    const selectProcedure = async () => {
      const result = await screen.findByRole("listbox", { name: "Procedimentos encontrados" });
      fireEvent.click(within(result).getByRole("button", { name: /10101012/ }));
    };
    await selectProcedure();
    expect(screen.getAllByText(/10101012/)).toHaveLength(1);

    fireEvent.change(screen.getByLabelText("Buscar procedimento por código ou descrição"), {
      target: { value: "radiografia" },
    });
    await waitFor(() => expect(searchAuditCriterionProcedures).toHaveBeenCalledTimes(2));
    await selectProcedure();
    expect(screen.getAllByText(/10101012/)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Remover procedimento 10101012" }));
    expect(screen.queryByText(/10101012/)).not.toBeInTheDocument();
  });

  it("exibe erro retornado pela pesquisa e mantém os dados ao editar", async () => {
    searchAuditCriterionProcedures.mockRejectedValue(new Error("Falha na busca."));
    const criterion = {
      sequence: 4,
      name: "Procedimentos da regra",
      ruleType: "P",
      validFrom: "2026-01-01T00:00:00",
      validTo: null,
      procedures: [
        {
          origin: "T",
          code: "20202020",
          description: "Procedimento existente",
          originDescription: "TUSS",
        },
      ],
    };

    render(
      <AuditCriterionFormDialog
        criterion={criterion}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Editar critério de auditoria" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Procedimentos da regra");
    expect(screen.getByText(/20202020/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar procedimento por código ou descrição"), {
      target: { value: "erro busca" },
    });
    await waitFor(() => expect(searchAuditCriterionProcedures).toHaveBeenCalledWith("erro busca"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha na busca.");
  });

  it("mostra erro de validação ao salvar e permite cancelar", async () => {
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error("Preencha os campos obrigatórios."));

    render(
      <AuditCriterionFormDialog
        criterion={null}
        saving={false}
        onClose={onClose}
        onSave={onSave}
      />,
    );
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Regra" } });
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Preencha os campos obrigatórios.");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

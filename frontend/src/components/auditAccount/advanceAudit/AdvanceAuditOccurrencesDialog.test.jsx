import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdvanceAuditOccurrencesDialog from "./AdvanceAuditOccurrencesDialog";

afterEach(cleanup);

const item = {
  description: "Keytruda",
  occurrences: [
    {
      id: "1707",
      type: "G",
      code: "1602",
      description: "Material inválido",
      group: "Materiais",
      origin: "Auditoria médica",
      ruleNumber: "53",
      notes: "Conferir a apresentação.",
      externalMessage: "Item fora da cobertura.",
    },
    {
      id: "2001",
      type: "O",
      code: "AUT0042",
      description: "Tipo de atendimento incompatível",
    },
  ],
};

describe("AdvanceAuditOccurrencesDialog", () => {
  it("mostra detalhes do primeiro registro e filtra por glosa ou ocorrência", () => {
    render(<AdvanceAuditOccurrencesDialog item={item} onClose={vi.fn()} />);

    expect(
      screen.getByRole("dialog", { name: "Glosas e ocorrências do item Keytruda" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Conferir a apresentação.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mensagem externa" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filtrar glosas e ocorrências"), {
      target: { value: "occurrence" },
    });
    expect(screen.getByText("Tipo de atendimento incompatível")).toBeInTheDocument();
    expect(screen.queryByText("Material inválido")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filtrar glosas e ocorrências"), {
      target: { value: "glosa" },
    });
    expect(screen.getByText("Material inválido")).toBeInTheDocument();
    expect(screen.queryByText("Tipo de atendimento incompatível")).not.toBeInTheDocument();
  });

  it("mantém glosas e ocorrências apenas para consulta", () => {
    const onToggleOccurrence = vi.fn();
    render(
      <AdvanceAuditOccurrencesDialog
        item={item}
        onClose={vi.fn()}
        onToggleOccurrence={onToggleOccurrence}
      />,
    );

    expect(screen.queryByRole("button", { name: "Inativar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ativar" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Material inválido/ }));
    expect(onToggleOccurrence).not.toHaveBeenCalled();
  });

  it("omite os controles de situação em modo somente leitura", () => {
    render(<AdvanceAuditOccurrencesDialog item={item} isReadOnly onClose={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Inativar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ativar" })).not.toBeInTheDocument();
  });

  it("informa quando o filtro não encontra registros e permite fechar", () => {
    const onClose = vi.fn();
    render(
      <AdvanceAuditOccurrencesDialog
        item={{ description: "Item sem alertas", occurrences: [] }}
        onClose={onClose}
      />,
    );

    expect(screen.getByText("Selecione uma glosa ou ocorrência à esquerda.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filtrar glosas e ocorrências"), {
      target: { value: "glosa" },
    });
    expect(screen.getByText("Não há registros para este filtro.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

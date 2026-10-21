import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditOccurrences from "./AuditOccurrences";
import {
  getAuditOccurrenceObservation,
  getAuditOccurrences,
  glossAuditOccurrence,
  releaseAuditOccurrence,
} from "../../../services/audit/observations/auditOccurrencesService";
import { getAuditDiscountReasons } from "../../../services/audit/discounts/auditDiscountReasonsService";

vi.mock("../../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrenceObservation: vi.fn(),
  getAuditOccurrences: vi.fn(),
  glossAuditOccurrence: vi.fn(),
  releaseAuditOccurrence: vi.fn(),
}));

vi.mock("../../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: vi.fn(),
}));

const ITEM_CONTEXT = { accountNumber: 13470, procedureAccountId: "62442" };

describe("AuditOccurrences", () => {
  beforeEach(() => {
    getAuditOccurrenceObservation.mockResolvedValue({
      observation: "",
      clientDocumentation: "",
    });
    getAuditDiscountReasons.mockResolvedValue([
      { id: "11", description: "Duplicidade", opinion: "Parecer de referência" },
    ]);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("consulta somente o item selecionado e limpa as ocorrências quando ele é desmarcado", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", description: "Anterior", status: "Pendente de análise" }],
    });
    const { rerender } = render(
      <AuditOccurrences auditNumber={9885} accountNumber={99999} itemContext={ITEM_CONTEXT} />,
    );
    await screen.findByText("Anterior");
    expect(getAuditOccurrences).toHaveBeenCalledWith(9885, 13470, ITEM_CONTEXT);
    rerender(<AuditOccurrences auditNumber={9885} accountNumber={99999} itemContext={null} />);
    expect(screen.queryByText("Anterior")).not.toBeInTheDocument();
    expect(
      screen.getByText("Selecione um item para consultar glosas e ocorrências."),
    ).toBeVisible();
    expect(getAuditOccurrences).toHaveBeenCalledTimes(1);
  });

  it("não consulta ocorrências da conta quando nenhum item está selecionado", () => {
    render(<AuditOccurrences auditNumber={9885} accountNumber={13470} />);

    expect(
      screen.getByText("Selecione um item para consultar glosas e ocorrências."),
    ).toBeVisible();
    expect(getAuditOccurrences).not.toHaveBeenCalled();
  });

  it("não usa a conta selecionada como fallback para um item sem conta proprietária", () => {
    render(
      <AuditOccurrences
        auditNumber={9885}
        accountNumber={13470}
        itemContext={{ procedureAccountId: "62442" }}
      />,
    );

    expect(
      screen.getByText("Selecione um item para consultar glosas e ocorrências."),
    ).toBeVisible();
    expect(getAuditOccurrences).not.toHaveBeenCalled();
  });

  it("informa falhas de consulta e de glosa sem reportar sucesso", async () => {
    getAuditOccurrences.mockRejectedValueOnce(new Error("Consulta indisponível"));
    const { rerender } = render(
      <AuditOccurrences auditNumber={9885} accountNumber={13470} itemContext={ITEM_CONTEXT} />,
    );
    expect(await screen.findByText("Consulta indisponível")).toBeVisible();
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        { id: "81", active: false, description: "Ocorrência original", status: "Pendente" },
      ],
    });
    glossAuditOccurrence.mockRejectedValue(new Error("Glosa indisponível"));
    rerender(
      <AuditOccurrences
        auditNumber={9885}
        accountNumber={99999}
        itemContext={{ ...ITEM_CONTEXT, accountNumber: 13471 }}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Ativar" }));
    const dialog = screen.getByRole("dialog", { name: "Glosar" });
    await within(dialog).findByRole("option", { name: "Duplicidade" });
    fireEvent.change(within(dialog).getByLabelText("Motivo da glosa"), { target: { value: "11" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Glosa indisponível")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(glossAuditOccurrence).toHaveBeenCalledWith(
      9885,
      13471,
      "81",
      expect.objectContaining({ reason: "11", opinion: "Parecer de referência" }),
    );
  });

  it("permite cancelar a liberação e remove a ocorrência quando a liberação é confirmada", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        { id: "81", active: true, description: "Ocorrência ativa", status: "Analisada e Ativa" },
      ],
    });
    releaseAuditOccurrence.mockResolvedValue({ occurrences: [] });
    render(
      <AuditOccurrences
        auditNumber={9885}
        accountNumber={13470}
        transactionId={100}
        itemContext={ITEM_CONTEXT}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Inativar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(releaseAuditOccurrence).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    const dialog = screen.getByRole("dialog", { name: "Liberar Item" });
    await within(dialog).findByRole("option", { name: "Duplicidade" });
    fireEvent.change(within(dialog).getByLabelText("Motivo da liberação"), {
      target: { value: "11" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Não há glosas ou ocorrências para este item.")).toBeVisible();
    expect(releaseAuditOccurrence).toHaveBeenCalledWith(
      9885,
      13470,
      "81",
      expect.objectContaining({ reason: "11", transactionId: 100 }),
    );
  });

  it("apresenta as ocorrências e as legendas de status", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        {
          id: "81",
          active: true,
          status: "Analisada e Ativa",
          description: "Guia inválida",
          type: "Glosa",
        },
        {
          id: "82",
          active: true,
          status: "Informativa",
          description: "Regra de auditoria",
          type: "Ocorrência",
        },
      ],
    });

    const { container } = render(
      <AuditOccurrences auditNumber={1726} accountNumber={1992} itemContext={ITEM_CONTEXT} />,
    );

    await waitFor(() => expect(screen.getByText("Guia inválida")).toBeInTheDocument());
    expect(screen.getByText("Regra de auditoria")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Glosas e ocorrências.*2/ })).toBeInTheDocument();
    expect(screen.getByText("Glosa")).toHaveClass("is-glosa");
    expect(screen.getByText("Ocorrência")).toHaveClass("is-occurrence");
    expect(container.querySelector(".pending-issues-activity")).not.toBeInTheDocument();
    expect(screen.getByTitle("Analisada e Ativa")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));
    expect(screen.getByText("Status da glosa ou ocorrência")).toBeInTheDocument();
    expect(screen.getByText("Pendente de análise")).toBeInTheDocument();
    expect(screen.queryByText("Situação da ocorrência")).not.toBeInTheDocument();
    expect(screen.queryByText("Ocorrência ativa")).not.toBeInTheDocument();
  });

  it("mostra os detalhes do registro selecionado no painel ao lado da lista", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        {
          id: "81",
          active: true,
          status: "Analisada e Ativa",
          description: "Acomodação não autorizada",
          type: "Glosa",
          code: "1401",
        },
        {
          id: "82",
          active: false,
          status: "Pendente",
          description: "Acomodação não autorizada",
          type: "Glosa",
          code: "1909",
        },
      ],
    });
    getAuditOccurrenceObservation.mockImplementation(async (_audit, _account, occurrenceId) =>
      occurrenceId === "81"
        ? { observation: "Observação da glosa", clientDocumentation: "Documento da primeira" }
        : { observation: "Observação da ocorrência", clientDocumentation: "Documento da segunda" },
    );

    render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        itemContext={ITEM_CONTEXT}
        showDetailsPanel
      />,
    );

    expect(await screen.findByText("Observação da glosa")).toBeVisible();
    expect(screen.getByText("Documento da primeira")).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Selecionar Glosa: 1909 - Acomodação não autorizada",
      }),
    );

    expect(await screen.findByText("Observação da ocorrência")).toBeVisible();
    expect(screen.getByText("Documento da segunda")).toBeVisible();
    expect(getAuditOccurrenceObservation).toHaveBeenLastCalledWith(1726, 13470, "82", ITEM_CONTEXT);
    expect(screen.getByText("1401")).toBeVisible();
    expect(screen.getByText("1909")).toBeVisible();
  });

  it("mostra o carregamento sem exibir zero ocorrências antes da resposta", async () => {
    let resolveOccurrences;
    getAuditOccurrences.mockReturnValue(
      new Promise((resolve) => {
        resolveOccurrences = resolve;
      }),
    );

    render(<AuditOccurrences auditNumber={1726} accountNumber={1992} itemContext={ITEM_CONTEXT} />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando glosas e ocorrências...");
    expect(screen.getByRole("heading", { name: /Glosas e ocorrências$/ })).toBeInTheDocument();
    expect(
      screen.queryByText("Não há glosas ou ocorrências para este item."),
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveOccurrences({
        occurrences: [{ status: "Pendente", description: "Guia inválida" }],
      });
    });

    expect(
      screen.getByRole("heading", { name: /Glosas e ocorrências \(1\)$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Guia inválida")).toBeInTheDocument();
  });

  it("recarrega as ocorrências no contexto do item selecionado", async () => {
    getAuditOccurrences.mockResolvedValue({ occurrences: [] });

    render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{
          accountNumber: 1992,
          procedureAccountId: "62442",
          procedureParticipantId: "990",
        }}
      />,
    );

    await waitFor(() =>
      expect(getAuditOccurrences).toHaveBeenCalledWith(1726, 1992, {
        accountNumber: 1992,
        procedureAccountId: "62442",
        procedureParticipantId: "990",
      }),
    );
  });

  it("sinaliza a troca de item e não mantém ocorrências do contexto anterior", async () => {
    let resolveNextContext;
    getAuditOccurrences
      .mockResolvedValueOnce({
        occurrences: [{ status: "Pendente", description: "Ocorrência do item anterior" }],
      })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveNextContext = resolve;
        }),
      );

    const { rerender } = render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{ accountNumber: 1992, procedureAccountId: "62442" }}
      />,
    );

    expect(await screen.findByText("Ocorrência do item anterior")).toBeInTheDocument();
    rerender(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{ accountNumber: 1993, procedureAccountId: "62443" }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Carregando glosas e ocorrências...");
    expect(screen.queryByText("Ocorrência do item anterior")).not.toBeInTheDocument();

    await act(async () => {
      resolveNextContext({
        occurrences: [{ status: "Pendente", description: "Ocorrência do novo item" }],
      });
    });

    expect(await screen.findByText("Ocorrência do novo item")).toBeInTheDocument();
  });

  it("abre a confirmação de liberação para ocorrência ativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: true, status: "Pendente", description: "Ocorrência" }],
    });
    render(<AuditOccurrences auditNumber={1726} accountNumber={1992} itemContext={ITEM_CONTEXT} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Inativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    expect(screen.getByRole("dialog", { name: "Liberar Item" })).toBeInTheDocument();
  });

  it("abre a confirmação de ativação para ocorrência inativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: false, status: "Pendente", description: "Ocorrência" }],
    });

    render(<AuditOccurrences auditNumber={1726} accountNumber={1992} itemContext={ITEM_CONTEXT} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Ativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Ativar" }));

    expect(screen.getByRole("dialog", { name: "Glosar" })).toBeInTheDocument();
  });

  it("glosa ocorrência inativa com motivo, parecer e contexto do item", async () => {
    const itemContext = {
      accountNumber: 1992,
      procedureAccountId: "62442",
      procedureParticipantId: "990",
    };
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: false, status: "Pendente", description: "Ocorrência" }],
    });
    glossAuditOccurrence.mockResolvedValue({
      occurrences: [
        { id: "81", active: true, status: "Analisada e Ativa", description: "Glosada" },
      ],
    });

    render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        transactionId={3104}
        itemContext={itemContext}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Ativar" }));
    const dialog = screen.getByRole("dialog", { name: "Glosar" });
    await within(dialog).findByRole("option", { name: "Duplicidade" });
    fireEvent.change(within(dialog).getByLabelText("Motivo da glosa"), {
      target: { value: "11" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    await waitFor(() =>
      expect(glossAuditOccurrence).toHaveBeenCalledWith(1726, 1992, "81", {
        reason: "11",
        opinion: "Parecer de referência",
        itemContext,
      }),
    );
    expect(await screen.findByText("Glosada")).toBeInTheDocument();
  });

  it("libera ocorrência ativa e mostra erro quando a operação falha", async () => {
    releaseAuditOccurrence.mockRejectedValue(new Error("Não foi possível liberar a ocorrência."));
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        { id: "82", active: true, status: "Pendente", description: "Ocorrência ativa" },
      ],
    });

    render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        transactionId={3104}
        itemContext={{ accountNumber: 1992, procedureAccountId: "62443" }}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Inativar" }));
    const dialog = screen.getByRole("dialog", { name: "Liberar Item" });
    await within(dialog).findByRole("option", { name: "Duplicidade" });
    fireEvent.change(within(dialog).getByLabelText("Motivo da liberação"), {
      target: { value: "11" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("Não foi possível liberar a ocorrência.")).toBeInTheDocument();
    expect(releaseAuditOccurrence).toHaveBeenCalledWith(1726, 1992, "82", {
      reason: "11",
      opinion: "Parecer de referência",
      transactionId: 3104,
      itemContext: { accountNumber: 1992, procedureAccountId: "62443" },
    });
  });

  it("bloqueia a ação de ocorrência em modo somente leitura", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        { id: "83", active: false, status: "Pendente", description: "Somente leitura" },
      ],
    });

    render(
      <AuditOccurrences
        auditNumber={1726}
        accountNumber={1992}
        itemContext={ITEM_CONTEXT}
        isReadOnly
      />,
    );

    expect(await screen.findByRole("button", { name: "Ativar" })).toBeDisabled();
    expect(getAuditDiscountReasons).not.toHaveBeenCalled();
  });
});

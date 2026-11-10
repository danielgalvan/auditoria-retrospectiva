import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";
import AdvanceAuditDecisionDialog from "./AdvanceAuditDecisionDialog";

afterEach(cleanup);

function renderDialog(props, mode = "released") {
  return render(
    <InterfaceConfigurationContext.Provider value={{ discountQuantityInput: mode }}>
      <AdvanceAuditDecisionDialog
        item={{
          id: "45",
          code: "90537041",
          description: "Keytruda",
          requestedQuantity: 4,
          authorizedQuantity: 1,
          releasedAt: "2026-10-20T13:00:00",
        }}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        {...props}
      />
    </InterfaceConfigurationContext.Provider>,
  );
}

describe("AdvanceAuditDecisionDialog", () => {
  it("inicia com a quantidade autorizada e envia a justificativa no modo de liberação", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    renderDialog({ onConfirm, onClose });

    expect(screen.getByRole("dialog", { name: "Liberar item da guia" })).toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade liberada")).toHaveValue(1);
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("3");
    expect(screen.getByLabelText("Quantidade autorizada")).toHaveValue("1");
    expect(screen.getByRole("button", { name: "Confirmar liberação" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Justificativa (obrigatória)"), {
      target: { value: "Documentação validada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar liberação" }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith({
        notes: "Documentação validada",
        authorizedQuantity: 1,
        glosaSequences: [],
      }),
    );
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("interpreta a entrada como quantidade glosada quando a configuração exige isso", () => {
    renderDialog({}, "discounted");

    expect(screen.getByRole("dialog", { name: "Glosar item da guia" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Quantidade glosada" })).toHaveValue(3);
    expect(screen.getByLabelText("Quantidade autorizada")).toHaveValue("1");
  });

  it("alterna para glosa total e limpa a justificativa quando o tipo de decisão muda", () => {
    renderDialog({}, "released");
    const notes = screen.getByLabelText("Justificativa (obrigatória)");
    fireEvent.change(notes, { target: { value: "Liberação parcial" } });

    fireEvent.change(screen.getByRole("spinbutton", { name: "Quantidade liberada" }), {
      target: { value: "0" },
    });

    expect(screen.getByRole("dialog", { name: "Glosar item da guia" })).toBeInTheDocument();
    expect(notes).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: "Glosar o item por completo" })).toBeChecked();
  });

  it("valida a quantidade fora do intervalo e impede o envio", () => {
    const onConfirm = vi.fn();
    renderDialog({ onConfirm });
    fireEvent.change(screen.getByLabelText("Justificativa (obrigatória)"), {
      target: { value: "Justificativa" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Quantidade liberada" }), {
      target: { value: "5" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent("deve estar entre zero");
    expect(screen.getByRole("button", { name: "Confirmar liberação" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar liberação" }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("mantém a caixa aberta e mostra a falha retornada ao salvar", async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn().mockRejectedValue(new Error("Tasy indisponível"));
    renderDialog({ onConfirm, onClose });
    fireEvent.change(screen.getByLabelText("Justificativa (obrigatória)"), {
      target: { value: "Revisado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar liberação" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Tasy indisponível");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("desabilita o envio durante a gravação e não tenta confirmar", () => {
    const onConfirm = vi.fn();
    renderDialog({ onConfirm, isSaving: true });

    expect(screen.getByRole("button", { name: "Salvando decisão" })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

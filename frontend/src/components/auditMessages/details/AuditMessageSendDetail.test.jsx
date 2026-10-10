import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAuditMessageSend,
  updateAuditMessageSend,
} from "../../../services/messages/audit/auditMessageSendService";
import AuditMessageSendDetail from "./AuditMessageSendDetail";

const serviceMocks = vi.hoisted(() => ({
  createAuditMessageSend: vi.fn(),
  updateAuditMessageSend: vi.fn(),
}));

vi.mock("../../../services/messages/audit/auditMessageSendService", () => ({
  createAuditMessageSend: serviceMocks.createAuditMessageSend,
  updateAuditMessageSend: serviceMocks.updateAuditMessageSend,
}));
vi.mock("../hooks/useAuditMessageCatalogs", () => ({
  useAuditMessageCatalogs: () => ({ auditorTypes: [], councilUfs: [] }),
}));

const draft = {
  sequence: null,
  account_number: "0012530",
  origin_auditor_code: "00045",
  origin_auditor: "Auditor de origem",
  message: "Rascunho inicial",
};

function renderDetail(message, callbacks = {}) {
  const props = { onClose: vi.fn(), onSaved: vi.fn(), ...callbacks };
  render(<AuditMessageSendDetail auditNumber="9741" message={message} {...props} />);
  return props;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditMessageSendDetail", () => {
  it("cria envio convertendo as referências numéricas e fecha após salvar", async () => {
    const saved = { sequence: 1200 };
    createAuditMessageSend.mockResolvedValue(saved);
    const callbacks = renderDetail(draft);

    fireEvent.change(screen.getByLabelText("Mensagem auditoria"), {
      target: { value: "Texto novo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(createAuditMessageSend).toHaveBeenCalledWith(
        "9741",
        expect.objectContaining({
          account_number: 12530,
          origin_auditor_code: 45,
          message: "Texto novo",
        }),
      ),
    );
    expect(callbacks.onSaved).toHaveBeenCalledWith(saved);
    expect(callbacks.onClose).toHaveBeenCalledOnce();
  });

  it("atualiza a sequência existente em vez de criar outro envio", async () => {
    const saved = { sequence: 1102, updated: true };
    updateAuditMessageSend.mockResolvedValue(saved);
    const callbacks = renderDetail({ ...draft, sequence: 1102 });

    fireEvent.change(screen.getByLabelText("Mensagem auditoria"), {
      target: { value: "Rascunho corrigido" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(updateAuditMessageSend).toHaveBeenCalledWith(
        "9741",
        1102,
        expect.objectContaining({ message: "Rascunho corrigido", account_number: 12530 }),
      ),
    );
    expect(createAuditMessageSend).not.toHaveBeenCalled();
    expect(callbacks.onSaved).toHaveBeenCalledWith(saved);
    expect(callbacks.onClose).toHaveBeenCalledOnce();
  });

  it("mantém o formulário aberto e informa falha ao salvar", async () => {
    createAuditMessageSend.mockRejectedValue(new Error("Serviço indisponível"));
    const callbacks = renderDetail(draft);

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Serviço indisponível");
    expect(screen.getByLabelText("Mensagem auditoria")).toHaveValue("Rascunho inicial");
    expect(callbacks.onSaved).not.toHaveBeenCalled();
    expect(callbacks.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });
});

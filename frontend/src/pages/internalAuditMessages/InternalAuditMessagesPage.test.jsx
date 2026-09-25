import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import {
  cancelInternalAuditMessage,
  createInternalAuditMessage,
  deleteInternalAuditMessage,
  getInternalAuditMessages,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/internalAuditMessagesService";
import InternalAuditMessagesPage from "./InternalAuditMessagesPage";

vi.mock("../../services/internalAuditMessagesService", () => ({
  cancelInternalAuditMessage: vi.fn(),
  createInternalAuditMessage: vi.fn(),
  deleteInternalAuditMessage: vi.fn(),
  getInternalAuditMessages: vi.fn(),
  releaseInternalAuditMessage: vi.fn(),
  replaceInternalAuditMessage: vi.fn(),
  updateInternalAuditMessage: vi.fn(),
}));

vi.mock("../../hooks/useAuditEditability", () => ({
  useAuditEditability: () => ({ isReadOnly: false }),
}));

const draftMessage = {
  sequence: 81,
  message: "Rascunho da auditoria",
  author: "Daniel",
  createdAt: "2026-09-25T10:00:00Z",
  released: false,
  cancelled: false,
  superseded: false,
  canEdit: true,
  canRelease: true,
  canDelete: true,
  canCancel: false,
};

const releasedMessage = {
  ...draftMessage,
  sequence: 82,
  message: "Mensagem liberada",
  released: true,
  canRelease: false,
  canDelete: false,
  canCancel: true,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/audits/9741/internal-messages"]}>
      <Routes>
        <Route
          path="/audits/:auditNumber/internal-messages"
          element={<InternalAuditMessagesPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

async function selectMessage(messageText) {
  const row = (await screen.findByText(messageText)).closest("tr");
  fireEvent.click(row);
}

beforeEach(() => {
  vi.clearAllMocks();
  getInternalAuditMessages.mockResolvedValue([]);
  createInternalAuditMessage.mockResolvedValue({ sequence: 82 });
  updateInternalAuditMessage.mockResolvedValue({ updated: true });
  releaseInternalAuditMessage.mockResolvedValue({ released: true });
  replaceInternalAuditMessage.mockResolvedValue({ sequence: 82 });
  deleteInternalAuditMessage.mockResolvedValue({ deleted: true });
  cancelInternalAuditMessage.mockResolvedValue({ cancelled: true });
});

afterEach(() => cleanup());

describe("InternalAuditMessagesPage", () => {
  it("cria uma mensagem nova e atualiza a listagem", async () => {
    getInternalAuditMessages.mockResolvedValueOnce([]).mockResolvedValueOnce([draftMessage]);
    renderPage();

    await screen.findByText("Nenhuma mensagem encontrada.");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "Nova mensagem" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(createInternalAuditMessage).toHaveBeenCalledWith("9741", "Nova mensagem"),
    );
    expect(await screen.findByText("Rascunho da auditoria")).toBeInTheDocument();
  });

  it("atualiza uma mensagem que ainda é rascunho", async () => {
    getInternalAuditMessages.mockResolvedValue([draftMessage]);
    renderPage();
    await selectMessage(draftMessage.message);

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "Rascunho atualizado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(updateInternalAuditMessage).toHaveBeenCalledWith("9741", 81, "Rascunho atualizado"),
    );
    expect(replaceInternalAuditMessage).not.toHaveBeenCalled();
  });

  it("substitui uma mensagem liberada e seleciona a nova versão", async () => {
    const replacement = { ...draftMessage, sequence: 83, message: "Nova versão" };
    replaceInternalAuditMessage.mockResolvedValueOnce({ sequence: replacement.sequence });
    getInternalAuditMessages
      .mockResolvedValueOnce([releasedMessage])
      .mockResolvedValueOnce([releasedMessage, replacement]);
    renderPage();
    await selectMessage(releasedMessage.message);

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.getByRole("heading", { name: "Criar nova versão" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "Texto corrigido" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar como rascunho" }));

    await waitFor(() =>
      expect(replaceInternalAuditMessage).toHaveBeenCalledWith("9741", 82, "Texto corrigido"),
    );
    await waitFor(() =>
      expect(document.getElementById("internal-audit-message-83")).toHaveClass("is-selected"),
    );
  });

  it("libera e cancela mensagens usando a sequência selecionada e confirmação", async () => {
    getInternalAuditMessages.mockResolvedValue([draftMessage, releasedMessage]);
    renderPage();
    await selectMessage(draftMessage.message);
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));
    await waitFor(() => expect(releaseInternalAuditMessage).toHaveBeenCalledWith("9741", 81));

    await selectMessage(releasedMessage.message);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("dialog", { name: "Cancelar mensagem" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    await waitFor(() => expect(cancelInternalAuditMessage).toHaveBeenCalledWith("9741", 82));
    expect(screen.queryByRole("dialog", { name: "Cancelar mensagem" })).not.toBeInTheDocument();
  });

  it("mantém a confirmação de exclusão aberta e mostra o erro quando a operação falha", async () => {
    getInternalAuditMessages.mockResolvedValue([draftMessage]);
    deleteInternalAuditMessage.mockRejectedValueOnce(new Error("Não foi possível excluir."));
    renderPage();
    await selectMessage(draftMessage.message);

    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(screen.getByRole("dialog", { name: "Excluir mensagem" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Excluir" }).at(-1));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível excluir.");
    expect(screen.getByRole("dialog", { name: "Excluir mensagem" })).toBeInTheDocument();
    expect(deleteInternalAuditMessage).toHaveBeenCalledWith("9741", 81);
  });
});

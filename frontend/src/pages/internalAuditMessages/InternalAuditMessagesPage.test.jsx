import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import {
  cancelInternalAuditMessage,
  confirmInternalAuditMessageRead,
  createInternalAuditMessage,
  getInternalAuditMessageGroups,
  getInternalAuditMessages,
  getInternalAuditMessageRecipients,
  getInternalAuditMessageUsers,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/messages/internal/internalAuditMessagesService";
import InternalAuditMessagesPage from "./InternalAuditMessagesPage";

vi.mock("../../services/messages/internal/internalAuditMessagesService", () => ({
  cancelInternalAuditMessage: vi.fn(),
  confirmInternalAuditMessageRead: vi.fn(),
  createInternalAuditMessage: vi.fn(),
  getInternalAuditMessageGroups: vi.fn(),
  getInternalAuditMessages: vi.fn(),
  getInternalAuditMessageRecipients: vi.fn(),
  getInternalAuditMessageUsers: vi.fn(),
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
  canEdit: true,
  canRelease: true,
  canCancel: false,
};

const releasedMessage = {
  ...draftMessage,
  sequence: 82,
  message: "Mensagem liberada",
  released: true,
  canRelease: false,
  canCancel: true,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/analyses/9741/internal-messages"]}>
      <Routes>
        <Route
          path="/analyses/:analysisSequence/internal-messages"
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
  getInternalAuditMessageGroups.mockResolvedValue([
    { id: 61, name: "Grupo técnico" },
    { id: 72, name: "Grupo médico" },
  ]);
  getInternalAuditMessageUsers.mockResolvedValue([
    { username: "T3590", displayName: "Daniel Galvan" },
    { username: "T2222", displayName: "Auditor Dois" },
  ]);
  createInternalAuditMessage.mockResolvedValue({ sequence: 82 });
  updateInternalAuditMessage.mockResolvedValue({ updated: true });
  releaseInternalAuditMessage.mockResolvedValue({ released: true });
  replaceInternalAuditMessage.mockResolvedValue({ sequence: 82 });
  cancelInternalAuditMessage.mockResolvedValue({ cancelled: true });
  confirmInternalAuditMessageRead.mockResolvedValue({ read: true });
  getInternalAuditMessageRecipients.mockResolvedValue([]);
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

  it("distingue mensagem cancelada de mensagem substituída nas legendas", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Mostrar legendas" }));

    expect(screen.getByText("Cancelada")).toBeInTheDocument();
    expect(screen.getByText("Substituída")).toBeInTheDocument();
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
    fireEvent.click(await screen.findByRole("button", { name: "Liberar mensagem" }));
    await waitFor(() =>
      expect(releaseInternalAuditMessage).toHaveBeenCalledWith("9741", 81, {
        recipientType: "all",
        groupId: null,
        username: null,
      }),
    );

    await selectMessage(releasedMessage.message);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("dialog", { name: "Cancelar mensagem" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    await waitFor(() => expect(cancelInternalAuditMessage).toHaveBeenCalledWith("9741", 82));
    expect(screen.queryByRole("dialog", { name: "Cancelar mensagem" })).not.toBeInTheDocument();
  });

  it("libera rascunho somente para os usuários do grupo selecionado", async () => {
    getInternalAuditMessages.mockResolvedValue([draftMessage]);
    renderPage();
    await selectMessage(draftMessage.message);
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));

    expect(await screen.findByRole("dialog", { name: "Liberar mensagem" })).toBeInTheDocument();
    expect(getInternalAuditMessageGroups).toHaveBeenCalledWith("9741");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Um grupo específico" })).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText("Destinatários"), {
      target: { value: "group" },
    });
    fireEvent.change(screen.getByLabelText("Grupo"), { target: { value: "61" } });
    fireEvent.click(screen.getByRole("button", { name: "Liberar mensagem" }));

    await waitFor(() =>
      expect(releaseInternalAuditMessage).toHaveBeenCalledWith("9741", 81, {
        recipientType: "group",
        groupId: 61,
        username: null,
      }),
    );
  });

  it("libera rascunho somente para o usuário elegível selecionado", async () => {
    getInternalAuditMessages.mockResolvedValue([draftMessage]);
    renderPage();
    await selectMessage(draftMessage.message);
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));

    expect(await screen.findByRole("dialog", { name: "Liberar mensagem" })).toBeInTheDocument();
    expect(getInternalAuditMessageUsers).toHaveBeenCalledWith("9741");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Um usuário específico" })).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText("Destinatários"), {
      target: { value: "user" },
    });
    fireEvent.change(screen.getByLabelText("Usuário"), { target: { value: "T2222" } });
    fireEvent.click(screen.getByRole("button", { name: "Liberar mensagem" }));

    await waitFor(() =>
      expect(releaseInternalAuditMessage).toHaveBeenCalledWith("9741", 81, {
        recipientType: "user",
        groupId: null,
        username: "T2222",
      }),
    );
  });

  it("permite ao destinatário confirmar a leitura da mensagem", async () => {
    const recipientMessage = {
      ...releasedMessage,
      canConfirmRead: true,
      canViewRecipients: false,
      isRecipient: true,
    };
    const readMessage = {
      ...recipientMessage,
      canConfirmRead: false,
      readAt: "2026-10-01T12:00:00Z",
    };
    getInternalAuditMessages
      .mockResolvedValueOnce([recipientMessage])
      .mockResolvedValueOnce([readMessage]);
    renderPage();
    await selectMessage(recipientMessage.message);

    fireEvent.click(screen.getByRole("button", { name: "Ver" }));
    expect(screen.getByRole("heading", { name: "Visualizar mensagem" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar leitura" }));

    await waitFor(() => expect(confirmInternalAuditMessageRead).toHaveBeenCalledWith("9741", 82));
    expect(await screen.findByRole("heading", { name: "Mensagens" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Visualizar mensagem" })).not.toBeInTheDocument();
    expect(await screen.findByText("Confirmada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar leitura" })).toBeNull();
  });

  it("mostra ao autor os destinatários e suas confirmações individuais", async () => {
    const ownReleasedMessage = {
      ...releasedMessage,
      author: "Daniel",
      canViewRecipients: true,
    };
    getInternalAuditMessages.mockResolvedValue([ownReleasedMessage]);
    getInternalAuditMessageRecipients.mockResolvedValue([
      {
        type: "user",
        id: "auditor1",
        username: "auditor1",
        displayName: "Auditor Um",
        readAt: null,
      },
      {
        type: "user",
        id: "auditor2",
        username: "auditor2",
        displayName: "Auditor Dois",
        readAt: "2026-09-25T10:10:00Z",
      },
      {
        type: "group",
        id: "61",
        username: null,
        displayName: "Grupo Enfermagem",
        readAt: "2026-09-25T10:12:00Z",
        readBy: "Auditor Um",
      },
    ]);
    renderPage();
    await selectMessage(ownReleasedMessage.message);

    fireEvent.click(screen.getByRole("button", { name: "Destinatários" }));

    expect(
      await screen.findByRole("dialog", { name: "Destinatários e leituras" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Auditor Um")).toBeInTheDocument();
    expect(screen.getByText("Pendente")).toBeInTheDocument();
    expect(screen.getByText(/Auditor Dois/)).toBeInTheDocument();
    expect(screen.getByText(/Lida em/)).toBeInTheDocument();
    expect(screen.getByText("Grupo: Grupo Enfermagem")).toBeInTheDocument();
    expect(screen.getByText(/Lida por Auditor Um em/)).toBeInTheDocument();
    expect(getInternalAuditMessageRecipients).toHaveBeenCalledWith("9741", 82);
  });
});

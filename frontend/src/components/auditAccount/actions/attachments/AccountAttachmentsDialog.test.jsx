import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAccountAttachmentContent,
  getAccountAttachments,
  getAuditAttachmentContent,
  getAuditAttachments,
} from "../../../../services/attachments/auditAttachmentsService";
import { renewTasySession } from "../../../../services/auth/authService";
import AccountAttachmentsDialog from "./AccountAttachmentsDialog";

vi.mock("../../../../services/attachments/auditAttachmentsService", () => ({
  addAuditAttachment: vi.fn(),
  deleteAuditAttachment: vi.fn(),
  getAccountAttachmentContent: vi.fn(),
  getAccountAttachmentDownloadUrl: vi.fn(
    (audit, sequence) => `/audits/${audit}/account-attachments/${sequence}/download`,
  ),
  getAccountAttachments: vi.fn(),
  getAuditAttachmentContent: vi.fn(),
  getAuditAttachmentDownloadUrl: vi.fn(
    (audit, sequence) => `/audits/${audit}/attachments/${sequence}/download`,
  ),
  getAuditAttachments: vi.fn(),
}));

vi.mock("../../../../services/auth/authService", () => ({
  renewTasySession: vi.fn(),
}));

vi.mock("./PdfAttachmentViewer", () => ({
  default: () => <div>Prévia PDF simulada</div>,
}));

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function renderDialog(overrides = {}) {
  return render(<AccountAttachmentsDialog auditNumber={9885} onClose={vi.fn()} {...overrides} />);
}

describe("AccountAttachmentsDialog", () => {
  it("lists attachments, strips times, and provides download for non-preview formats", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "relatorio.docx", attachedAt: "05/10/2026 00:00", hasFile: true },
      { sequence: 43, fileName: "sem arquivo", attachedAt: "", hasFile: false },
    ]);
    renderDialog();

    expect(await screen.findByText("Anexos (2)")).toBeVisible();
    expect(screen.getByText("05/10/2026")).toBeVisible();
    expect(screen.getByRole("link", { name: "Baixar relatorio.docx" })).toHaveAttribute(
      "href",
      "/audits/9885/attachments/44/download",
    );
    expect(screen.getByText("Sem arquivo no storage")).toBeVisible();
    expect(screen.getByText("Prévia indisponível para este formato")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Visualizar relatorio.docx" })).toBeNull();
  });

  it("loads account attachments on demand and keeps the account tab read-only", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn().mockReturnValue("blob:account-pdf"),
      revokeObjectURL: vi.fn(),
    });
    getAuditAttachments.mockResolvedValueOnce([]);
    getAccountAttachments.mockResolvedValueOnce([
      {
        sequence: 80,
        fileName: "conta.pdf",
        attachedAt: "05/10/2026 16:30",
        accountNumber: 13470,
        hasFile: true,
      },
      {
        sequence: 81,
        fileName: "documento.docx",
        attachedAt: "04/10/2026",
        accountNumber: 13525,
        hasFile: true,
      },
    ]);
    getAccountAttachmentContent.mockResolvedValue(new Blob(["pdf"], { type: "application/pdf" }));
    renderDialog({ standalone: true });

    expect(screen.queryByRole("button", { name: "Fechar anexos" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
    expect(await screen.findByText("Nenhum anexo encontrado para esta análise.")).toBeVisible();
    expect(getAccountAttachments).not.toHaveBeenCalled();
    getAuditAttachments.mockResolvedValue([]);

    fireEvent.click(screen.getByRole("tab", { name: "Anexos da conta" }));
    expect(
      await screen.findByRole("button", { name: "Selecionar anexo conta.pdf" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Anexos da conta" }), {
      key: "ArrowRight",
    });
    const analysisTab = screen.getByRole("tab", { name: "Anexos da análise" });
    expect(analysisTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(analysisTab);
    fireEvent.keyDown(analysisTab, { key: "End" });
    const accountTab = screen.getByRole("tab", { name: "Anexos da conta" });
    expect(accountTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(accountTab);

    const accountAttachment = screen
      .getByRole("button", { name: "Selecionar anexo conta.pdf" })
      .closest("article");
    expect(accountAttachment).toHaveTextContent(/05\/10\/2026.*Conta 13470/);
    expect(within(accountAttachment).queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Adicionar" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Excluir anexo conta.pdf" }),
    ).not.toBeInTheDocument();

    expect(await screen.findByText("Prévia PDF simulada")).toBeVisible();
    expect(getAccountAttachmentContent).toHaveBeenCalledWith(9885, 80);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar anexo documento.docx" }));
    expect(await screen.findByRole("link", { name: "Baixar documento.docx" })).toHaveAttribute(
      "href",
      "/audits/9885/account-attachments/81/download",
    );
  });

  it("reports a failed Tasy session renewal in the preview", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 47, fileName: "expirado.png", hasFile: true },
    ]);
    const unauthorized = new Error("A sessão do Tasy expirou.");
    unauthorized.status = 401;
    getAuditAttachmentContent.mockRejectedValueOnce(unauthorized);
    renewTasySession.mockRejectedValueOnce(new Error("Falha ao renovar a sessão"));
    renderDialog();

    fireEvent.click(await screen.findByRole("button", { name: "Tentar renovar sessão" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao renovar a sessão");
  });

  it("previews images and PDFs, and reports preview errors", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn().mockReturnValueOnce("blob:image").mockReturnValueOnce("blob:pdf"),
      revokeObjectURL: vi.fn(),
    });
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "foto.png", hasFile: true },
      { sequence: 45, fileName: "documento.pdf", hasFile: true },
      { sequence: 46, fileName: "erro.png", hasFile: true },
    ]);
    getAuditAttachmentContent
      .mockResolvedValueOnce(new Blob(["image"], { type: "image/png" }))
      .mockResolvedValueOnce(new Blob(["pdf"], { type: "application/pdf" }))
      .mockRejectedValueOnce(new Error("Falha ao abrir arquivo"));
    renderDialog();

    expect(await screen.findByRole("img", { name: "foto.png" })).toHaveAttribute(
      "src",
      "blob:image",
    );
    expect(screen.getByRole("link", { name: "Baixar foto.png" })).toHaveAttribute(
      "download",
      "foto.png",
    );

    fireEvent.click(screen.getByRole("button", { name: "Selecionar anexo documento.pdf" }));
    expect(await screen.findByText("Prévia PDF simulada")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Selecionar anexo erro.png" }));
    expect(await screen.findByText("Falha ao abrir arquivo")).toBeVisible();
  });

  it("renews the Tasy session without asking for a password and retries the preview", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn().mockReturnValue("blob:foto"),
      revokeObjectURL: vi.fn(),
    });
    const unauthorized = new Error("A sessão do Tasy expirou.");
    unauthorized.status = 401;
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "foto.png", hasFile: true },
    ]);
    getAuditAttachmentContent
      .mockRejectedValueOnce(unauthorized)
      .mockResolvedValueOnce(new Blob(["image"], { type: "image/png" }));
    renewTasySession.mockResolvedValueOnce({ renewed: true });
    renderDialog();

    fireEvent.click(await screen.findByRole("button", { name: "Tentar renovar sessão" }));

    expect(renewTasySession).toHaveBeenCalledOnce();
    expect(renewTasySession).toHaveBeenCalledWith();
    expect(await screen.findByRole("img", { name: "foto.png" })).toHaveAttribute(
      "src",
      "blob:foto",
    );
  });

  it("adds a selected file and confirms a delete", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "antigo.png", attachedAt: "05/10/2026", hasFile: true },
    ]);
    getAuditAttachmentContent.mockResolvedValue(new Blob(["image"], { type: "image/png" }));
    addAuditAttachment.mockResolvedValueOnce({
      sequence: 45,
      fileName: "novo.png",
      attachedAt: "06/10/2026",
      hasFile: true,
    });
    deleteAuditAttachment.mockResolvedValueOnce({ deleted: true });
    renderDialog();

    await screen.findByText("Anexos (1)");
    const fileInput = document.querySelector(".account-attachments-file-input");
    fireEvent.change(fileInput, {
      target: { files: [new File(["image"], "novo.png", { type: "image/png" })] },
    });
    expect(await screen.findByText("novo.png")).toBeVisible();
    expect(addAuditAttachment).toHaveBeenCalledWith(9885, expect.any(File));

    fireEvent.click(screen.getByRole("button", { name: "Excluir anexo antigo.png" }));
    const confirmation = screen.getByRole("dialog", { name: "Excluir anexo" });
    expect(within(confirmation).getByText("Deseja excluir o registro?")).toBeVisible();
    fireEvent.click(within(confirmation).getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(deleteAuditAttachment).toHaveBeenCalledWith(9885, 44));
    expect(screen.queryByText("antigo.png")).not.toBeInTheDocument();
  });

  it("hides mutation controls for read-only users and shows list errors", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "foto.png", hasFile: true },
    ]);
    getAuditAttachmentContent.mockResolvedValue(new Blob(["image"], { type: "image/png" }));
    renderDialog({ isReadOnly: true });
    await screen.findByText("Anexos (1)");
    expect(screen.queryByRole("button", { name: "Adicionar" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Excluir anexo foto.png" }),
    ).not.toBeInTheDocument();

    cleanup();
    getAuditAttachments.mockRejectedValueOnce(new Error("Falha ao consultar anexos"));
    renderDialog({ auditNumber: 9886 });
    expect(await screen.findByText("Falha ao consultar anexos")).toBeVisible();
  });
});

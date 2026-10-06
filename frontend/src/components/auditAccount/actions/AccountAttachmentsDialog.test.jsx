import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAuditAttachmentContent,
  getAuditAttachments,
} from "../../../services/auditAttachmentsService";
import AccountAttachmentsDialog from "./AccountAttachmentsDialog";

vi.mock("../../../services/auditAttachmentsService", () => ({
  addAuditAttachment: vi.fn(),
  deleteAuditAttachment: vi.fn(),
  getAuditAttachmentContent: vi.fn(),
  getAuditAttachmentDownloadUrl: vi.fn(
    (audit, sequence) => `/audits/${audit}/attachments/${sequence}/download`,
  ),
  getAuditAttachments: vi.fn(),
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
    expect(
      screen.getByText("Selecione “Visualizar” em um anexo para abrir a prévia."),
    ).toBeVisible();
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

    fireEvent.click(await screen.findByRole("button", { name: "Visualizar foto.png" }));
    expect(await screen.findByRole("img", { name: "foto.png" })).toHaveAttribute(
      "src",
      "blob:image",
    );
    expect(screen.getByRole("link", { name: "Baixar foto.png" })).toHaveAttribute(
      "download",
      "foto.png",
    );

    fireEvent.click(screen.getByRole("button", { name: "Visualizar documento.pdf" }));
    expect(await screen.findByText("Prévia PDF simulada")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Visualizar erro.png" }));
    expect(await screen.findByText("Falha ao abrir arquivo")).toBeVisible();
  });

  it("adds a selected file and confirms a delete", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "antigo.png", attachedAt: "05/10/2026", hasFile: true },
    ]);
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

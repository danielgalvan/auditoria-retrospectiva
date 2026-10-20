import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getOccurrenceAttachmentContent,
  getOccurrenceAttachments,
} from "../../services/admin/catalogs/occurrenceAttachmentsService";
import { renewTasySession } from "../../services/auth/authService";
import OccurrenceAttachmentsTab from "./OccurrenceAttachmentsTab";

vi.mock("../../services/admin/catalogs/occurrenceAttachmentsService", () => ({
  getOccurrenceAttachmentContent: vi.fn(),
  getOccurrenceAttachmentDownloadUrl: vi.fn(
    (occurrence, sequence) => `/download/${occurrence}/${sequence}`,
  ),
  getOccurrenceAttachments: vi.fn(),
}));
vi.mock("../../services/auth/authService", () => ({
  renewTasySession: vi.fn(),
}));

vi.mock("../../components/auditAccount/actions/attachments/PdfAttachmentViewer", () => ({
  default: ({ fileName }) => <div role="img" aria-label={`Prévia do PDF ${fileName}`} />,
}));

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

afterEach(() => {
  cleanup();
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
  } else {
    delete URL.createObjectURL;
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
  } else {
    delete URL.revokeObjectURL;
  }
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn().mockReturnValue("blob:occurrence-preview"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  getOccurrenceAttachments.mockResolvedValue([]);
  getOccurrenceAttachmentContent.mockResolvedValue(new Blob(["arquivo"]));
  renewTasySession.mockResolvedValue({});
});

describe("OccurrenceAttachmentsTab", () => {
  it("abre a prévia do PDF e oferece o download do anexo", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      {
        sequence: 51,
        fileName: "protocolo.pdf",
        mediaType: "application/pdf",
        attachedAt: "2026-10-19T00:00:00",
        uploadedBy: "t3076",
      },
    ]);
    getOccurrenceAttachmentContent.mockResolvedValueOnce(
      new Blob(["pdf"], { type: "application/pdf" }),
    );

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);

    const item = (await screen.findByText("protocolo.pdf")).closest("article");
    expect(screen.queryByRole("button", { name: "Adicionar anexo" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Selecionar arquivo para anexar")).not.toBeInTheDocument();
    fireEvent.click(within(item).getByRole("button", { name: "Visualizar protocolo.pdf" }));

    expect(await screen.findByRole("img", { name: "Prévia do PDF protocolo.pdf" })).toBeVisible();
    expect(getOccurrenceAttachmentContent).toHaveBeenCalledWith(119, 51);
    expect(within(item).getByRole("link", { name: "Baixar protocolo.pdf" })).toHaveAttribute(
      "href",
      "/download/119/51",
    );
  });

  it("abre a prévia de uma imagem com os controles usados nos anexos da auditoria", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      { sequence: 52, fileName: "protocolo.png", mediaType: "image/png" },
    ]);
    getOccurrenceAttachmentContent.mockResolvedValueOnce(
      new Blob(["imagem"], { type: "image/png" }),
    );

    render(<OccurrenceAttachmentsTab occurrenceSequence={764} isActive />);
    fireEvent.click(await screen.findByRole("button", { name: "Visualizar protocolo.png" }));

    expect(await screen.findByRole("img", { name: "protocolo.png" })).toHaveAttribute(
      "src",
      "blob:occurrence-preview",
    );
    expect(screen.getByRole("toolbar", { name: "Controles da imagem" })).toBeVisible();
  });

  it("apresenta falha ao carregar e permite tentar novamente", async () => {
    getOccurrenceAttachments
      .mockRejectedValueOnce(new Error("Storage indisponível"))
      .mockResolvedValueOnce([]);

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);

    expect(await screen.findByText("Storage indisponível")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByText("Nenhum anexo cadastrado para esta ocorrência."),
    ).toBeInTheDocument();
    expect(getOccurrenceAttachments).toHaveBeenCalledTimes(2);
  });

  it("informa quando o registro não tem arquivo disponível no storage", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      {
        sequence: 53,
        fileName: "documento.pdf",
        displayName: "Documento sem arquivo",
        mediaType: "application/pdf",
        hasFile: false,
      },
    ]);

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);

    const item = (await screen.findByText("Documento sem arquivo")).closest("article");
    expect(within(item).getByText("Sem arquivo no storage")).toBeInTheDocument();
    expect(within(item).queryByRole("link", { name: "Baixar documento.pdf" })).toBeNull();
    expect(within(item).queryByRole("button", { name: "Visualizar documento.pdf" })).toBeNull();
  });

  it("exibe erro quando não consegue carregar a prévia", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      { sequence: 54, fileName: "protocolo.pdf", mediaType: "application/pdf" },
    ]);
    getOccurrenceAttachmentContent.mockRejectedValueOnce(
      new Error("Falha ao buscar o arquivo no storage."),
    );

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);
    fireEvent.click(await screen.findByRole("button", { name: "Visualizar protocolo.pdf" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Falha ao buscar o arquivo no storage.",
    );
  });

  it("renova a sessão do Tasy e tenta carregar novamente a prévia", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      { sequence: 55, fileName: "protocolo.pdf", mediaType: "application/pdf" },
    ]);
    getOccurrenceAttachmentContent
      .mockRejectedValueOnce(
        Object.assign(
          new Error("Sessão expirada no Tasy; faça login novamente para abrir o anexo."),
          { status: 401 },
        ),
      )
      .mockResolvedValueOnce(new Blob(["pdf"], { type: "application/pdf" }));

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);
    fireEvent.click(await screen.findByRole("button", { name: "Visualizar protocolo.pdf" }));
    fireEvent.click(await screen.findByRole("button", { name: "Tentar renovar sessão" }));

    expect(renewTasySession).toHaveBeenCalledOnce();
    expect(await screen.findByRole("img", { name: "Prévia do PDF protocolo.pdf" })).toBeVisible();
    expect(getOccurrenceAttachmentContent).toHaveBeenCalledTimes(2);
  });

  it("informa quando não consegue renovar a sessão do Tasy", async () => {
    getOccurrenceAttachments.mockResolvedValueOnce([
      { sequence: 56, fileName: "protocolo.pdf", mediaType: "application/pdf" },
    ]);
    getOccurrenceAttachmentContent.mockRejectedValueOnce(
      Object.assign(
        new Error("Sessão expirada no Tasy; faça login novamente para abrir o anexo."),
        { status: 401 },
      ),
    );
    renewTasySession.mockRejectedValueOnce(new Error("Não foi possível renovar a sessão."));

    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive />);
    fireEvent.click(await screen.findByRole("button", { name: "Visualizar protocolo.pdf" }));
    fireEvent.click(await screen.findByRole("button", { name: "Tentar renovar sessão" }));

    expect(await screen.findByText("Não foi possível renovar a sessão.")).toBeInTheDocument();
    expect(getOccurrenceAttachmentContent).toHaveBeenCalledOnce();
  });

  it("não consulta a lista enquanto a aba de anexos está inativa", () => {
    render(<OccurrenceAttachmentsTab occurrenceSequence={119} isActive={false} />);

    expect(getOccurrenceAttachments).not.toHaveBeenCalled();
  });
});

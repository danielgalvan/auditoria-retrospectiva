import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  downloadOccurrenceProtocolAttachment,
  getOccurrenceProtocolAttachmentContent,
} from "../../../services/audit/occurrenceProtocolsService";
import AuditProtocolItemDialog from "./AuditProtocolItemDialog";

vi.mock("../../../services/audit/occurrenceProtocolsService", () => ({
  downloadOccurrenceProtocolAttachment: vi.fn(),
  getOccurrenceProtocolAttachmentContent: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const item = { number: "40302571", procedureAccountId: "62442", date: "10/10/2026" };
const protocols = [
  {
    sequence: 10,
    code: "P1",
    description: "Protocolo um",
    rules: [
      {
        sequence: 1,
        validFrom: "2026-10-01",
        validTo: "2026-10-31",
        filters: [
          {
            items: [
              {
                sequence: 100,
                type: "P",
                procedureCode: "40302571",
                procedureDescription: "Procedimento do protocolo um",
              },
            ],
          },
        ],
      },
    ],
    attachments: [
      {
        sequence: 1,
        attachedAt: "2026-10-01T08:00:00",
        displayName: "Anexo antigo",
        hasFile: false,
      },
      {
        sequence: 2,
        attachedAt: "2026-10-11T08:00:00",
        displayName: "Anexo futuro",
        hasFile: false,
      },
    ],
  },
  {
    sequence: 20,
    code: "P2",
    description: "Protocolo dois",
    rules: [
      {
        sequence: 2,
        validFrom: "2026-08-01",
        validTo: "2026-09-30",
        filters: [
          {
            items: [
              {
                sequence: 200,
                type: "P",
                procedureCode: "40302571",
                procedureDescription: "Procedimento fora de vigência",
              },
            ],
          },
        ],
      },
    ],
    attachments: [],
  },
];

describe("AuditProtocolItemDialog", () => {
  it("usa a janela inteira quando aberto em uma tela independente", () => {
    render(
      <AuditProtocolItemDialog item={item} protocols={protocols} onClose={vi.fn()} standalone />,
    );

    expect(screen.getByRole("dialog")).toHaveClass("audit-protocol-item-dialog--standalone");
    expect(screen.getByRole("presentation")).toHaveClass(
      "audit-protocol-item-dialog__standalone-backdrop",
    );
    expect(
      screen.getByRole("heading", {
        name: "Protocolo do item 40302571 — Atendimento: 10/10/2026",
      }),
    ).toBeVisible();
    expect(screen.getByText("Protocolo: Protocolo um · Código: P1")).toBeVisible();
    expect(screen.getByText(/40302571 - Procedimento do protocolo um/)).toBeVisible();
  });

  it("mostra somente o detalhe do item e o anexo válido para a data", () => {
    render(<AuditProtocolItemDialog item={item} protocols={protocols} onClose={vi.fn()} />);

    expect(
      screen.getByRole("heading", {
        name: "Protocolo do item 40302571 — Atendimento: 10/10/2026",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Protocolo: Protocolo um · Código: P1")).toBeInTheDocument();
    expect(screen.getByText(/40302571 - Procedimento do protocolo um/)).toBeInTheDocument();
    expect(screen.getByText("O anexo não possui arquivo disponível.")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Anexo do Protocolo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(getOccurrenceProtocolAttachmentContent).not.toHaveBeenCalled();
  });

  it("permite selecionar outro Protocolo e informa quando está fora de vigência", () => {
    render(<AuditProtocolItemDialog item={item} protocols={protocols} onClose={vi.fn()} />);

    fireEvent.click(screen.getByText("P2").closest("button"));

    expect(screen.getByText("Protocolo: Protocolo dois · Código: P2")).toBeInTheDocument();
    expect(screen.getByText(/40302571 - Procedimento fora de vigência/)).toBeInTheDocument();
    expect(
      screen.getByText("Este Protocolo está fora de vigência na data do atendimento."),
    ).toBeVisible();
    expect(screen.getByText("Não há anexo disponível até a data do atendimento.")).toBeVisible();
  });

  it("abre uma dialog própria ao visualizar uma imagem", async () => {
    const createObjectURL = vi.fn(() => "blob:image-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    getOccurrenceProtocolAttachmentContent.mockResolvedValue(
      new Blob(["imagem"], { type: "image/png" }),
    );
    const imageProtocols = [
      {
        ...protocols[0],
        attachments: [
          {
            ...protocols[0].attachments[0],
            displayName: "Teste 1",
            fileName: "Screenshot_1.png",
            mediaType: "image/png",
            hasFile: true,
          },
        ],
      },
    ];

    render(<AuditProtocolItemDialog item={item} protocols={imageProtocols} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Visualizar anexo" }));

    const attachmentDialog = await screen.findByRole("dialog", { name: "Teste 1" });
    expect(attachmentDialog).toBeVisible();
    expect(attachmentDialog.querySelector(".app-dialog-subtitle")).toBeNull();
    expect(
      attachmentDialog.querySelector(".account-attachment-viewer-toolbar > strong"),
    ).toBeNull();
    expect(await screen.findByRole("img", { name: "Screenshot_1.png" })).toBeInTheDocument();
    expect(getOccurrenceProtocolAttachmentContent).toHaveBeenCalledWith(10, 1);
    expect(createObjectURL).toHaveBeenCalledOnce();
  });

  it("oferece baixar arquivos do Excel sem tentar visualizá-los", async () => {
    const createObjectURL = vi.fn(() => "blob:download");
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL: vi.fn() });
    const clickedDownloads = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() {
      clickedDownloads.push(this.download);
    });
    downloadOccurrenceProtocolAttachment.mockResolvedValue(
      new Blob(["planilha"], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    const spreadsheetProtocols = [
      {
        ...protocols[0],
        attachments: [
          {
            ...protocols[0].attachments[0],
            fileName: "regras.xlsx",
            mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            hasFile: true,
          },
        ],
      },
    ];

    render(
      <AuditProtocolItemDialog item={item} protocols={spreadsheetProtocols} onClose={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Baixar anexo" }));

    await waitFor(() => expect(downloadOccurrenceProtocolAttachment).toHaveBeenCalledWith(10, 1));
    expect(getOccurrenceProtocolAttachmentContent).not.toHaveBeenCalled();
    expect(clickedDownloads).toEqual(["regras.xlsx"]);
  });
});

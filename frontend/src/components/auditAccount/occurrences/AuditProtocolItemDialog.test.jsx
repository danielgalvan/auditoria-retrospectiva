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
    attachments: [
      {
        sequence: 3,
        attachedAt: "2026-10-10T08:00:00",
        displayName: "Anexo no dia do atendimento",
        hasFile: false,
      },
    ],
  },
];

describe("AuditProtocolItemDialog", () => {
  it("usa a janela inteira quando aberto em uma tela independente", () => {
    const onClose = vi.fn();
    render(
      <AuditProtocolItemDialog item={item} protocols={protocols} onClose={onClose} standalone />,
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
    const closeButton = screen.getByRole("button", { name: "Fechar", exact: true });
    expect(closeButton).toBeVisible();
    expect(closeButton.closest(".app-dialog-footer")).not.toBeNull();
    expect(
      screen.queryByRole("button", { name: "Fechar Protocolo do item" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Detalhe do item" })).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Anexos disponíveis" })).toBeVisible();

    fireEvent.click(closeButton);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("lista somente anexos com data posterior à data do atendimento", () => {
    render(<AuditProtocolItemDialog item={item} protocols={protocols} onClose={vi.fn()} />);

    expect(
      screen.getByRole("heading", {
        name: "Protocolo do item 40302571 — Atendimento: 10/10/2026",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Protocolo: Protocolo um · Código: P1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Anexos (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Anexo futuro/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Anexo no dia do atendimento/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Anexo antigo/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Detalhe do item" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Procedimento do protocolo um/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Anexo do Protocolo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar", exact: true })).not.toBeInTheDocument();
    expect(getOccurrenceProtocolAttachmentContent).not.toHaveBeenCalled();
  });

  it("permite selecionar outro anexo na lista lateral", () => {
    const protocolsWithMultipleFutureAttachments = [
      {
        ...protocols[0],
        attachments: [
          ...protocols[0].attachments,
          {
            sequence: 4,
            attachedAt: "2026-10-12T08:00:00",
            displayName: "Outro anexo futuro",
            hasFile: false,
          },
        ],
      },
      {
        ...protocols[1],
        attachments: [
          {
            ...protocols[1].attachments[0],
            attachedAt: "2026-10-12T08:00:00",
            displayName: "Anexo do protocolo dois",
          },
        ],
      },
    ];
    render(
      <AuditProtocolItemDialog
        item={item}
        protocols={protocolsWithMultipleFutureAttachments}
        onClose={vi.fn()}
      />,
    );

    const attachmentButton = screen.getByRole("button", { name: /Anexo do protocolo dois/ });
    fireEvent.click(attachmentButton);

    expect(screen.getByText("Protocolo: Protocolo dois · Código: P2")).toBeInTheDocument();
    expect(attachmentButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(/Procedimento fora de vigência/)).not.toBeInTheDocument();
    expect(screen.queryByText(/fora de vigência/)).not.toBeInTheDocument();
  });

  it("mostra o estado vazio quando os protocolos não têm anexos", () => {
    const onClose = vi.fn();
    render(
      <AuditProtocolItemDialog
        item={item}
        protocols={[{ ...protocols[0], attachments: [] }]}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeVisible();
    expect(screen.getByText("Nenhum anexo disponível")).toBeVisible();
    expect(screen.getByRole("button", { name: "Fechar Protocolo do item" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Anexos (0)" })).toBeVisible();
    expect(
      screen.getByText(
        "Não há anexos posteriores à data do atendimento para os protocolos deste item.",
      ),
    ).toBeVisible();
    expect(dialog.querySelector(".app-dialog-footer")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Fechar Protocolo do item" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("exibe a imagem do anexo selecionado no painel de prévia", async () => {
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
            attachedAt: "2026-10-11T08:00:00",
            displayName: "Teste 1",
            fileName: "Screenshot_1.png",
            mediaType: "image/png",
            hasFile: true,
          },
        ],
      },
    ];

    render(<AuditProtocolItemDialog item={item} protocols={imageProtocols} onClose={vi.fn()} />);
    expect(await screen.findByRole("img", { name: "Screenshot_1.png" })).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Prévia do anexo" })).toBeVisible();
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
            attachedAt: "2026-10-11T08:00:00",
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

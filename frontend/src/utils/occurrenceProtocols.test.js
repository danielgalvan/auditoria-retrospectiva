// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  getApplicableProtocolRule,
  getProtocolAttachments,
  getProtocolAttachmentDisplayName,
  getProtocolAttachmentsAfterServiceDate,
  getMatchingProtocolOccurrences,
} from "./occurrenceProtocols";

describe("occurrenceProtocols", () => {
  it("exibe a extensão do arquivo junto ao nome do anexo sem duplicá-la", () => {
    expect(
      getProtocolAttachmentDisplayName({
        displayName: "Plano Execucao Interface",
        fileName: "Plano_Execucao_Interface.pdf",
      }),
    ).toBe("Plano Execucao Interface.pdf");
    expect(
      getProtocolAttachmentDisplayName({
        displayName: "Plano Execucao Interface.PDF",
        fileName: "Plano_Execucao_Interface.pdf",
      }),
    ).toBe("Plano Execucao Interface.PDF");
    expect(getProtocolAttachmentDisplayName({ fileName: "anexo.docx" })).toBe("anexo.docx");
  });

  it("encontra o filho pelo tipo e código do item da auditoria", () => {
    const item = { number: "40302571", procedureAccountId: "62442" };
    const protocols = [
      {
        sequence: 1,
        rules: [
          {
            filters: [
              {
                items: [
                  { type: "M", materialCode: "40302571" },
                  { type: "P", procedureCode: "40302571" },
                ],
              },
            ],
          },
        ],
      },
      {
        sequence: 2,
        rules: [{ filters: [{ items: [{ type: "P", procedureCode: "40302572" }] }] }],
      },
    ];

    expect(getMatchingProtocolOccurrences(item, protocols)).toEqual([protocols[0]]);
  });

  it("usa a regra iniciada mais recentemente até a data do atendimento", () => {
    const firstRule = { sequence: 1, validFrom: "2026-09-01", validTo: "2026-12-31" };
    const latestRule = { sequence: 2, validFrom: "2026-10-10", validTo: "2026-10-12" };
    const futureRule = { sequence: 3, validFrom: "2026-10-20", validTo: "2027-01-01" };
    const occurrence = { rules: [firstRule, latestRule, futureRule] };

    expect(getApplicableProtocolRule(occurrence, "10/10/2026")).toEqual({
      rule: latestRule,
      outsideValidity: false,
    });
    expect(getApplicableProtocolRule(occurrence, "13/10/2026")).toEqual({
      rule: latestRule,
      outsideValidity: true,
    });
  });

  it("lista todos os anexos sem filtrar pela data de atendimento", () => {
    const oldAttachment = { sequence: 1, attachedAt: "2026-10-01T08:00:00", displayName: "antigo" };
    const newAttachment = { sequence: 2, attachedAt: "2026-10-10T08:00:00", displayName: "novo" };
    const laterAttachment = {
      sequence: 3,
      attachedAt: "2026-10-10T08:00:00",
      displayName: "novo 2",
    };
    const undatedAttachment = { sequence: 4, displayName: "sem data" };
    const occurrence = {
      attachments: [oldAttachment, newAttachment, laterAttachment, undatedAttachment],
    };

    expect(getProtocolAttachments(occurrence)).toEqual([
      laterAttachment,
      newAttachment,
      oldAttachment,
      undatedAttachment,
    ]);
  });

  it("retorna somente anexos com data posterior ao atendimento", () => {
    const occurrence = {
      attachments: [
        { sequence: 1, attachedAt: "2026-10-09T08:00:00", displayName: "anterior" },
        { sequence: 2, attachedAt: "2026-10-10T08:00:00", displayName: "no mesmo dia" },
        { sequence: 3, attachedAt: "2026-10-11T08:00:00", displayName: "posterior" },
        { sequence: 4, displayName: "sem data" },
      ],
    };

    expect(getProtocolAttachmentsAfterServiceDate(occurrence, "10/10/2026")).toEqual([
      occurrence.attachments[2],
    ]);
    expect(getProtocolAttachmentsAfterServiceDate(occurrence, "")).toEqual([]);
  });
});

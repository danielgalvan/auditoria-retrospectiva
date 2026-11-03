import { describe, expect, it } from "vitest";

import {
  getApplicableProtocolRule,
  getValidProtocolAttachments,
  getMatchingProtocolOccurrences,
} from "./occurrenceProtocols";

describe("occurrenceProtocols", () => {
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

  it("lista todos os anexos com data igual ou posterior ao atendimento", () => {
    const oldAttachment = { sequence: 1, attachedAt: "2026-10-01T08:00:00", displayName: "antigo" };
    const newAttachment = { sequence: 2, attachedAt: "2026-10-10T08:00:00", displayName: "novo" };
    const laterAttachment = {
      sequence: 3,
      attachedAt: "2026-10-10T08:00:00",
      displayName: "novo 2",
    };
    const occurrence = { attachments: [oldAttachment, newAttachment, laterAttachment] };

    expect(getValidProtocolAttachments(occurrence, "10/10/2026")).toEqual([
      laterAttachment,
      newAttachment,
    ]);
    expect(getValidProtocolAttachments(occurrence, "11/10/2026")).toEqual([]);
    expect(getValidProtocolAttachments(occurrence, "30/09/2026")).toEqual([
      laterAttachment,
      newAttachment,
      oldAttachment,
    ]);
  });
});

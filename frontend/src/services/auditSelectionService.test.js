import { afterEach, describe, expect, it, vi } from "vitest";

import { searchAudits } from "./auditSearchService";
import { resolveSelectedAudit } from "./auditSelectionService";

vi.mock("./auditSearchService", () => ({ searchAudits: vi.fn() }));

afterEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("resolveSelectedAudit", () => {
  it("busca e armazena a auditoria ao abrir uma URL sem estado de navegação", async () => {
    const audit = { nrSeqAnalise: 9885, nrIdTransacao: 4344 };
    searchAudits.mockResolvedValue({ audits: [audit] });

    await expect(resolveSelectedAudit("9885")).resolves.toEqual(audit);

    expect(searchAudits).toHaveBeenCalledWith({ nr_seq_analise: 9885 });
    expect(JSON.parse(sessionStorage.getItem("selectedAudit"))).toEqual(audit);
  });

  it("reutiliza a auditoria da navegação sem realizar nova busca", async () => {
    const audit = { nrSeqAnalise: 9885, nrIdTransacao: 4344 };

    await expect(resolveSelectedAudit("9885", audit)).resolves.toEqual(audit);

    expect(searchAudits).not.toHaveBeenCalled();
  });
});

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

  it("reutiliza a auditoria da sessão somente se ela corresponder à URL", async () => {
    const stored = { nrSeqAnalise: "9885", nrIdTransacao: 4344 };
    sessionStorage.setItem("selectedAudit", JSON.stringify(stored));

    await expect(resolveSelectedAudit(9885)).resolves.toEqual(stored);
    expect(searchAudits).not.toHaveBeenCalled();

    sessionStorage.setItem("selectedAudit", JSON.stringify({ nrSeqAnalise: 9884 }));
    searchAudits.mockResolvedValue({ audits: [{ nrSeqAnalise: 9883 }] });
    await expect(resolveSelectedAudit(9885)).resolves.toBeNull();
    expect(searchAudits).toHaveBeenCalledWith({ nr_seq_analise: 9885 });
  });

  it("trata JSON corrompido e resultado sem a auditoria pedida", async () => {
    sessionStorage.setItem("selectedAudit", "não é JSON");
    searchAudits.mockResolvedValue({ audits: [{ nrSeqAnalise: 9812 }] });

    await expect(resolveSelectedAudit(9885)).resolves.toBeNull();
    expect(searchAudits).toHaveBeenCalledOnce();
  });
});

describe("updateCachedAudit", () => {
  it("atualiza a auditoria selecionada e as linhas já carregadas na lista", async () => {
    const { updateCachedAudit } = await import("./auditSelectionService");
    const selected = { nrSeqAnalise: 9885, status: "A" };
    sessionStorage.setItem("selectedAudit", JSON.stringify(selected));
    sessionStorage.setItem(
      "auditTableSearchState",
      JSON.stringify({ audits: [selected, { nrSeqAnalise: 9884, status: "B" }] }),
    );

    updateCachedAudit(9885, { status: "G", providerName: "Hospital X" });

    expect(JSON.parse(sessionStorage.getItem("selectedAudit"))).toMatchObject({ status: "G" });
    expect(JSON.parse(sessionStorage.getItem("auditTableSearchState")).audits).toEqual([
      { nrSeqAnalise: 9885, status: "G", providerName: "Hospital X" },
      { nrSeqAnalise: 9884, status: "B" },
    ]);
  });

  it("ignora estado inválido sem interromper o fluxo", async () => {
    const { updateCachedAudit } = await import("./auditSelectionService");
    sessionStorage.setItem("selectedAudit", "inválido");
    expect(() => updateCachedAudit(9885, { status: "G" })).not.toThrow();
  });
});

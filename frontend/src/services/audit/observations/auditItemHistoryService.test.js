// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditItemHistory } from "./auditItemHistoryService";

describe("audit item history service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it.each([
    ["procedimento", { procedureAccountId: 62442 }, "nr_seq_conta_proc=62442"],
    ["material", { materialAccountId: 71003 }, "nr_seq_conta_mat=71003"],
    [
      "participante",
      { procedureAccountId: 62442, procedureParticipantId: 990 },
      "nr_seq_proc_partic=990",
    ],
  ])("consulta histórico por %s", async (_, itemContext, expectedReference) => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const history = [{ historyType: "Liberar glosa" }];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ history }),
    });

    await expect(getAuditItemHistory(3702, itemContext)).resolves.toEqual({ history });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain("/audits/3702/billing-items/history?");
    expect(url).toContain("connection=OPS_Projetos");
    expect(url).toContain(expectedReference);
    expect(options).toEqual({ credentials: "include" });
  });

  it("não consulta o histórico sem identificador de item", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(getAuditItemHistory(3702, {})).rejects.toThrow(
      "Não foi possível identificar o item para consultar o histórico.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("propaga falha ao consultar o histórico", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(getAuditItemHistory(3702, { procedureAccountId: 62442 })).rejects.toThrow(
      "Não foi possível carregar o histórico do item.",
    );
  });
});

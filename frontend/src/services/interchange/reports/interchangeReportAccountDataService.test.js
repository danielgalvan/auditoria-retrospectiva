import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAccountData } from "./interchangeReportAccountDataService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
});

describe("interchange report account data service", () => {
  it("requests account data and includes the optional transaction", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { accountType: "Ambulatorial" };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(getInterchangeReportAccountData(9885, 13470, 2326)).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9885/interchange-report-account-data?connection=OPS_Projetos&nr_seq_conta=13470&nr_id_transacao=2326",
      ),
      { credentials: "include" },
    );
  });

  it("omits a missing transaction and rejects when there is no connection", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    await getInterchangeReportAccountData(9885, 13470);
    expect(fetchMock.mock.calls[0][0]).not.toContain("nr_id_transacao");

    globalThis.applicationState.clear();
    await expect(getInterchangeReportAccountData(9885, 13470)).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("reports a failed account data request", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false });

    await expect(getInterchangeReportAccountData(9885, 13470)).rejects.toThrow(
      "Erro ao carregar dados da conta",
    );
  });
});

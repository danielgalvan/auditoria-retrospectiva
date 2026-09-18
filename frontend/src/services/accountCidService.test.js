import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountCid, searchCids } from "./accountCidService";
import { updateAuditedCid } from "./auditedCidService";

describe("account CID services", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consulta os CIDs da conta selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ display: "Z479 – Seguimento ortopedico" }),
    });

    await getAccountCid(8355, 9777);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/8355/account-cid?connection=OPS_Projetos&nr_seq_conta=9777"),
      { credentials: "include" },
    );
  });

  it("persiste o CID auditado na conta selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ auditedCid: "M17 – Gonartrose" }),
    });

    await updateAuditedCid(8355, 9777, "M17");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/8355/audited-cid?connection=OPS_Projetos&nr_seq_conta=9777"),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ cid: "M17" }),
      }),
    );
  });

  it("remove o CID auditado enviando valor vazio", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ auditedCid: "" }),
    });

    await updateAuditedCid(9885, 13470, "");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9885/audited-cid?connection=OPS_Projetos&nr_seq_conta=13470",
      ),
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ cid: "" }) }),
    );
  });

  it("busca CIDs por código ou descrição", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ code: "Z479", description: "Seguimento ortopedico" }],
    });

    await searchCids("ortopedico");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/cid-search?connection=OPS_Projetos&term=ortopedico"),
      { credentials: "include" },
    );
  });
});

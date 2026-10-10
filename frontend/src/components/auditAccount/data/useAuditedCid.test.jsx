import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";

import { searchCids } from "../../../services/audit/account/accountCidService";
import { updateAuditedCid } from "../../../services/audit/account/auditedCidService";
import { useAuditedCid } from "./useAuditedCid";

vi.mock("../../../services/audit/account/accountCidService", () => ({ searchCids: vi.fn() }));
vi.mock("../../../services/audit/account/auditedCidService", () => ({ updateAuditedCid: vi.fn() }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("useAuditedCid", () => {
  it("não grava um CID desconhecido e distingue falha na validação", async () => {
    searchCids.mockResolvedValue([]);
    const { result } = renderHook(() => useAuditedCid({ nrSeqAnalise: 1 }));
    act(() => {
      result.current.open(1);
      result.current.setCid("ZZZ");
    });
    await act(async () => result.current.save());
    expect(result.current.cidError).toBe("CID não encontrado.");
    expect(updateAuditedCid).not.toHaveBeenCalled();
    searchCids.mockRejectedValue(new Error("offline"));
    await act(async () => result.current.validateCid());
    expect(result.current.cidError).toBe("Não foi possível validar o CID.");
    act(() => result.current.setCid(""));
    await act(async () => expect(await result.current.validateCid()).toBeNull());
  });

  it("não repopula sugestões de uma consulta concluída depois de fechar o diálogo", async () => {
    let complete;
    searchCids.mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const audit = { nrSeqAnalise: 1 };
    const { result } = renderHook(() => useAuditedCid(audit));
    act(() => {
      result.current.open(1);
      result.current.setCid("A00");
    });
    await waitFor(() => expect(searchCids).toHaveBeenCalledWith("A00"));
    act(() => result.current.close());
    await act(async () => complete([{ code: "A00", description: "Cólera" }]));
    expect(result.current.cidSuggestions).toEqual([]);
    expect(result.current.isSearchingCid).toBe(false);
    expect(result.current.isDialogOpen).toBe(false);
  });

  it("limpa sugestões após falha de pesquisa e permite selecionar/gravar um CID", async () => {
    searchCids.mockRejectedValue(new Error("offline"));
    updateAuditedCid.mockResolvedValue({});
    const audit = { nrSeqAnalise: 1 };
    const { result } = renderHook(() => useAuditedCid(audit));
    act(() => {
      result.current.open(2);
      result.current.setCid("A00");
    });
    await waitFor(() => expect(searchCids).toHaveBeenCalledWith("A00"));
    await waitFor(() => expect(result.current.isSearchingCid).toBe(false));
    expect(result.current.cidSuggestions).toEqual([]);
    act(() => result.current.selectCid({ code: "A00", description: "Cólera" }));
    await act(async () => result.current.save());
    expect(result.current.getCid(2)).toMatchObject({ code: "A00" });
    await act(async () => result.current.clear(2));
    expect(result.current.getCid(2)).toBeNull();
  });
  it("tolera a auditoria ainda não carregada", () => {
    const { result } = renderHook(() => useAuditedCid(null));

    expect(result.current.auditedCids).toEqual([]);
    expect(result.current.auditedCid).toBe("");
    expect(result.current.getCid(1)).toBeNull();
  });

  it("valida e grava um CID na posição escolhida", async () => {
    searchCids.mockResolvedValue([{ code: "A00", description: "Cólera" }]);
    updateAuditedCid.mockResolvedValue({
      auditedCid: "",
      auditedCids: [
        {
          position: 2,
          code: "A00",
          description: "Cólera",
          display: "A00 – Cólera",
        },
      ],
    });
    const { result } = renderHook(() => useAuditedCid({ nrSeqAnalise: 1 }));

    act(() => result.current.open(2));
    act(() => result.current.setCid("A00"));
    await act(async () => result.current.save());

    await waitFor(() => expect(result.current.getCid(2)?.display).toBe("A00 – Cólera"));
    expect(updateAuditedCid).toHaveBeenCalledWith(1, "A00", 2);
    expect(result.current.getCid(1)).toBeNull();
  });

  it("promove o segundo secundário quando o primeiro é removido", async () => {
    const primaryCid = {
      position: 1,
      code: "A00",
      description: "Cólera",
      display: "A00 – Cólera",
    };
    const promotedCid = {
      position: 2,
      code: "A01",
      description: "Cólera clássica",
      display: "A01 – Cólera clássica",
    };
    updateAuditedCid.mockResolvedValue({
      auditedCid: primaryCid.display,
      auditedCids: [primaryCid, promotedCid],
    });
    const { result } = renderHook(() =>
      useAuditedCid({
        nrSeqAnalise: 1,
        auditedCids: [
          primaryCid,
          {
            position: 2,
            code: "A02",
            description: "Cólera não especificada",
            display: "A02 – Cólera não especificada",
          },
          {
            position: 3,
            code: "A01",
            description: "Cólera clássica",
            display: "A01 – Cólera clássica",
          },
        ],
      }),
    );

    await act(async () => result.current.clear(2));

    expect(updateAuditedCid).toHaveBeenCalledWith(1, "", 2);
    expect(result.current.getCid(1)).toEqual(primaryCid);
    expect(result.current.getCid(2)).toEqual(promotedCid);
    expect(result.current.getCid(3)).toBeNull();
  });
});

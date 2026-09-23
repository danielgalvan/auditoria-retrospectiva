import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchCids } from "../../../services/accountCidService";
import { updateAuditedCid } from "../../../services/auditedCidService";
import { useAuditedCid } from "./useAuditedCid";

vi.mock("../../../services/accountCidService", () => ({ searchCids: vi.fn() }));
vi.mock("../../../services/auditedCidService", () => ({ updateAuditedCid: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

describe("useAuditedCid", () => {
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

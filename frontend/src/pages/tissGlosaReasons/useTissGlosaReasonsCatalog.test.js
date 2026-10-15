import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useTissGlosaReasonsCatalog } from "./useTissGlosaReasonsCatalog";

const mocks = vi.hoisted(() => ({
  getTissGlosaReasonCatalog: vi.fn(),
  updateTissGlosaReasonsBulk: vi.fn(),
  updateTissGlosaReasonsOpinionBulk: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/tissGlosaReasonsCatalogService", () => ({
  getTissGlosaReasonCatalog: mocks.getTissGlosaReasonCatalog,
  updateTissGlosaReasonsBulk: mocks.updateTissGlosaReasonsBulk,
  updateTissGlosaReasonsOpinionBulk: mocks.updateTissGlosaReasonsOpinionBulk,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useTissGlosaReasonsCatalog", () => {
  it("carrega o catálogo ao montar", async () => {
    const catalog = [{ sequence: 4, code: "1005", description: "Motivo", enabled: false }];
    mocks.getTissGlosaReasonCatalog.mockResolvedValue(catalog);

    const { result } = renderHook(() => useTissGlosaReasonsCatalog());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.catalog).toEqual(catalog);
    expect(result.current.error).toBe("");
  });

  it("mostra erro ao falhar a leitura e permite tentar novamente", async () => {
    mocks.getTissGlosaReasonCatalog
      .mockRejectedValueOnce(new Error("Oracle indisponível"))
      .mockResolvedValueOnce([{ sequence: 4 }]);

    const { result } = renderHook(() => useTissGlosaReasonsCatalog());
    await waitFor(() => expect(result.current.error).toBe("Oracle indisponível"));

    await act(() => result.current.loadCatalog());
    expect(result.current.catalog).toEqual([{ sequence: 4 }]);
    expect(result.current.error).toBe("");
  });

  it("salva habilitação em lote, atualiza o catálogo e retorna sucesso", async () => {
    mocks.getTissGlosaReasonCatalog
      .mockResolvedValueOnce([{ sequence: 4, enabled: false }])
      .mockResolvedValueOnce([{ sequence: 4, enabled: true }]);
    mocks.updateTissGlosaReasonsBulk.mockResolvedValue({ updatedCount: 1 });

    const { result } = renderHook(() => useTissGlosaReasonsCatalog());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let saved;
    await act(async () => {
      saved = await result.current.setEnabled([4], true);
    });

    expect(saved).toBe(true);
    expect(mocks.updateTissGlosaReasonsBulk).toHaveBeenCalledWith([4], true);
    expect(result.current.catalog).toEqual([{ sequence: 4, enabled: true }]);
    expect(result.current.feedback).toBe("1 motivo(s) habilitado(s).");
    expect(result.current.saving).toBe(false);
  });

  it("salva a exigência de parecer e atualiza o catálogo", async () => {
    mocks.getTissGlosaReasonCatalog
      .mockResolvedValueOnce([{ sequence: 4, requiresOpinion: false }])
      .mockResolvedValueOnce([{ sequence: 4, requiresOpinion: true }]);
    mocks.updateTissGlosaReasonsOpinionBulk.mockResolvedValue({ updatedCount: 1 });

    const { result } = renderHook(() => useTissGlosaReasonsCatalog());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let saved;
    await act(async () => {
      saved = await result.current.setRequiresOpinion([4], true);
    });

    expect(saved).toBe(true);
    expect(mocks.updateTissGlosaReasonsOpinionBulk).toHaveBeenCalledWith([4], true);
    expect(result.current.catalog).toEqual([{ sequence: 4, requiresOpinion: true }]);
    expect(result.current.feedback).toBe("1 motivo(s) configurado(s) para exigir parecer.");
  });

  it("não envia lote vazio e preserva erro de falha ao salvar", async () => {
    mocks.getTissGlosaReasonCatalog.mockResolvedValue([]);
    const { result } = renderHook(() => useTissGlosaReasonsCatalog());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await expect(result.current.setEnabled([], true)).resolves.toBe(false);
    expect(mocks.updateTissGlosaReasonsBulk).not.toHaveBeenCalled();
    await expect(result.current.setRequiresOpinion([], true)).resolves.toBe(false);
    expect(mocks.updateTissGlosaReasonsOpinionBulk).not.toHaveBeenCalled();

    mocks.updateTissGlosaReasonsBulk.mockRejectedValue(new Error("Falha de gravação"));
    let saved;
    await act(async () => {
      saved = await result.current.setEnabled([4], false);
    });
    expect(saved).toBe(false);
    expect(result.current.error).toBe("Falha de gravação");
    expect(result.current.saving).toBe(false);
  });
});

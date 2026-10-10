import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { searchAuditMessageAuditors } from "../../../services/messages/audit/auditMessageAuditorsService";
import { useAuditorAutocomplete } from "./useAuditorAutocomplete";

vi.mock("../../../services/messages/audit/auditMessageAuditorsService", () => ({
  searchAuditMessageAuditors: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("useAuditorAutocomplete", () => {
  it("seleciona auditor e repassa os dados", () => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useAuditorAutocomplete("", "", false, onSelect));
    const auditor = { value: "10", label: "Ana", councilNumber: "1" };

    act(() => result.current.select(auditor));

    expect(result.current.search).toBe("10 – Ana");
    expect(result.current.suggestions).toEqual([]);
    expect(onSelect).toHaveBeenCalledWith(auditor);
  });

  it("limpa a seleção e pesquisa após o debounce", async () => {
    vi.useFakeTimers();
    searchAuditMessageAuditors.mockResolvedValue([{ value: "10", label: "Ana" }]);
    const onSelect = vi.fn();
    const { result } = renderHook(() => useAuditorAutocomplete("10", "Ana", false, onSelect));

    act(() => result.current.change("ana"));
    expect(result.current.shouldSearch).toBe(true);
    expect(onSelect).toHaveBeenCalledWith(null);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(searchAuditMessageAuditors).toHaveBeenCalledWith("ana");
    expect(result.current.suggestions).toEqual([{ value: "10", label: "Ana" }]);
  });

  it("não pesquisa em modo somente leitura", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAuditorAutocomplete("", "", true, vi.fn()));

    act(() => result.current.change("ana"));
    act(() => vi.advanceTimersByTime(250));

    expect(result.current.shouldSearch).toBe(false);
    expect(searchAuditMessageAuditors).not.toHaveBeenCalled();
  });
});

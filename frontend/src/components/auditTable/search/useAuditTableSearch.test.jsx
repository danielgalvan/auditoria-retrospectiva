import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useAuditTableSearch from "./useAuditTableSearch";
import {
  AUDIT_TABLE_SEARCH_STATE_KEY,
  SECOND_CONSULTATION_AUDIT_SEARCH_STATE_KEY,
} from "../../../services/audit/listing/auditSelectionService";
import { applicationState } from "../../../state/applicationState";

const mocks = vi.hoisted(() => ({
  searchAudits: vi.fn(),
  searchSecondConsultationAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
  getResponsibleGroups: vi.fn(),
  getAvailableAuditCriteria: vi.fn(),
  useDebouncedAutocomplete: vi.fn(),
}));

vi.mock("../../../services/audit/listing/auditSearchService", () => ({
  searchAudits: mocks.searchAudits,
  searchSecondConsultationAudits: mocks.searchSecondConsultationAudits,
  searchBeneficiaries: mocks.searchBeneficiaries,
  searchProviders: mocks.searchProviders,
}));
vi.mock("../../../services/audit/workflow/responsibleGroupsService", () => ({
  getResponsibleGroups: mocks.getResponsibleGroups,
}));
vi.mock("../../../services/admin/catalogs/auditCriteriaService", () => ({
  getAvailableAuditCriteria: mocks.getAvailableAuditCriteria,
}));
vi.mock("../../../hooks/useDebouncedAutocomplete", () => ({
  useDebouncedAutocomplete: mocks.useDebouncedAutocomplete,
}));

const autocomplete = { clear: vi.fn(), isSearching: false, search: vi.fn(), suggestions: [] };

beforeEach(() => {
  applicationState.clear();
  mocks.searchAudits.mockResolvedValue({ audits: [], totalCount: 0 });
  mocks.searchSecondConsultationAudits.mockResolvedValue({ audits: [], totalCount: 0 });
  mocks.getResponsibleGroups.mockResolvedValue([{ id: 7, name: "Enfermagem" }]);
  mocks.getAvailableAuditCriteria.mockResolvedValue([]);
  mocks.useDebouncedAutocomplete.mockReturnValue(autocomplete);
});

afterEach(() => {
  cleanup();
  applicationState.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("useAuditTableSearch", () => {
  it("loads saved search results and handles malformed persisted state", async () => {
    applicationState.set(AUDIT_TABLE_SEARCH_STATE_KEY, "{");
    const { result } = renderHook(() => useAuditTableSearch());

    await waitFor(() =>
      expect(result.current.responsibleGroups).toEqual([{ id: 7, name: "Enfermagem" }]),
    );
    expect(result.current.filteredAudits).toEqual([]);
    expect(result.current.searchId).toBeNull();
    expect(result.current.initialPage).toBe(1);
    expect(result.current.initialItemsPerPage).toBe(10);
    expect(result.current.dateOptions.map(({ value }) => value)).toEqual(["0", "1", "2", "4", "5"]);
    expect(result.current.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(mocks.useDebouncedAutocomplete).toHaveBeenCalledWith(mocks.searchBeneficiaries);
    expect(mocks.useDebouncedAutocomplete).toHaveBeenCalledWith(mocks.searchProviders);
  });

  it("uses the second-consultation endpoint and keeps its independent search state", async () => {
    const audits = [{ nrSeqAnalise: 5482, attendanceIntervalDays: 15 }];
    mocks.searchSecondConsultationAudits.mockResolvedValue({
      audits,
      transactionId: 701,
      searchId: "second-consult-search-1",
      totalCount: 1,
      selectedGuideCount: 2,
      unselectedGuideCount: 3,
      unidentifiedGuideAccountCount: 1,
      serverPaginated: true,
    });
    const { result } = renderHook(() => useAuditTableSearch({ secondConsultation: true }));
    const filters = {
      date_filter: "1",
      date_from: "2026-11-01",
      date_to: "2026-11-18",
      attendance_interval_operator: ">=",
      attendance_interval_days: 15,
    };

    await act(async () => {
      expect(await result.current.search(filters, { pageNumber: 1, pageSize: 10 })).toBe(true);
    });

    expect(mocks.searchSecondConsultationAudits).toHaveBeenCalledWith({
      ...filters,
      page_number: 1,
      page_size: 10,
      page_only: false,
      sort_criteria: [],
    });
    expect(mocks.searchAudits).not.toHaveBeenCalled();
    expect(mocks.getResponsibleGroups).not.toHaveBeenCalled();
    expect(mocks.getAvailableAuditCriteria).not.toHaveBeenCalled();
    expect(result.current.filteredAudits).toBe(audits);
    expect(result.current.guideCounts).toEqual({ selected: 2, unselected: 3, unidentified: 1 });

    await act(async () => {
      expect(await result.current.fetchPage(2, 10)).toBe(true);
    });
    expect(mocks.searchSecondConsultationAudits).toHaveBeenLastCalledWith({
      search_id: "second-consult-search-1",
      page_number: 2,
      page_size: 10,
      page_only: true,
      sort_criteria: [],
    });
    expect(result.current.guideCounts).toEqual({ selected: 2, unselected: 3, unidentified: 1 });

    act(() => result.current.persistSearchState());
    expect(JSON.parse(applicationState.get(SECOND_CONSULTATION_AUDIT_SEARCH_STATE_KEY))).toEqual(
      expect.objectContaining({
        audits,
        transactionId: 701,
        searchId: "second-consult-search-1",
        guideCounts: { selected: 2, unselected: 3, unidentified: 1 },
        apiFilters: expect.objectContaining(filters),
      }),
    );
    expect(applicationState.get(AUDIT_TABLE_SEARCH_STATE_KEY)).toBeNull();
  });

  it("exposes a safe error for a failed second-consultation search and clears it on success", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.searchSecondConsultationAudits.mockRejectedValueOnce(
      Object.assign(new Error("ORA-20011: detalhe interno"), { status: 422 }),
    );
    const { result } = renderHook(() => useAuditTableSearch({ secondConsultation: true }));

    await act(async () => {
      expect(await result.current.search({ date_from: "2026-11-01", date_to: "2026-11-30" })).toBe(
        false,
      );
    });
    expect(result.current.searchError).toBe(
      "Os filtros não foram aceitos. Revise as datas e a quantidade de dias; os resultados da última pesquisa foram mantidos.",
    );

    mocks.searchSecondConsultationAudits.mockResolvedValueOnce({ audits: [] });
    await act(async () => {
      expect(await result.current.search({ date_from: "2026-11-01", date_to: "2026-11-30" })).toBe(
        true,
      );
    });
    expect(result.current.searchError).toBe("");
  });

  it("restores pagination, filters, transaction and server search metadata", () => {
    applicationState.set(
      AUDIT_TABLE_SEARCH_STATE_KEY,
      JSON.stringify({
        audits: [{ nrSeqAnalise: 3702 }],
        transactionId: 431,
        searchId: "search-1",
        totalCount: 57,
        serverPaginated: true,
        currentPage: 3,
        itemsPerPage: 25,
        filters: { numeroAuditoria: "3702" },
        apiFilters: { nr_seq_analise: 3702 },
      }),
    );
    const { result } = renderHook(() => useAuditTableSearch());

    expect(result.current.filteredAudits).toEqual([{ nrSeqAnalise: 3702 }]);
    expect(result.current.transactionId).toBe(431);
    expect(result.current.searchId).toBe("search-1");
    expect(result.current.totalCount).toBe(57);
    expect(result.current.serverPaginated).toBe(true);
    expect(result.current.initialPage).toBe(3);
    expect(result.current.initialItemsPerPage).toBe(25);
    expect(result.current.lastFilters).toEqual({ numeroAuditoria: "3702" });
  });

  it("converts UI filters, searches, and persists the returned search state", async () => {
    const audits = [{ nrSeqAnalise: 3702 }];
    mocks.searchAudits.mockResolvedValue({
      audits,
      transactionId: 431,
      searchId: "search-2",
      totalCount: 38,
      serverPaginated: true,
    });
    const { result } = renderHook(() => useAuditTableSearch());
    const filters = {
      numeroAuditoria: " 3702 ",
      tipo: "P",
      grupoAuditor: "10",
      papelGrupo: "ENF",
      auditorResponsibility: "2",
      numeroLote: "44",
      protocoloLote: "987",
      lotePrestador: " ABC ",
      codBeneficiario: " B1 ",
      codPrestador: " P1 ",
      situacao: ["P", "A"],
      tipoBeneficiario: "T",
      tipoValor: "C",
      valorOriginalDe: "1.234,56",
      valorOriginalAte: "2,50",
      numeroGuiaOperadora: " 991 ",
      dataPesquisa: "4",
      periodoPesquisa: "2026-11-01",
      periodoConta: "2026-11-30",
    };
    const sortCriteria = [{ columnId: "batch", direction: "desc" }];

    await act(async () => {
      expect(
        await result.current.search(filters, { pageNumber: 2, pageSize: 25, sortCriteria }),
      ).toBe(true);
    });

    expect(mocks.searchAudits).toHaveBeenCalledWith({
      nr_seq_analise: 3702,
      criterion_sequence: null,
      guide_type: "P",
      responsible_group: 10,
      group_role: "ENF",
      analysis_situation: 2,
      batch_number: 44,
      batch_protocol: 987,
      provider_protocol: "ABC",
      beneficiary_code: "B1",
      provider_code: "P1",
      status_codes: ["P", "A"],
      analysis_origin_scope: "T",
      value_filter: "C",
      amount_from: 1234.56,
      amount_to: 2.5,
      operator_guide: "991",
      date_filter: "4",
      date_from: "2026-11-01",
      date_to: "2026-11-30",
      page_number: 2,
      page_size: 25,
      page_only: false,
      sort_criteria: [{ column_id: "batch", direction: "desc" }],
    });
    expect(result.current.filteredAudits).toBe(audits);
    expect(result.current.selectedAuditNumber).toBeNull();
    expect(result.current.lastFilters).toBe(filters);

    act(() => result.current.setSelectedAuditNumber(3702));
    act(() => result.current.persistSearchState({ currentPage: 4, itemsPerPage: 25 }));
    const persisted = JSON.parse(applicationState.get(AUDIT_TABLE_SEARCH_STATE_KEY));
    expect(persisted).toEqual(
      expect.objectContaining({
        audits,
        transactionId: 431,
        searchId: "search-2",
        totalCount: 38,
        serverPaginated: true,
        currentPage: 4,
        itemsPerPage: 25,
        filters,
        apiFilters: expect.objectContaining({
          nr_seq_analise: 3702,
          criterion_sequence: null,
          sort_criteria: [{ column_id: "batch", direction: "desc" }],
        }),
      }),
    );
  });

  it("recovers an expired server search by re-running the last filters", async () => {
    applicationState.set(
      AUDIT_TABLE_SEARCH_STATE_KEY,
      JSON.stringify({
        searchId: "expired-search",
        apiFilters: { nr_seq_analise: 3702, sort_criteria: [] },
      }),
    );
    const expiredSearch = Object.assign(new Error("expirado"), { status: 409 });
    mocks.searchAudits
      .mockRejectedValueOnce(expiredSearch)
      .mockResolvedValueOnce({ audits: [{ nrSeqAnalise: 3702 }], totalCount: 1 });
    const { result } = renderHook(() => useAuditTableSearch());

    await act(async () => {
      expect(
        await result.current.fetchPage(2, 10, [{ columnId: "auditNumber", direction: "asc" }]),
      ).toBe(true);
    });

    expect(mocks.searchAudits).toHaveBeenNthCalledWith(1, {
      search_id: "expired-search",
      page_number: 2,
      page_size: 10,
      page_only: true,
      sort_criteria: [{ column_id: "auditNumber", direction: "asc" }],
    });
    expect(mocks.searchAudits).toHaveBeenNthCalledWith(2, {
      nr_seq_analise: 3702,
      sort_criteria: [{ column_id: "auditNumber", direction: "asc" }],
      page_number: 2,
      page_size: 10,
      page_only: false,
    });
    expect(result.current.filteredAudits).toEqual([{ nrSeqAnalise: 3702 }]);
  });

  it("ignores concurrent requests and reports failures without leaving the loading state active", async () => {
    let resolveSearch;
    mocks.searchAudits.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        }),
    );
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useAuditTableSearch());
    let firstRequest;

    act(() => {
      firstRequest = result.current.search({});
    });
    expect(result.current.isSearching).toBe(true);
    await act(async () => {
      expect(await result.current.search({})).toBe(false);
      resolveSearch({ audits: [] });
      await firstRequest;
    });
    expect(result.current.isSearching).toBe(false);

    mocks.searchAudits.mockRejectedValueOnce(new Error("indisponível"));
    await act(async () => {
      expect(await result.current.search({})).toBe(false);
    });
    expect(result.current.isSearching).toBe(false);
    expect(consoleError).toHaveBeenCalled();
  });

  it("does nothing without an active search and returns false on unrecoverable page errors", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useAuditTableSearch());
    await act(async () => {
      expect(await result.current.fetchPage(2, 10)).toBe(false);
    });
    expect(mocks.searchAudits).not.toHaveBeenCalled();

    applicationState.set(
      AUDIT_TABLE_SEARCH_STATE_KEY,
      JSON.stringify({ searchId: "search-1", apiFilters: { nr_seq_analise: 1 } }),
    );
    const { result: persistedResult } = renderHook(() => useAuditTableSearch());
    mocks.searchAudits.mockRejectedValueOnce(new Error("erro de paginação"));
    await act(async () => {
      expect(await persistedResult.current.fetchPage(2, 10)).toBe(false);
    });
    expect(consoleError).toHaveBeenCalledWith("Erro ao paginar auditorias:", expect.any(Error));

    const conflict = Object.assign(new Error("conflito"), { status: 409 });
    mocks.searchAudits.mockRejectedValueOnce(conflict).mockRejectedValueOnce(new Error("falha"));
    await act(async () => {
      expect(await persistedResult.current.fetchPage(2, 10)).toBe(false);
    });
    expect(consoleError).toHaveBeenCalledWith(
      "Erro ao renovar a pesquisa de auditorias:",
      expect.any(Error),
    );
  });
});

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SecondConsultationAuditFilters from "./SecondConsultationAuditFilters";

afterEach(cleanup);

describe("SecondConsultationAuditFilters", () => {
  it("submits attendance dates and a day comparator", async () => {
    const onFilter = vi.fn().mockResolvedValue(true);
    render(
      <SecondConsultationAuditFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Atendimento de"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-11-18" },
    });
    fireEvent.change(screen.getByLabelText("Comparador do intervalo"), {
      target: { value: ">=" },
    });
    fireEvent.change(screen.getByLabelText("Dias"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() =>
      expect(onFilter).toHaveBeenCalledWith({
        provider_code: null,
        provider_name: null,
        date_from: "2026-11-01",
        date_to: "2026-11-18",
        attendance_interval_operator: ">=",
        attendance_interval_days: 15,
      }),
    );
  });

  it("requires both the comparator and day value", () => {
    const onFilter = vi.fn();
    render(
      <SecondConsultationAuditFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Dias"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    expect(onFilter).not.toHaveBeenCalled();
    expect(
      screen.getByText("Informe o comparador e os dias para filtrar o intervalo."),
    ).toBeInTheDocument();
  });

  it("rejects day limits that exceed the backend integer range", () => {
    const onFilter = vi.fn();
    render(
      <SecondConsultationAuditFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Comparador do intervalo"), {
      target: { value: "=" },
    });
    fireEvent.change(screen.getByLabelText("Dias"), {
      target: { value: "2147483648" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    expect(onFilter).not.toHaveBeenCalled();
    expect(
      screen.getByText("A quantidade de dias deve ser menor ou igual a 2.147.483.647."),
    ).toBeInTheDocument();
  });

  it("resume os filtros aplicados em vez dos valores ainda não pesquisados", () => {
    const { container } = render(
      <SecondConsultationAuditFilters
        onFilter={vi.fn()}
        isSearching={false}
        initialFilters={null}
        appliedFilters={{
          provider_name: "Prestador confirmado",
          provider_code: "10014",
          date_from: "2026-11-01",
          date_to: "2026-11-18",
          attendance_interval_operator: ">=",
          attendance_interval_days: 15,
        }}
      />,
    );

    fireEvent.change(screen.getByLabelText("Atendimento de"), {
      target: { value: "2026-11-20" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ocultar filtros" }));

    const summary = container.querySelector(".filters-summary-list");
    expect(summary).toHaveTextContent("Prestador confirmado");
    expect(summary).toHaveTextContent("01/11/2026");
    expect(summary).not.toHaveTextContent("20/11/2026");
  });

  it("restores saved interval filters when reopened", () => {
    render(
      <SecondConsultationAuditFilters
        onFilter={vi.fn()}
        isSearching={false}
        initialFilters={{
          date_from: "2026-10-01",
          date_to: "2026-10-31",
          attendance_interval_operator: "<=",
          attendance_interval_days: 21,
        }}
      />,
    );

    expect(screen.getByLabelText("Atendimento de")).toHaveValue("2026-10-01");
    expect(screen.getByLabelText("Comparador do intervalo")).toHaveValue("<=");
    expect(screen.getByLabelText("Dias")).toHaveValue("21");
  });

  it("requires selection of a typed provider and submits its code", async () => {
    const onFilter = vi.fn().mockResolvedValue(true);
    const autocomplete = {
      suggestions: [{ id: "10014", code: "10014", name: "Prestador Exemplo" }],
      isSearching: false,
      onSearch: vi.fn(),
      onSelect: vi.fn(),
    };
    render(
      <SecondConsultationAuditFilters onFilter={onFilter} providerAutocomplete={autocomplete} />,
    );
    fireEvent.change(screen.getByLabelText("Prestador"), { target: { value: "Prestador" } });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    expect(onFilter).not.toHaveBeenCalled();
    expect(screen.getByText("Selecione um prestador da lista.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Prestador Exemplo (10014)" }));
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    await waitFor(() =>
      expect(onFilter).toHaveBeenCalledWith(
        expect.objectContaining({
          provider_code: "10014",
          provider_name: "Prestador Exemplo",
        }),
      ),
    );
    expect(screen.queryByLabelText("Data de referência")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Nº auditoria")).not.toBeInTheDocument();
  });
});

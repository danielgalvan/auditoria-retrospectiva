import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SecondConsultationAuditFilters from "./SecondConsultationAuditFilters";

afterEach(cleanup);

describe("SecondConsultationAuditFilters", () => {
  it("submits reference dates and inclusive interval bounds", async () => {
    const onFilter = vi.fn().mockResolvedValue(true);
    render(
      <SecondConsultationAuditFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Data de referência"), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText("Período de pesquisa de"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-11-18" },
    });
    fireEvent.change(screen.getByLabelText("Intervalo mínimo (dias)"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Intervalo máximo (dias)"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() =>
      expect(onFilter).toHaveBeenCalledWith({
        nr_seq_analise: null,
        date_filter: "4",
        date_from: "2026-11-01",
        date_to: "2026-11-18",
        attendance_interval_days_from: 0,
        attendance_interval_days_to: 15,
      }),
    );
  });

  it("does not search when interval bounds are reversed", () => {
    const onFilter = vi.fn();
    render(
      <SecondConsultationAuditFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Intervalo mínimo (dias)"), {
      target: { value: "16" },
    });
    fireEvent.change(screen.getByLabelText("Intervalo máximo (dias)"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    expect(onFilter).not.toHaveBeenCalled();
    expect(
      screen.getByText("O limite final deve ser igual ou maior que o inicial."),
    ).toBeInTheDocument();
  });

  it("restores saved interval filters when reopened", () => {
    render(
      <SecondConsultationAuditFilters
        onFilter={vi.fn()}
        isSearching={false}
        initialFilters={{
          date_filter: "2",
          date_from: "2026-10-01",
          date_to: "2026-10-31",
          attendance_interval_days_from: 7,
          attendance_interval_days_to: 21,
        }}
      />,
    );

    expect(screen.getByLabelText("Data de referência")).toHaveValue("2");
    expect(screen.getByLabelText("Intervalo mínimo (dias)")).toHaveValue("7");
    expect(screen.getByLabelText("Intervalo máximo (dias)")).toHaveValue("21");
  });
});

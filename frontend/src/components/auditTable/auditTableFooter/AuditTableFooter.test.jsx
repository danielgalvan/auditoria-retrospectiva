import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe, expect, it, vi } from "vitest";

import AuditTableFooter from "./AuditTableFooter";

afterEach(() => cleanup());

function renderFooter(overrides = {}) {
  const props = {
    total: 25,
    currentPage: 1,
    itemsPerPage: 10,
    onPageChange: vi.fn(),
    onItemsPerPageChange: vi.fn(),
    ...overrides,
  };

  return { ...render(<AuditTableFooter {...props} />), props };
}

describe("AuditTableFooter", () => {
  it("exibe os tempos da análise quando informados", () => {
    render(
      <AuditTableFooter
        total={3}
        currentPage={1}
        itemsPerPage={10}
        onPageChange={vi.fn()}
        onItemsPerPageChange={vi.fn()}
        analysisTiming={{
          groupAnalysisTime: "00:43:06",
          auditorAnalysisTime: "00:43:06",
          totalAnalysisTime: "255:15:24",
        }}
      />,
    );

    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo do grupo: 00:43:06",
    );
    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo do auditor: 00:43:06",
    );
    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo total da análise: 255:15:24",
    );
  });

  it("respeita os limites anterior/próxima e permite selecionar outra página", () => {
    const { props, rerender } = renderFooter();

    const previous = screen.getByRole("button", { name: "Página anterior" });
    const next = screen.getByRole("button", { name: "Próxima página" });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    fireEvent.click(previous);
    expect(props.onPageChange).not.toHaveBeenCalled();
    fireEvent.click(next);
    expect(props.onPageChange).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    expect(props.onPageChange).toHaveBeenLastCalledWith(3);

    props.onPageChange.mockClear();
    rerender(<AuditTableFooter {...props} currentPage={3} />);
    expect(screen.getByRole("button", { name: "Próxima página" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(props.onPageChange).not.toHaveBeenCalled();
  });

  it("mostra reticências e páginas próximas quando existem muitas páginas", () => {
    renderFooter({ total: 200, currentPage: 10 });

    expect(screen.getAllByText("...")).toHaveLength(2);
    for (const page of ["1", "2", "3", "9", "10", "11", "20"]) {
      expect(screen.getByRole("button", { name: page })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "15" })).not.toBeInTheDocument();
  });

  it("informa lista vazia sem renderizar controles de paginação", () => {
    renderFooter({ total: 0 });

    expect(screen.getByText("Exibindo 0 resultados")).toBeInTheDocument();
    expect(screen.getByText("0 registros encontrados")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("envia a quantidade numérica selecionada para o componente pai", () => {
    const { props } = renderFooter();

    fireEvent.change(screen.getByLabelText("Itens por página:"), {
      target: { value: "50" },
    });

    expect(props.onItemsPerPageChange).toHaveBeenCalledWith(50);
  });
});

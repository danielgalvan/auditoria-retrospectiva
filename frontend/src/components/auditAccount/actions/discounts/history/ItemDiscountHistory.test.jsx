import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ItemDiscountHistory from "./ItemDiscountHistory";

afterEach(cleanup);

describe("ItemDiscountHistory", () => {
  it("não mostra ação quando o item ainda não tem histórico", () => {
    const { container } = render(<ItemDiscountHistory item={{ discountHistory: [] }} />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("button", { name: "Histórico" })).not.toBeInTheDocument();
  });

  it("abre o histórico em ordem cronológica inversa e permite fechá-lo", () => {
    const item = {
      discountHistory: [
        {
          action: "Glosa aplicada",
          date: "01/09/2026 10:00",
          reasonDescription: "Divergência de quantidade",
          notes: "Primeira análise",
          quantity: 2,
          value: "R$ 10,00",
        },
        {
          action: "Glosa revertida",
          date: "02/09/2026 11:00",
          reasonDescription: "Sem motivo informado",
          quantity: 2,
          value: "R$ 10,00",
        },
      ],
    };
    const onRowClick = vi.fn();
    render(
      <div onClick={onRowClick}>
        <ItemDiscountHistory item={item} />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));

    const dialog = screen.getByRole("dialog", { name: "Histórico da glosa" });
    const entries = [...dialog.querySelectorAll(".item-discount-history-entry")];
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveTextContent("Glosa revertida");
    expect(entries[0]).toHaveTextContent("02/09/2026 11:00");
    expect(entries[0]).toHaveTextContent("Sem motivo informado");
    expect(entries[1]).toHaveTextContent("Glosa aplicada");
    expect(entries[1]).toHaveTextContent("Primeira análise");
    expect(onRowClick).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog", { name: "Histórico da glosa" })).not.toBeInTheDocument();
  });
});

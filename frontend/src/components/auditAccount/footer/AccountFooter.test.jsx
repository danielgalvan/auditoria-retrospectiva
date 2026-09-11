import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AccountFooter from "./AccountFooter";

describe("AccountFooter", () => {
  it("exibe totais zerados quando não há itens", () => {
    render(<AccountFooter items={[]} />);

    expect(screen.getByText("Quantidade total").nextElementSibling).toHaveTextContent("0");
    expect(screen.getAllByText(/R\$\s*0,00/)).toHaveLength(3);
    expect(screen.queryByText("Informar Valor")).not.toBeInTheDocument();
  });
});

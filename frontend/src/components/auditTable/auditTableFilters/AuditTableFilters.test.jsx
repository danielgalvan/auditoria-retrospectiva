import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditTableFilters from "./AuditTableFilters";

const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  restoreDialogMethod("showModal", originalShowModal);
  restoreDialogMethod("close", originalClose);
});

function restoreDialogMethod(name, descriptor) {
  if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
  else delete HTMLDialogElement.prototype[name];
}

describe("AuditTableFilters", () => {
  it("aplica os filtros preenchidos e recolhe o painel quando a busca termina", async () => {
    const onFilter = vi.fn().mockResolvedValue(true);
    render(
      <AuditTableFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={{ numeroAuditoria: "9885", tipo: "3" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(onFilter).toHaveBeenCalledOnce());
    expect(onFilter).toHaveBeenCalledWith(
      expect.objectContaining({ numeroAuditoria: "9885", tipo: "3" }),
    );
    expect(screen.getByRole("button", { name: "Abrir filtros" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText("2 filtros selecionados")).toBeInTheDocument();
  });

  it("limpa os campos e pesquisa novamente por padrão", async () => {
    const onFilter = vi.fn().mockResolvedValue(true);
    render(
      <AuditTableFilters
        onFilter={onFilter}
        isSearching={false}
        initialFilters={{ numeroAuditoria: "9885", numeroLote: "42" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtro" }));

    await waitFor(() =>
      expect(onFilter).toHaveBeenCalledWith(
        expect.objectContaining({ numeroAuditoria: "", numeroLote: "", tipo: "" }),
      ),
    );
    expect(screen.getByLabelText("Nº auditoria")).toHaveValue("");
    expect(screen.getByLabelText("Número do lote")).toHaveValue("");
  });

  it("mantém o painel aberto quando a busca não confirma sucesso", async () => {
    const onFilter = vi.fn().mockResolvedValue(false);
    render(<AuditTableFilters onFilter={onFilter} isSearching={false} />);

    fireEvent.click(screen.getByLabelText("Fechar filtro automaticamente"));
    fireEvent.change(screen.getByLabelText("Nº auditoria"), { target: { value: "9885" } });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(onFilter).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "Ocultar filtros" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByLabelText("Fechar filtro automaticamente")).not.toBeChecked();
  });

  it("impede nova busca enquanto a pesquisa está em andamento", () => {
    const onFilter = vi.fn();
    render(<AuditTableFilters onFilter={onFilter} isSearching />);

    expect(screen.getByRole("button", { name: "Pesquisando…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Limpar filtro" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisando…" }));

    expect(onFilter).not.toHaveBeenCalled();
  });

  it("alterna o painel de filtros pelo botão do cabeçalho", () => {
    render(<AuditTableFilters onFilter={vi.fn()} isSearching={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Ocultar filtros" }));
    expect(screen.getByRole("button", { name: "Abrir filtros" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByLabelText("Nº auditoria")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Ocultar filtros" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByLabelText("Nº auditoria")).toBeInTheDocument();
  });

  it("abre e fecha o resumo completo dos filtros selecionados", () => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: function () {
        this.setAttribute("open", "");
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value: function () {
        this.removeAttribute("open");
      },
    });
    render(
      <AuditTableFilters
        onFilter={vi.fn()}
        isSearching={false}
        initialFilters={{
          numeroAuditoria: "9885",
          numeroLote: "1091",
          tipo: "3",
          protocoloLote: "42",
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ocultar filtros" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver todos os 4 filtros selecionados" }));

    const dialog = screen.getByRole("dialog", { name: "Filtros selecionados" });
    expect(dialog).toHaveAttribute("open");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(4);
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    expect(dialog).not.toHaveAttribute("open");
  });
});

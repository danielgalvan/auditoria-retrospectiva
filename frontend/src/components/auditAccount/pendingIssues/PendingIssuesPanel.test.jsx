import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssuesPanel from "./PendingIssuesPanel";

afterEach(cleanup);

describe("PendingIssuesPanel", () => {
  it("agrupa pendências pelo item e permite recolher o card", () => {
    const onSelectIssue = vi.fn();
    const items = [
      {
        accountNumber: "15",
        procedureAccountId: "10",
        number: "10101039",
        type: "Consulta em Pronto Socorro",
      },
      {
        accountNumber: "15",
        materialAccountId: "20",
        number: "M-20",
        type: "Material de teste",
      },
    ];
    const issues = [
      { id: "1", accountNumber: "15", procedureAccountId: "10", title: "Pendência 1" },
      { id: "2", accountNumber: "15", procedureAccountId: "10", title: "Pendência 2" },
      { id: "3", accountNumber: "15", materialAccountId: "20", title: "Pendência 3" },
    ];
    render(<PendingIssuesPanel issues={issues} items={items} onSelectIssue={onSelectIssue} />);

    const procedureCard = screen.getByRole("button", {
      name: /10101039 — Consulta em Pronto Socorro.*Conta 15.*2/,
    });
    expect(procedureCard).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Pendência 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pendência 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pendência 3" })).toBeInTheDocument();

    fireEvent.click(procedureCard);

    expect(procedureCard).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Pendência 1" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pendência 3" }));
    expect(onSelectIssue).toHaveBeenCalledWith(issues[2]);
  });

  it("mostra títulos e estado sem expor o texto livre e navega ao selecionar", () => {
    const onSelectIssue = vi.fn();
    const issue = {
      id: "8",
      title: "Conferir quantidade",
      text: "Texto que fica somente no gerenciamento.",
      resolved: false,
    };
    render(<PendingIssuesPanel issues={[issue]} onSelectIssue={onSelectIssue} />);

    expect(screen.getByRole("heading", { name: "Pendências 1" })).toBeInTheDocument();
    expect(
      screen.getByText("1", { selector: ".registered-pending-issues-count" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: issue.title })).toBeInTheDocument();
    expect(screen.queryByText(issue.text)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Pendente")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: issue.title }));
    expect(onSelectIssue).toHaveBeenCalledWith(issue);
  });

  it("mantém pendências resolvidas com sinalização verde e apresenta estados de carga e erro", () => {
    const { rerender } = render(
      <PendingIssuesPanel issues={[{ id: "9", title: "Resolvida", resolved: true }]} />,
    );
    expect(screen.getByLabelText("Resolvida")).toHaveClass("is-resolved");

    rerender(<PendingIssuesPanel isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando pendências");

    rerender(<PendingIssuesPanel error="Falha ao carregar" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar");
  });
});

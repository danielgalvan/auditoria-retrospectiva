import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssuesPanel from "./PendingIssuesPanel";

afterEach(cleanup);

describe("PendingIssuesPanel", () => {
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

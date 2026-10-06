import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AuditMessageStatusLegend, { AuditMessageStatusIndicator } from "./AuditMessageStatusLegend";

afterEach(cleanup);

describe("AuditMessageStatusLegend", () => {
  it("exibe e fecha a legenda por botão, clique externo ou Escape", () => {
    render(<AuditMessageStatusLegend />);
    const toggle = screen.getByRole("button", { name: "Mostrar legendas" });

    fireEvent.click(toggle);
    expect(
      screen.getByRole("dialog", { name: "Legendas de status de mensagem" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(toggle);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Fechar legendas" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("usa fallback acessível para um status desconhecido", () => {
    render(<AuditMessageStatusIndicator status="INEXISTENTE" />);
    expect(screen.getByLabelText("Status não informado")).toHaveStyle({
      "--message-status-color": "#a4a4a4",
    });
  });
});

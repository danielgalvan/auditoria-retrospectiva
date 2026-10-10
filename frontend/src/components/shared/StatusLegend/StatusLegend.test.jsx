import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import StatusLegend from "./StatusLegend";

afterEach(cleanup);

describe("StatusLegend", () => {
  it("fecha ao clicar fora da legenda", () => {
    render(<StatusLegend statuses={[{ code: "A", label: "Em análise", color: "red" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));

    expect(screen.getByRole("dialog", { name: "Legendas de status" })).toBeInTheDocument();
    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole("dialog", { name: "Legendas de status" })).not.toBeInTheDocument();
  });

  it("fecha com Escape e aceita catálogos no formato de objeto", () => {
    render(
      <StatusLegend
        ariaLabel="Situações da análise"
        statuses={{ analysis: { label: "Em auditoria", color: "green" } }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));

    expect(screen.getByRole("dialog", { name: "Situações da análise" })).toHaveTextContent(
      "Em auditoria",
    );
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "Situações da análise" })).not.toBeInTheDocument();
  });

  it("fecha pelo botão interno sem fechar ao clicar dentro do conteúdo", () => {
    render(<StatusLegend statuses={[{ value: "P", color: "orange" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));
    fireEvent.mouseDown(screen.getByText("P"));

    expect(screen.getByRole("dialog", { name: "Legendas de status" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar legendas" }));

    expect(screen.queryByRole("dialog", { name: "Legendas de status" })).not.toBeInTheDocument();
  });
});

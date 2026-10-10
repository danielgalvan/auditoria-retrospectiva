import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AuditGroupDetailsTable from "./AuditGroupDetailsTable";

afterEach(cleanup);

describe("AuditGroupDetailsTable", () => {
  it("reordena colunas por arrasto", () => {
    const dataTransfer = {
      effectAllowed: "",
      dropEffect: "",
      setData: () => {},
      getData: () => "groupName",
    };
    render(<AuditGroupDetailsTable rows={[]} />);

    const headers = screen.getAllByRole("columnheader");
    fireEvent.dragStart(headers[0], { dataTransfer });
    fireEvent.dragOver(headers[2], { dataTransfer });
    fireEvent.drop(headers[2], { dataTransfer });

    expect(
      screen
        .getAllByRole("columnheader")
        .map((header) => header.title)
        .slice(0, 3),
    ).toEqual(["Tempo análise", "Ordem", "Grupo"]);
  });

  it("redimensiona uma coluna ao arrastar seu controle", () => {
    render(<AuditGroupDetailsTable rows={[]} />);
    const groupHeader = screen
      .getAllByRole("columnheader")
      .find((header) => header.title === "Grupo");
    const resizeHandle = screen.getByRole("button", { name: "Redimensionar coluna Grupo" });

    fireEvent.pointerDown(resizeHandle, { clientX: 10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 60, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 60, pointerId: 1 });

    expect(groupHeader).toHaveStyle({ width: "300px" });
  });
});

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { searchInterchangeProcedures } from "../../../services/interchange/catalogs/interchangeProceduresService";
import { ProcedureSection } from "./InterchangeReportProcedures";

vi.mock("../../../services/interchange/catalogs/interchangeProceduresService", () => ({
  searchInterchangeProcedures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const origins = [{ value: "3", label: "TUSS" }];

function renderProcedureSection(procedure = {}) {
  const onAdd = vi.fn();
  const onRemove = vi.fn();
  const onUpdate = vi.fn();

  render(
    <ProcedureSection
      analysisData={{
        procedures: [{ originCode: "", code: "", description: "", performedAt: "", ...procedure }],
      }}
      dateValidation={null}
      origins={origins}
      onAdd={onAdd}
      onRemove={onRemove}
      onUpdate={onUpdate}
    />,
  );

  return { onAdd, onRemove, onUpdate };
}

describe("ProcedureSection", () => {
  it("encaminha inclusão e exclusão de linhas ao formulário", () => {
    const { onAdd, onRemove } = renderProcedureSection();

    fireEvent.click(screen.getByRole("button", { name: "Adicionar procedimento" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir procedimento" }));

    expect(onAdd).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledWith(0);
  });

  it("limpa os dados dependentes ao trocar a origem e monta o procedimento selecionado", async () => {
    vi.useFakeTimers();
    searchInterchangeProcedures.mockResolvedValue([
      { code: "812", description: "Procedimento selecionável" },
    ]);
    const { onUpdate } = renderProcedureSection();

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
    expect(onUpdate).toHaveBeenLastCalledWith(0, {
      originCode: "3",
      origin: "TUSS",
      code: "",
      description: "",
    });

    fireEvent.change(screen.getByPlaceholderText("Código ou descrição"), {
      target: { value: "procedimento" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
    });

    expect(searchInterchangeProcedures).toHaveBeenCalledWith("3", "procedimento");
    const suggestion = screen.getByRole("button", {
      name: "812 – Procedimento selecionável",
    });
    fireEvent.click(suggestion);

    expect(onUpdate).toHaveBeenLastCalledWith(0, {
      code: "812",
      description: "Procedimento selecionável",
    });
    expect(screen.queryByRole("button", { name: "812 – Procedimento selecionável" })).toBeNull();
    expect(screen.getByPlaceholderText("Código ou descrição")).toHaveValue(
      "812 – Procedimento selecionável",
    );
  });

  it("remove sugestões se a consulta de procedimentos falhar", async () => {
    vi.useFakeTimers();
    searchInterchangeProcedures.mockRejectedValue(new Error("Falha na consulta"));
    renderProcedureSection({ originCode: "3" });

    fireEvent.change(screen.getByPlaceholderText("Código ou descrição"), {
      target: { value: "procedimento" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
    });

    expect(searchInterchangeProcedures).toHaveBeenCalledWith("3", "procedimento");
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});

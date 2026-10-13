import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";

import TissGlosaReasonPicker from "./TissGlosaReasonPicker";

const reasons = [
  { sequence: 105, code: "1005", description: "Atendimento anterior à inclusão" },
  { sequence: 106, code: "1006", description: "Cobrança indevida" },
];

afterEach(cleanup);

function ControlledPicker({ onReasonChange }) {
  const [reasonSequence, setReasonSequence] = useState("");
  return (
    <TissGlosaReasonPicker
      reasons={reasons}
      reasonSequence={reasonSequence}
      onReasonChange={(nextSequence) => {
        onReasonChange(nextSequence);
        setReasonSequence(nextSequence);
      }}
      loading={false}
      loadError=""
    />
  );
}

describe("TissGlosaReasonPicker", () => {
  it("pesquisa por código ou descrição, seleciona e permite limpar o motivo", () => {
    const onReasonChange = vi.fn();
    render(<ControlledPicker onReasonChange={onReasonChange} />);

    const input = screen.getByRole("combobox", { name: "Buscar motivo TISS" });
    expect(input).toHaveAttribute("aria-required", "true");
    fireEvent.change(input, { target: { value: "1006" } });

    const listbox = screen.getByRole("listbox", { name: "Motivos TISS disponíveis" });
    expect(within(listbox).getAllByRole("option")).toHaveLength(1);
    fireEvent.click(within(listbox).getByRole("option"));

    expect(onReasonChange).toHaveBeenCalledWith("106");
    expect(input).toHaveValue("1006 — Cobrança indevida");

    fireEvent.click(screen.getByRole("button", { name: "Limpar motivo TISS" }));
    expect(onReasonChange).toHaveBeenLastCalledWith("");
    expect(input).toHaveValue("");
  });

  it("permite navegar pelas opções com as setas e selecionar com Enter", () => {
    const onReasonChange = vi.fn();
    render(<ControlledPicker onReasonChange={onReasonChange} />);

    const input = screen.getByRole("combobox", { name: "Buscar motivo TISS" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onReasonChange).toHaveBeenCalledWith("105");
    expect(input).toHaveValue("1005 — Atendimento anterior à inclusão");
  });

  it("apresenta estados de carregamento, erro e lista sem correspondências", () => {
    const props = {
      reasons,
      reasonSequence: "",
      onReasonChange: vi.fn(),
      loading: true,
      loadError: "",
    };
    const { rerender } = render(<TissGlosaReasonPicker {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    expect(screen.getByRole("status")).toHaveTextContent("Carregando motivos TISS");

    rerender(<TissGlosaReasonPicker {...props} loading={false} loadError="Falha ao carregar." />);
    expect(screen.getByRole("status")).toHaveTextContent("Falha ao carregar.");
    fireEvent.click(screen.getByRole("button", { name: "Fechar lista de motivos TISS" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    rerender(<TissGlosaReasonPicker {...props} loading={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar motivo TISS" }), {
      target: { value: "inexistente" },
    });
    expect(screen.getByText("Nenhum motivo corresponde à pesquisa.")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("combobox", { name: "Buscar motivo TISS" }), {
      key: "Escape",
    });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("avisa quando não há motivos e fecha ao sair do campo", () => {
    const onReasonChange = vi.fn();
    const fallback = { sequence: 77, code: "9999", description: "Motivo anterior" };
    const { container } = render(
      <>
        <TissGlosaReasonPicker
          reasons={[]}
          reasonSequence="77"
          onReasonChange={onReasonChange}
          loading={false}
          loadError=""
          selectedReasonFallback={fallback}
        />
        <button type="button">Fora do campo</button>
      </>,
    );

    const input = screen.getByRole("combobox", { name: "Buscar motivo TISS" });
    expect(input).toHaveValue("9999 — Motivo anterior (inativo)");
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    expect(screen.getByText("Nenhum motivo TISS está habilitado para uso.")).toBeInTheDocument();

    fireEvent.focus(input);
    fireEvent.blur(input, { relatedTarget: screen.getByRole("button", { name: "Fora do campo" }) });
    expect(container.querySelector('[role="listbox"]')).not.toBeInTheDocument();
  });
});

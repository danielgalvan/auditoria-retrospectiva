import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PdfAttachmentViewer from "./PdfAttachmentViewer";

vi.mock("react-pdf", async () => {
  const { useState } = await import("react");
  return {
    pdfjs: { GlobalWorkerOptions: {} },
    Document: ({ children, error, onLoadError, onLoadSuccess }) => {
      const [failed, setFailed] = useState(false);
      if (failed) return error;
      return (
        <div>
          {children}
          <button type="button" onClick={() => onLoadSuccess({ numPages: 3 })}>
            Simular PDF carregado
          </button>
          <button
            type="button"
            onClick={() => {
              onLoadError(new Error("invalid"));
              setFailed(true);
            }}
          >
            Simular falha de carregamento
          </button>
        </div>
      );
    },
    Page: ({ pageNumber, rotate, width, scale, onRenderError }) => (
      <div
        data-testid={`pdf-page-${pageNumber}`}
        data-page={pageNumber}
        data-rotate={rotate}
        data-width={width}
        data-scale={scale}
      >
        <button type="button" onClick={() => onRenderError(new Error("render failed"))}>
          Simular falha de renderização
        </button>
      </div>
    ),
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PdfAttachmentViewer", () => {
  it("resets document navigation when the file changes and preserves viewer settings", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback) {
          this.callback = callback;
        }

        observe() {
          this.callback([{ contentRect: { width: 632 } }]);
        }

        disconnect() {}
      },
    );
    const { rerender } = render(
      <PdfAttachmentViewer fileUrl="blob:first" fileName="primeiro.pdf" />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Simular PDF carregado" }));
    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom do PDF" }));
    fireEvent.click(screen.getByRole("button", { name: "Girar página 90 graus" }));
    expect(screen.getByText("110%")).toBeVisible();

    rerender(<PdfAttachmentViewer fileUrl="blob:second" fileName="segundo.pdf" />);

    expect(screen.getByRole("spinbutton", { name: "Página atual" })).toHaveValue(1);
    expect(screen.getByText("/ —")).toBeVisible();
    expect(screen.getByText("110%")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Simular PDF carregado" }));
    expect(screen.getByTestId("pdf-page-1")).toHaveAttribute("data-rotate", "90");
  });

  it("navigates pages, changes zoom and rotation, and links to the original file", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback) {
          this.callback = callback;
        }

        observe() {
          this.callback([{ contentRect: { width: 632 } }]);
        }

        disconnect() {}
      },
    );
    render(<PdfAttachmentViewer fileUrl="blob:pdf" fileName="documento.pdf" />);

    expect(screen.getByRole("toolbar", { name: "Controles do PDF" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Baixar documento.pdf" })).toHaveAttribute(
      "download",
      "documento.pdf",
    );
    expect(screen.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Próxima página" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Simular PDF carregado" }));
    await waitFor(() =>
      expect(screen.getByTestId("pdf-page-1")).toHaveAttribute("data-width", "600"),
    );
    expect(screen.getByTestId("pdf-page-2")).toBeInTheDocument();
    expect(screen.getByTestId("pdf-page-3")).toBeInTheDocument();
    expect(screen.getByText("/ 3")).toBeVisible();
    expect(screen.getByRole("button", { name: "Próxima página" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByTestId("pdf-page-2")).toHaveAttribute("data-page", "2");
    fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
    expect(screen.getByTestId("pdf-page-1")).toHaveAttribute("data-page", "1");

    const pageInput = screen.getByRole("spinbutton", { name: "Página atual" });
    fireEvent.change(pageInput, { target: { value: "99" } });
    fireEvent.blur(pageInput);
    expect(pageInput).toHaveValue(3);
    fireEvent.change(pageInput, { target: { value: "-1" } });
    fireEvent.blur(pageInput);
    expect(pageInput).toHaveValue(1);

    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom do PDF" }));
    expect(screen.getByText("110%")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Girar página 90 graus" }));
    expect(screen.getByTestId("pdf-page-1")).toHaveAttribute("data-rotate", "90");
  });

  it("shows errors when loading or rendering a PDF fails", () => {
    render(<PdfAttachmentViewer fileUrl="blob:pdf" fileName="documento.pdf" />);
    fireEvent.click(screen.getByRole("button", { name: "Simular falha de carregamento" }));
    expect(screen.getByText("Não foi possível carregar o PDF.")).toBeVisible();
  });

  it("shows a render error from a loaded page", () => {
    render(<PdfAttachmentViewer fileUrl="blob:pdf" fileName="documento.pdf" />);
    fireEvent.click(screen.getByRole("button", { name: "Simular PDF carregado" }));
    fireEvent.click(
      within(screen.getByTestId("pdf-page-1")).getByRole("button", {
        name: "Simular falha de renderização",
      }),
    );
    expect(screen.getByText("Não foi possível renderizar esta página do PDF.")).toBeVisible();
  });
});

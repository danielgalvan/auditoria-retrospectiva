import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ImageAttachmentViewer from "./ImageAttachmentViewer";

describe("ImageAttachmentViewer", () => {
  it("offers zoom, rotation, fit-to-screen, and download controls", () => {
    render(<ImageAttachmentViewer fileUrl="blob:image" fileName="foto.png" />);

    expect(screen.getByRole("toolbar", { name: "Controles da imagem" })).toBeVisible();
    expect(screen.getByRole("img", { name: "foto.png" })).toHaveAttribute("src", "blob:image");
    expect(screen.getByRole("link", { name: "Baixar foto.png" })).toHaveAttribute(
      "download",
      "foto.png",
    );
    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom da imagem" }));
    expect(screen.getByText("125%")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Girar imagem 90 graus" }));
    expect(screen.getByRole("img", { name: "foto.png" })).toHaveStyle({
      transform: "scale(1.25) rotate(90deg)",
    });
    fireEvent.click(screen.getByRole("button", { name: "Ajustar imagem à tela" }));
    expect(screen.getByText("100%")).toBeVisible();
    expect(screen.getByRole("img", { name: "foto.png" })).toHaveStyle({
      transform: "scale(1) rotate(0deg)",
    });
  });
});

import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import Header from "./Header";
import { updateAuthenticatedProfile } from "../../utils/authenticatedSession";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("Header", () => {
  it("atualiza o perfil exibido quando a sessão troca de perfil", () => {
    sessionStorage.setItem("profileName", "Perfil de Gestão");
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByText("Perfil de Gestão")).toBeInTheDocument();

    act(() => updateAuthenticatedProfile({ profileCode: 20, profileName: "Perfil de Enfermagem" }));

    expect(screen.getByText("Perfil de Enfermagem")).toBeInTheDocument();
    expect(screen.queryByText("Perfil de Gestão")).not.toBeInTheDocument();
  });
});

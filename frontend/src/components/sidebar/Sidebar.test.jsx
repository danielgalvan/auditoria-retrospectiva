import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { ProfileCatalogAccessContext } from "../../contexts/profileCatalogAccess";
import Sidebar from "./Sidebar";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("Sidebar", () => {
  function renderSidebar(path, access = { bootstrapMode: false, canManage: true }) {
    return render(
      <ProfileCatalogAccessContext.Provider value={{ access, loading: false, error: "" }}>
        <MemoryRouter initialEntries={[path]}>
          <Sidebar />
        </MemoryRouter>
      </ProfileCatalogAccessContext.Provider>,
    );
  }

  it("exibe Cadastros no mesmo nível dos itens principais e o ativa na tela de grupos", () => {
    renderSidebar("/cadastros/grupos");

    const catalogsLink = screen.getByRole("link", { name: "Cadastros" });

    expect(catalogsLink).toHaveAttribute("href", "/cadastros/grupos");
    expect(catalogsLink).toHaveAttribute("aria-current", "page");
  });

  it("mantém Cadastros ativo na rota filha da classificação", () => {
    renderSidebar("/cadastros/grupos/10");

    expect(screen.getByRole("link", { name: "Cadastros" })).toHaveAttribute("aria-current", "page");
  });

  it("oculta Cadastros quando o perfil atual não tem papel Gestão", () => {
    renderSidebar("/", { bootstrapMode: false, canManage: false });

    expect(screen.queryByRole("link", { name: "Cadastros" })).not.toBeInTheDocument();
  });

  it("mantém a troca de perfil disponível fora de Cadastros", () => {
    renderSidebar("/trocar-perfil", { bootstrapMode: false, canManage: false });

    expect(screen.getByRole("link", { name: "Trocar Perfil" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("link", { name: "Cadastros" })).not.toBeInTheDocument();
  });
});

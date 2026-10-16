import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { InterfaceConfigurationContext } from "../../contexts/interfaceConfiguration";
import { ProfileCatalogAccessContext } from "../../contexts/profileCatalogAccess";
import CatalogsLayout from "./CatalogsLayout";

afterEach(cleanup);

describe("CatalogsLayout", () => {
  function renderRoute(
    path,
    access = { bootstrapMode: false, canManage: true },
    configuration = { showProfileSwitcher: true, loading: false },
  ) {
    return render(
      <ProfileCatalogAccessContext.Provider value={{ access, loading: false, error: "" }}>
        <InterfaceConfigurationContext.Provider value={configuration}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/cadastros" element={<CatalogsLayout />}>
                <Route path="grupos" element={<p>Classificações</p>} />
                <Route path="grupos/:classificationSequence" element={<p>Grupos</p>} />
                <Route path="perfis" element={<p>Perfis</p>} />
                <Route path="usuarios" element={<p>Papéis por usuário</p>} />
                <Route path="equipe-usuarios" element={<p>Equipe e Usuários</p>} />
                <Route path="ocorrencias" element={<section aria-label="Ocorrências" />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </InterfaceConfigurationContext.Provider>
      </ProfileCatalogAccessContext.Provider>,
    );
  }

  it("exibe o título e a aba Grupos na tela de classificações", () => {
    renderRoute("/cadastros/grupos");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Cadastros e Configurações",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Grupos" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Perfis" })).toHaveAttribute(
      "href",
      "/cadastros/perfis",
    );
    expect(screen.getByRole("link", { name: "Equipe e Usuários" })).toHaveAttribute(
      "href",
      "/cadastros/equipe-usuarios",
    );
    expect(screen.queryByRole("link", { name: "Equipe" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Usuários" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ocorrências" })).toHaveAttribute(
      "href",
      "/cadastros/ocorrencias",
    );
  });

  it("oculta o título e a aba ao abrir uma classificação", () => {
    renderRoute("/cadastros/grupos/10");

    expect(
      screen.queryByRole("heading", { name: "Cadastros e Configurações" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Grupos" })).not.toBeInTheDocument();
    expect(screen.getByText("Grupos")).toBeInTheDocument();
  });

  it("oculta a aba Perfis quando a configuração não permite configurar perfil", () => {
    renderRoute("/cadastros/grupos", undefined, {
      showProfileSwitcher: false,
      loading: false,
    });

    expect(screen.queryByRole("link", { name: "Perfis" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Equipe e Usuários" })).toBeInTheDocument();
  });

  it("avisa que Cadastros está em modo de recuperação sem perfil Gestão", () => {
    renderRoute("/cadastros/perfis", { bootstrapMode: true, canManage: true });

    expect(screen.getByRole("status")).toHaveTextContent("Nenhum papel Gestão está configurado");
    expect(screen.getByRole("link", { name: "Perfis" })).toHaveAttribute("aria-current", "page");
  });
});

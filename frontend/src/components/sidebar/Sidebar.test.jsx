import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProfileCatalogAccessContext } from "../../contexts/profileCatalogAccess";
import Sidebar from "./Sidebar";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  document.body.style.overflow = "";
  delete window.matchMedia;
});

describe("Sidebar", () => {
  function renderSidebar(
    path,
    access = { bootstrapMode: false, canManage: true },
    sidebarProps = {},
  ) {
    return render(
      <ProfileCatalogAccessContext.Provider value={{ access, loading: false, error: "" }}>
        <MemoryRouter initialEntries={[path]}>
          <Sidebar {...sidebarProps} />
        </MemoryRouter>
      </ProfileCatalogAccessContext.Provider>,
    );
  }

  function mockMatchMedia(initialMatches) {
    const changeListeners = new Set();
    const mediaQuery = {
      matches: initialMatches,
      media: "(max-width: 860px)",
      addEventListener: (_event, listener) => changeListeners.add(listener),
      removeEventListener: (_event, listener) => changeListeners.delete(listener),
    };
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => mediaQuery),
    });

    return {
      setMatches(matches) {
        mediaQuery.matches = matches;
        changeListeners.forEach((listener) => listener({ matches }));
      },
    };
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

  it("mantém Auditar ativo nas rotas de uma auditoria", () => {
    renderSidebar("/audits/9885/audit");

    expect(screen.getByRole("link", { name: "Auditar" })).toHaveClass("active");
  });

  it("exibe os dados da conexão e da versão Tasy da sessão", () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    sessionStorage.setItem("database", "Oracle de projetos");
    sessionStorage.setItem("tasyVersion", "dev");
    renderSidebar("/");

    expect(screen.getByText("Oracle de projetos")).toBeInTheDocument();
    expect(screen.getByText("dev")).toBeInTheDocument();
    expect(screen.getByText("OPS Projetos")).toBeInTheDocument();
  });

  it("fecha o menu móvel pelo fundo e pelo link selecionado", () => {
    sessionStorage.setItem("profileRoleName", "Gestão");
    mockMatchMedia(true);
    const onCloseMobileNav = vi.fn();
    const props = { isMobileNavOpen: true, onCloseMobileNav };
    const { rerender } = renderSidebar("/", { bootstrapMode: false, canManage: true }, props);

    const closeButtons = screen.getAllByRole("button", { name: "Fechar menu de navegação" });
    fireEvent.click(closeButtons[0]);
    expect(onCloseMobileNav).toHaveBeenCalledOnce();
    fireEvent.click(closeButtons[1]);
    expect(onCloseMobileNav).toHaveBeenCalledTimes(2);

    onCloseMobileNav.mockClear();
    fireEvent.click(screen.getByRole("link", { name: "Logs" }));
    expect(onCloseMobileNav).toHaveBeenCalledOnce();

    rerender(
      <ProfileCatalogAccessContext.Provider
        value={{ access: { bootstrapMode: false, canManage: true }, loading: false, error: "" }}
      >
        <MemoryRouter initialEntries={["/"]}>
          <Sidebar isMobileNavOpen={false} onCloseMobileNav={onCloseMobileNav} />
        </MemoryRouter>
      </ProfileCatalogAccessContext.Provider>,
    );
    expect(screen.getByRole("complementary")).not.toHaveClass("is-mobile-open");
  });

  it("bloqueia a rolagem enquanto o menu móvel está aberto e fecha com Escape", () => {
    mockMatchMedia(true);
    document.body.style.overflow = "auto";
    const onCloseMobileNav = vi.fn();
    const { unmount } = renderSidebar("/", undefined, {
      isMobileNavOpen: true,
      onCloseMobileNav,
    });

    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCloseMobileNav).toHaveBeenCalledOnce();

    unmount();
    expect(document.body.style.overflow).toBe("auto");
  });

  it("fecha o menu móvel ao voltar para uma largura de desktop", () => {
    const media = mockMatchMedia(true);
    const onCloseMobileNav = vi.fn();
    renderSidebar("/", undefined, { isMobileNavOpen: true, onCloseMobileNav });

    media.setMatches(false);

    expect(onCloseMobileNav).toHaveBeenCalledOnce();
  });

  it("não bloqueia a tela quando a largura já é de desktop", () => {
    mockMatchMedia(false);
    document.body.style.overflow = "auto";
    const onCloseMobileNav = vi.fn();
    renderSidebar("/", undefined, { isMobileNavOpen: true, onCloseMobileNav });

    expect(document.body.style.overflow).toBe("auto");
    expect(onCloseMobileNav).not.toHaveBeenCalled();
  });
});

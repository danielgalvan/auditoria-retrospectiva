import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileCatalogAccessProvider } from "./ProfileCatalogAccessContext";
import { useProfileCatalogAccess } from "./profileCatalogAccess";
import { getProfileCatalogAccess } from "../services/profileAuditorsService";
import { updateAuthenticatedProfile } from "../utils/authenticatedSession";

vi.mock("../services/profileAuditorsService", () => ({
  getProfileCatalogAccess: vi.fn(),
}));

function AccessProbe() {
  const { access, loading, refreshAccess } = useProfileCatalogAccess();

  return (
    <div>
      <p role="status">
        {loading
          ? "Carregando permissão"
          : access?.canManage
            ? "Cadastros permitido"
            : "Cadastros restrito"}
      </p>
      <button type="button" onClick={() => refreshAccess()}>
        Atualizar acesso
      </button>
    </div>
  );
}

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ProfileCatalogAccessProvider", () => {
  it("atualiza a permissão do contexto quando o acesso é consultado novamente", async () => {
    getProfileCatalogAccess
      .mockResolvedValueOnce({ bootstrapMode: false, canManage: true })
      .mockResolvedValueOnce({ bootstrapMode: false, canManage: false });

    render(
      <ProfileCatalogAccessProvider>
        <AccessProbe />
      </ProfileCatalogAccessProvider>,
    );

    expect(await screen.findByText("Cadastros permitido")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar acesso" }));

    expect(await screen.findByText("Cadastros restrito")).toBeInTheDocument();
    expect(getProfileCatalogAccess).toHaveBeenCalledTimes(2);
  });

  it("revalida o acesso a Cadastros imediatamente após a troca de perfil", async () => {
    getProfileCatalogAccess
      .mockResolvedValueOnce({ bootstrapMode: false, canManage: true })
      .mockResolvedValueOnce({ bootstrapMode: false, canManage: false });

    render(
      <ProfileCatalogAccessProvider>
        <AccessProbe />
      </ProfileCatalogAccessProvider>,
    );

    expect(await screen.findByText("Cadastros permitido")).toBeInTheDocument();
    updateAuthenticatedProfile({ profileCode: 20, profileName: "Perfil de Enfermagem" });

    expect(await screen.findByText("Cadastros restrito")).toBeInTheDocument();
    expect(getProfileCatalogAccess).toHaveBeenCalledTimes(2);
  });
});

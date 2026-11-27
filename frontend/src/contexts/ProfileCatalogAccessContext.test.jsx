import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileCatalogAccessProvider } from "./ProfileCatalogAccessContext";
import { useProfileCatalogAccess } from "./profileCatalogAccess";
import { getProfileCatalogAccess } from "../services/admin/profiles/profileAuditorsService";
import { getSecondConsultationAccess } from "../services/audit/listing/secondConsultationAccessService";
import {
  saveAuthenticatedSession,
  updateAuthenticatedProfile,
} from "../utils/authenticatedSession";

vi.mock("../services/audit/listing/secondConsultationAccessService", () => ({
  getSecondConsultationAccess: vi.fn(),
}));
vi.mock("../services/admin/profiles/profileAuditorsService", () => ({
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
  globalThis.applicationState.clear();
});

beforeEach(() => {
  vi.clearAllMocks();
  getSecondConsultationAccess.mockResolvedValue({ canView: false });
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
    saveAuthenticatedSession({
      profile_code: 10,
      profile_name: "Perfil de Gestão",
      profile_role: "G",
    });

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

import { beforeEach, expect, it, vi } from "vitest";

import { getSecondConsultationAccess } from "./secondConsultationAccessService";

const mocks = vi.hoisted(() => {
  const request = vi.fn();
  return {
    request,
    createJsonRequester: vi.fn(() => request),
    getSessionConnectionQuery: vi.fn(() => "connection=OPS"),
  };
});

vi.mock("../../common/apiRequest.js", () => ({
  createJsonRequester: mocks.createJsonRequester,
}));

vi.mock("../../common/apiConfig", () => ({
  getSessionConnectionQuery: mocks.getSessionConnectionQuery,
}));

beforeEach(() => {
  mocks.request.mockClear();
  mocks.getSessionConnectionQuery.mockClear();
  mocks.request.mockResolvedValue({ canAccess: true });
  mocks.getSessionConnectionQuery.mockReturnValue("connection=OPS");
});

it("consulta o acesso da conexão ativa com a mensagem pública configurada", async () => {
  const result = await getSecondConsultationAccess();

  expect(result).toEqual({ canAccess: true });
  expect(mocks.createJsonRequester).toHaveBeenCalledWith(
    "Não foi possível validar o acesso à Segunda Consulta.",
  );
  expect(mocks.getSessionConnectionQuery).toHaveBeenCalledOnce();
  expect(mocks.request).toHaveBeenCalledWith("/audits/second-consultation/access?connection=OPS");
});

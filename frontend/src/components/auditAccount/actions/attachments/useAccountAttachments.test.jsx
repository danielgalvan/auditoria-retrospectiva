import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAuditAttachmentContent,
  getAuditAttachments,
} from "../../../../services/attachments/auditAttachmentsService";
import {
  formatAttachmentDate,
  isPreviewable,
  useAccountAttachments,
} from "./useAccountAttachments";

vi.mock("../../../../services/attachments/auditAttachmentsService", () => ({
  addAuditAttachment: vi.fn(),
  deleteAuditAttachment: vi.fn(),
  getAuditAttachmentContent: vi.fn(),
  getAuditAttachments: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("useAccountAttachments", () => {
  it("formats dates and identifies previewable extensions", () => {
    expect(formatAttachmentDate("05/10/2026 12:45")).toBe("05/10/2026");
    expect(formatAttachmentDate("")).toBe("Data não informada");
    expect(isPreviewable({ fileName: "doc.PDF" })).toBe(true);
    expect(isPreviewable({ fileName: "arquivo.xls" })).toBe(false);
  });

  it("loads attachments and reports list failures", async () => {
    getAuditAttachments.mockResolvedValueOnce([{ sequence: 44, fileName: "a.png", hasFile: true }]);
    getAuditAttachmentContent.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    const { result, rerender } = renderHook(({ audit }) => useAccountAttachments(audit), {
      initialProps: { audit: 9885 },
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.attachments).toHaveLength(1);
    expect(getAuditAttachments).toHaveBeenCalledWith(9885);

    getAuditAttachments.mockRejectedValueOnce(new Error("Falha na consulta"));
    rerender({ audit: 9886 });
    await waitFor(() => expect(result.current.listError).toBe("Falha na consulta"));
    expect(result.current.isLoading).toBe(false);
  });

  it("loads and revokes preview URLs, and supports retrying the same attachment", async () => {
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn().mockReturnValue("blob:preview"),
      revokeObjectURL,
    });
    getAuditAttachments.mockResolvedValueOnce([{ sequence: 44, fileName: "a.png", hasFile: true }]);
    getAuditAttachmentContent.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    const { result, unmount } = renderHook(() => useAccountAttachments(9885));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await waitFor(() => expect(result.current.preview?.url).toBe("blob:preview"));
    expect(result.current.preview.mediaType).toBe("image/png");
    expect(result.current.isPreviewLoading).toBe(false);

    act(() => result.current.previewAttachment(result.current.attachments[0]));
    await waitFor(() => expect(getAuditAttachmentContent).toHaveBeenCalledTimes(2));
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });

  it("sets PDF preview type and reports preview failures", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn().mockReturnValue("blob:pdf"),
      revokeObjectURL: vi.fn(),
    });
    getAuditAttachments.mockResolvedValueOnce([{ sequence: 7, fileName: "a.pdf", hasFile: true }]);
    getAuditAttachmentContent.mockResolvedValueOnce(
      new Blob(["data"], { type: "application/octet-stream" }),
    );
    const { result } = renderHook(() => useAccountAttachments(9885));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(result.current.preview?.url).toBe("blob:pdf"));
    expect(result.current.preview.mediaType).toBe("application/pdf");

    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 8, fileName: "bad.png", hasFile: true },
    ]);
    getAuditAttachmentContent.mockRejectedValueOnce(new Error("Falha na prévia"));
    const { result: failed } = renderHook(() => useAccountAttachments(9886));
    await waitFor(() => expect(failed.current.isLoading).toBe(false));
    await waitFor(() => expect(failed.current.previewError).toBe("Falha na prévia"));
    expect(failed.current.isPreviewLoading).toBe(false);
  });

  it("adds an attachment, clears the input and reports upload errors", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 10, fileName: "old.png", hasFile: true },
    ]);
    getAuditAttachmentContent.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    addAuditAttachment.mockResolvedValueOnce({ sequence: 12, fileName: "new.png", hasFile: true });
    const { result } = renderHook(() => useAccountAttachments(9885));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const file = new File(["new"], "new.png");
    const event = { currentTarget: { files: [file], value: "selected" } };
    await act(() => result.current.handleAttachmentSelected(event));
    expect(event.currentTarget.value).toBe("");
    expect(result.current.attachments.map(({ sequence }) => sequence)).toEqual([12, 10]);
    expect(result.current.isAdding).toBe(false);

    addAuditAttachment.mockRejectedValueOnce(new Error("Falha no upload"));
    await act(() =>
      result.current.handleAttachmentSelected({
        currentTarget: { files: [file], value: "selected" },
      }),
    );
    expect(result.current.addError).toBe("Falha no upload");

    await act(() =>
      result.current.handleAttachmentSelected({ currentTarget: { files: [], value: "selected" } }),
    );
    expect(addAuditAttachment).toHaveBeenCalledTimes(2);
  });

  it("deletes attachments and reports failures while respecting read-only mode", async () => {
    getAuditAttachments.mockResolvedValueOnce([
      { sequence: 44, fileName: "a.png", hasFile: true },
      { sequence: 45, fileName: "b.png", hasFile: true },
    ]);
    deleteAuditAttachment.mockResolvedValueOnce({ deleted: true });
    getAuditAttachmentContent.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    const { result } = renderHook(() => useAccountAttachments(9885));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.previewAttachment(result.current.attachments[0]));
    act(() => result.current.setAttachmentToDelete(result.current.attachments[0]));
    await act(() => result.current.confirmDeleteAttachment());
    expect(result.current.attachments.map(({ sequence }) => sequence)).toEqual([45]);
    expect(result.current.attachmentToDelete).toBeNull();

    deleteAuditAttachment.mockRejectedValueOnce(new Error("Falha ao excluir"));
    act(() => result.current.setAttachmentToDelete(result.current.attachments[0]));
    await act(() => result.current.confirmDeleteAttachment());
    expect(result.current.deleteError).toBe("Falha ao excluir");

    getAuditAttachments.mockResolvedValueOnce([]);
    const { result: readonly } = renderHook(() => useAccountAttachments(9885, true));
    act(() => readonly.current.setAttachmentToDelete({ sequence: 99 }));
    await act(() => readonly.current.confirmDeleteAttachment());
    expect(deleteAuditAttachment).toHaveBeenCalledTimes(2);
  });
});

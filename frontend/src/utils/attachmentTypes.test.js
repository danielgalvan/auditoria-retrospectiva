// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  getAttachmentPreviewMediaType,
  isImageAttachment,
  isPdfAttachment,
  isPreviewableAttachment,
} from "./attachmentTypes";

describe("attachmentTypes", () => {
  it("recognizes PDF and image attachments from media type or extension", () => {
    expect(isPdfAttachment({ mediaType: "application/pdf; charset=binary" })).toBe(true);
    expect(isPdfAttachment({ fileName: "manual.PDF" })).toBe(true);
    expect(isImageAttachment({ mediaType: "image/avif" })).toBe(true);
    expect(isImageAttachment({ fileName: "photo.PNG" })).toBe(true);
    expect(isPreviewableAttachment({ fileName: "manual.xls" })).toBe(false);
  });

  it("does not preview missing files and normalizes the preview media type", () => {
    expect(isPreviewableAttachment({ fileName: "manual.pdf", hasFile: false })).toBe(false);
    expect(isPreviewableAttachment(null)).toBe(false);
    expect(
      getAttachmentPreviewMediaType({ fileName: "manual.pdf" }, "application/octet-stream"),
    ).toBe("application/pdf");
    expect(getAttachmentPreviewMediaType({ mediaType: "IMAGE/PNG" }, "")).toBe("image/png");
  });
});

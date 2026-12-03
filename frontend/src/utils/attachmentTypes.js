const IMAGE_EXTENSIONS = new Set([".gif", ".jpg", ".jpeg", ".png", ".webp"]);

function normalizedMediaType(value) {
  return String(value || "")
    .split(";", 1)[0]
    .trim()
    .toLowerCase();
}

function attachmentExtension(attachment) {
  return (
    String(attachment?.fileName || "")
      .match(/\.[^.]+$/)?.[0]
      ?.toLowerCase() || ""
  );
}

export function isPdfAttachment(attachment) {
  return (
    normalizedMediaType(attachment?.mediaType) === "application/pdf" ||
    attachmentExtension(attachment) === ".pdf"
  );
}

export function isImageAttachment(attachment) {
  return (
    normalizedMediaType(attachment?.mediaType).startsWith("image/") ||
    IMAGE_EXTENSIONS.has(attachmentExtension(attachment))
  );
}

export function isPreviewableAttachment(attachment) {
  return Boolean(
    attachment &&
    attachment.hasFile !== false &&
    (isPdfAttachment(attachment) || isImageAttachment(attachment)),
  );
}

export function getAttachmentPreviewMediaType(attachment, contentMediaType = "") {
  if (isPdfAttachment(attachment)) return "application/pdf";
  return normalizedMediaType(contentMediaType) || normalizedMediaType(attachment?.mediaType);
}

export function createAttachmentPreviewData(blob, attachment) {
  return { blob, mediaType: getAttachmentPreviewMediaType(attachment, blob.type) };
}

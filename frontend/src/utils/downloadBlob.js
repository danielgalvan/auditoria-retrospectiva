export function downloadBlob(blob, fileName, { revokeDelayMs = 0 } = {}) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  link.click();
  if (revokeDelayMs > 0) {
    setTimeout(() => URL.revokeObjectURL(objectUrl), revokeDelayMs);
  } else {
    URL.revokeObjectURL(objectUrl);
  }
}

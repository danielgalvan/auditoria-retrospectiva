import { useState } from "react";

import "./AccountAttachmentViewer.css";

function ImageAttachmentViewer({ fileUrl, fileName, showFileName = true }) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);

  function changeZoom(delta) {
    setZoom((value) => Math.min(400, Math.max(25, value + delta)));
  }

  function fitImageToScreen() {
    setZoom(100);
    setRotation(0);
  }

  return (
    <div className="account-attachment-viewer">
      <div
        className={`account-attachment-viewer-toolbar${showFileName ? "" : " account-attachment-viewer-toolbar--compact"}`}
        role="toolbar"
        aria-label="Controles da imagem"
      >
        {showFileName && <strong title={fileName}>{fileName}</strong>}
        <span className="account-attachment-viewer-page-count">1 / 1</span>
        <div className="account-attachment-viewer-zoom">
          <button
            type="button"
            aria-label="Diminuir zoom da imagem"
            onClick={() => changeZoom(-25)}
            disabled={zoom <= 25}
          >
            −
          </button>
          <output aria-live="polite">{zoom}%</output>
          <button
            type="button"
            aria-label="Aumentar zoom da imagem"
            onClick={() => changeZoom(25)}
            disabled={zoom >= 400}
          >
            +
          </button>
        </div>
        <button
          type="button"
          aria-label="Girar imagem 90 graus"
          title="Girar imagem"
          onClick={() => setRotation((value) => (value + 90) % 360)}
        >
          ↻
        </button>
        <button
          type="button"
          aria-label="Ajustar imagem à tela"
          title="Ajustar à tela"
          onClick={fitImageToScreen}
        >
          ⤢
        </button>
        <a
          className="account-attachment-viewer-download"
          href={fileUrl}
          download={fileName || "anexo"}
          aria-label={`Baixar ${fileName || "imagem"}`}
          title="Baixar imagem"
        >
          ↓
        </a>
      </div>
      <div className="account-attachment-image-stage">
        <img
          src={fileUrl}
          alt={fileName || "Anexo"}
          style={{ transform: `scale(${zoom / 100}) rotate(${rotation}deg)` }}
        />
      </div>
    </div>
  );
}

export default ImageAttachmentViewer;

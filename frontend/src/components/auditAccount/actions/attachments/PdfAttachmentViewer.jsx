import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";

import "./AccountAttachmentViewer.css";
import "./PdfAttachmentViewer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

function PdfAttachmentViewer({ fileUrl, fileName, showFileName = true }) {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [error, setError] = useState("");
  const stageRef = useRef(null);
  const [pageWidth, setPageWidth] = useState(null);

  useEffect(() => {
    if (!stageRef.current) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      setPageWidth(Math.max(1, entry.contentRect.width - 32));
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  function changePage(nextPage) {
    setPageNumber(Math.max(1, Math.min(pageCount, nextPage || 1)));
  }

  return (
    <div className="account-attachment-viewer">
      <div
        className={`account-attachment-viewer-toolbar${showFileName ? "" : " account-attachment-viewer-toolbar--compact"}`}
        role="toolbar"
        aria-label="Controles do PDF"
      >
        {showFileName && <strong title={fileName}>{fileName}</strong>}
        <div className="account-attachment-viewer-pages">
          <button
            type="button"
            aria-label="Página anterior"
            onClick={() => changePage(pageNumber - 1)}
            disabled={pageNumber <= 1}
          >
            ‹
          </button>
          <input
            aria-label="Página atual"
            type="number"
            min="1"
            max={pageCount || 1}
            value={pageNumber}
            onChange={(event) => changePage(Number(event.target.value))}
            disabled={!pageCount}
          />
          <span>/ {pageCount || "—"}</span>
          <button
            type="button"
            aria-label="Próxima página"
            onClick={() => changePage(pageNumber + 1)}
            disabled={pageNumber >= pageCount}
          >
            ›
          </button>
        </div>
        <div className="account-attachment-viewer-zoom">
          <button
            type="button"
            aria-label="Diminuir zoom do PDF"
            onClick={() => setScale((value) => Math.max(50, value - 10))}
            disabled={scale <= 50}
          >
            −
          </button>
          <output aria-live="polite">{scale}%</output>
          <button
            type="button"
            aria-label="Aumentar zoom do PDF"
            onClick={() => setScale((value) => Math.min(200, value + 10))}
            disabled={scale >= 200}
          >
            +
          </button>
        </div>
        <button
          type="button"
          aria-label="Girar página 90 graus"
          title="Girar página"
          onClick={() => setRotation((value) => (value + 90) % 360)}
        >
          ↻
        </button>
        <a
          className="account-attachment-viewer-download"
          href={fileUrl}
          download={fileName}
          aria-label={`Baixar ${fileName}`}
          title="Baixar PDF"
        >
          ↓
        </a>
      </div>
      <div className="account-attachment-pdf-stage" ref={stageRef}>
        {error ? (
          <p className="account-attachments-error">{error}</p>
        ) : (
          <Document
            file={fileUrl}
            loading={<p>Carregando PDF...</p>}
            error={<p className="account-attachments-error">Não foi possível carregar o PDF.</p>}
            onLoadSuccess={({ numPages }) => {
              setPageCount(numPages);
              setPageNumber(1);
              setError("");
            }}
            onLoadError={() => setError("Não foi possível carregar o PDF.")}
          >
            <Page
              pageNumber={pageNumber}
              rotate={rotation}
              width={pageWidth ?? undefined}
              scale={scale / 100}
              renderAnnotationLayer={false}
              onRenderError={() => setError("Não foi possível renderizar esta página do PDF.")}
            />
          </Document>
        )}
      </div>
    </div>
  );
}

export default PdfAttachmentViewer;

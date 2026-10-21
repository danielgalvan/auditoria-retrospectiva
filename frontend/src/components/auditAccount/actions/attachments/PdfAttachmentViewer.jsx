import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";

import "./AccountAttachmentViewer.css";
import "./PdfAttachmentViewer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

function PdfAttachmentViewerContent({
  fileUrl,
  fileName,
  showFileName = true,
  scale,
  onScaleChange,
  rotation,
  onRotationChange,
}) {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState("");
  const stageRef = useRef(null);
  const pageInputRef = useRef(null);
  const pendingScrollPageRef = useRef(null);
  const [pageWidth, setPageWidth] = useState(null);

  useEffect(() => {
    if (!stageRef.current) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      setPageWidth(Math.max(1, entry.contentRect.width - 32));
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  function scrollPageIntoView(targetPage) {
    const stage = stageRef.current;
    const page = stage?.querySelector(`[data-page-number="${targetPage}"]`);
    if (!stage || !page) return;

    if (!page.getBoundingClientRect().height) {
      pendingScrollPageRef.current = targetPage;
      return;
    }

    const stageTop = stage.getBoundingClientRect().top;
    const pageTop = page.getBoundingClientRect().top;
    const scrollTop = Math.max(0, stage.scrollTop + pageTop - stageTop - 16);
    if (typeof stage.scrollTo === "function") {
      stage.scrollTo({ top: scrollTop, behavior: "smooth" });
    } else {
      stage.scrollTop = scrollTop;
    }
  }

  function changePage(nextPage) {
    const targetPage = Math.max(1, Math.min(pageCount || 1, nextPage || 1));
    setPageNumber(targetPage);
    setPageInput(String(targetPage));
    scrollPageIntoView(targetPage);
  }

  function handlePageRenderSuccess(renderedPage) {
    if (pendingScrollPageRef.current !== renderedPage) return;
    pendingScrollPageRef.current = null;
    scrollPageIntoView(renderedPage);
  }

  function commitPageInput() {
    const requestedPage = pageInput.trim() ? Number(pageInput) : pageNumber;
    changePage(Number.isInteger(requestedPage) ? requestedPage : pageNumber);
  }

  function updatePageFromScroll() {
    const stage = stageRef.current;
    const pages = stage?.querySelectorAll("[data-page-number]");
    if (!stage || !pages?.length) return;

    const marker = stage.getBoundingClientRect().top + Math.min(stage.clientHeight * 0.35, 200);
    let visiblePage = pages[0];
    for (const page of pages) {
      if (page.getBoundingClientRect().top > marker) break;
      visiblePage = page;
    }

    const nextPage = Number(visiblePage.dataset.pageNumber);
    pendingScrollPageRef.current = null;
    setPageNumber((currentPage) => (currentPage === nextPage ? currentPage : nextPage));
    if (document.activeElement !== pageInputRef.current) setPageInput(String(nextPage));
  }

  function handleDocumentLoad({ numPages }) {
    setPageCount(numPages);
    setPageNumber(1);
    setPageInput("1");
    setError("");
    if (stageRef.current) stageRef.current.scrollTop = 0;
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
            ref={pageInputRef}
            value={pageInput}
            onChange={(event) => setPageInput(event.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitPageInput();
                event.currentTarget.blur();
              }
            }}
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
            onClick={() => onScaleChange((value) => Math.max(50, value - 10))}
            disabled={scale <= 50}
          >
            −
          </button>
          <output aria-live="polite">{scale}%</output>
          <button
            type="button"
            aria-label="Aumentar zoom do PDF"
            onClick={() => onScaleChange((value) => Math.min(200, value + 10))}
            disabled={scale >= 200}
          >
            +
          </button>
        </div>
        <button
          type="button"
          aria-label="Girar página 90 graus"
          title="Girar página"
          onClick={() => onRotationChange((value) => (value + 90) % 360)}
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
      <div
        className="account-attachment-pdf-stage"
        ref={stageRef}
        role="region"
        aria-label="Páginas do PDF"
        tabIndex={0}
        onScroll={updatePageFromScroll}
      >
        {error ? (
          <p className="account-attachments-error">{error}</p>
        ) : (
          <Document
            file={fileUrl}
            loading={<p>Carregando PDF...</p>}
            error={<p className="account-attachments-error">Não foi possível carregar o PDF.</p>}
            onLoadSuccess={handleDocumentLoad}
            onLoadError={() => setError("Não foi possível carregar o PDF.")}
          >
            {Array.from({ length: pageCount }, (_, index) => {
              const currentPage = index + 1;
              return (
                <div
                  className="account-attachment-pdf-page"
                  data-page-number={currentPage}
                  key={currentPage}
                >
                  <Page
                    pageNumber={currentPage}
                    rotate={rotation}
                    width={pageWidth ?? undefined}
                    scale={scale / 100}
                    renderAnnotationLayer={false}
                    onRenderSuccess={() => handlePageRenderSuccess(currentPage)}
                    onRenderError={() =>
                      setError("Não foi possível renderizar esta página do PDF.")
                    }
                  />
                </div>
              );
            })}
          </Document>
        )}
      </div>
    </div>
  );
}

function PdfAttachmentViewer(props) {
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);

  return (
    <PdfAttachmentViewerContent
      key={props.fileUrl}
      {...props}
      scale={scale}
      onScaleChange={setScale}
      rotation={rotation}
      onRotationChange={setRotation}
    />
  );
}

export default PdfAttachmentViewer;

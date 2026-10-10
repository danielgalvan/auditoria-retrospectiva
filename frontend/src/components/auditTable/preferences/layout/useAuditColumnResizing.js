import { useEffect, useRef } from "react";

export { MIN_AUDIT_COLUMN_WIDTH } from "../../auditColumns";
export const MAX_AUDIT_COLUMN_WIDTH = 800;

function clampWidth(width, minWidth) {
  return Math.min(MAX_AUDIT_COLUMN_WIDTH, Math.max(minWidth, Math.round(width)));
}

function useAuditColumnResizing(onColumnWidthChange) {
  const cleanupResizeRef = useRef(null);

  useEffect(
    () => () => {
      cleanupResizeRef.current?.();
    },
    [],
  );

  function startColumnResize(event, columnId, currentWidth, minWidth, initialColumnWidths = {}) {
    event.preventDefault();
    event.stopPropagation();
    cleanupResizeRef.current?.();

    const pointerTarget = event.currentTarget;
    const header = event.currentTarget.parentElement;
    const measuredWidth = header?.getBoundingClientRect().width;
    const initialWidth = Number(currentWidth) || measuredWidth || minWidth;
    const startX = event.clientX;
    const pointerId = event.pointerId;

    try {
      pointerTarget.setPointerCapture?.(pointerId);
    } catch {
      // Window listeners remain as a fallback if pointer capture is unavailable.
    }

    function handlePointerMove(moveEvent) {
      if (pointerId != null && moveEvent.pointerId != null && moveEvent.pointerId !== pointerId) {
        return;
      }
      onColumnWidthChange(
        columnId,
        clampWidth(initialWidth + moveEvent.clientX - startX, minWidth),
        initialColumnWidths,
      );
    }

    function stopResize() {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);

      try {
        if (pointerId != null && pointerTarget.hasPointerCapture?.(pointerId)) {
          pointerTarget.releasePointerCapture(pointerId);
        }
      } catch {
        // The pointer may already have been released by the browser.
      }

      cleanupResizeRef.current = null;
    }

    cleanupResizeRef.current = stopResize;
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  }

  return startColumnResize;
}

export default useAuditColumnResizing;

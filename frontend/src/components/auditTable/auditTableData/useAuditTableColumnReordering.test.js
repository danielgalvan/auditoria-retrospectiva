import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { REQUIRED_AUDIT_COLUMN_ID } from "../auditColumns";
import useAuditTableColumnReordering from "./useAuditTableColumnReordering";

const columns = [{ id: REQUIRED_AUDIT_COLUMN_ID }, { id: "auditNumber" }, { id: "provider" }];

describe("useAuditTableColumnReordering", () => {
  it("moves a non-required column and clears drag state", () => {
    const onColumnOrderChange = vi.fn();
    const { result } = renderHook(() =>
      useAuditTableColumnReordering(columns, onColumnOrderChange),
    );
    const startEvent = {
      target: { closest: vi.fn(() => null) },
      dataTransfer: { effectAllowed: "", setData: vi.fn() },
      preventDefault: vi.fn(),
    };
    const overEvent = {
      dataTransfer: { dropEffect: "", getData: vi.fn(() => "") },
      preventDefault: vi.fn(),
    };
    const dropEvent = {
      dataTransfer: { getData: vi.fn(() => "auditNumber") },
      preventDefault: vi.fn(),
    };

    act(() => result.current.handleColumnDragStart(startEvent, "auditNumber"));
    expect(startEvent.dataTransfer.setData).toHaveBeenCalledWith("text/plain", "auditNumber");
    expect(result.current.draggedColumnId).toBe("auditNumber");

    act(() => result.current.handleColumnDragOver(overEvent, "provider"));
    expect(overEvent.preventDefault).toHaveBeenCalledOnce();
    expect(result.current.dropTargetColumnId).toBe("provider");

    act(() => result.current.handleColumnDrop(dropEvent, "provider"));
    expect(onColumnOrderChange).toHaveBeenCalledWith([
      REQUIRED_AUDIT_COLUMN_ID,
      "provider",
      "auditNumber",
    ]);
    expect(result.current.draggedColumnId).toBeNull();
    expect(result.current.dropTargetColumnId).toBeNull();
  });

  it("does not drag or drop the required audit column", () => {
    const onColumnOrderChange = vi.fn();
    const { result } = renderHook(() =>
      useAuditTableColumnReordering(columns, onColumnOrderChange),
    );
    const event = {
      target: { closest: vi.fn(() => null) },
      dataTransfer: { effectAllowed: "", setData: vi.fn(), getData: vi.fn(() => "status") },
      preventDefault: vi.fn(),
    };

    act(() => result.current.handleColumnDragStart(event, REQUIRED_AUDIT_COLUMN_ID));
    expect(event.preventDefault).toHaveBeenCalledOnce();
    act(() => result.current.handleColumnDrop(event, REQUIRED_AUDIT_COLUMN_ID));
    expect(onColumnOrderChange).not.toHaveBeenCalled();
  });
});

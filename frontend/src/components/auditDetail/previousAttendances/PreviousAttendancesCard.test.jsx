import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import PreviousAttendancesCard from "./PreviousAttendancesCard";

afterEach(cleanup);

describe("PreviousAttendancesCard", () => {
  it("exibe todas as consultas anteriores da análise com guia e datas", () => {
    render(
      <PreviousAttendancesCard
        audit={{
          previousAttendances: [
            {
              guideNumber: "G-101",
              accountNumber: "101",
              attendanceDate: "12/11/2026",
              attendanceDateTime: "12/11/2026 14:48",
              currentAccountNumber: "201",
              currentGuideNumber: "G-201",
              currentAttendanceDateTime: "17/11/2026 15:36",
              intervalDays: 5,
              analysisNumber: 501,
            },
            {
              guideNumber: "G-100",
              accountNumber: "100",
              attendanceDate: "02/11/2026",
              currentAccountNumber: "202",
              currentGuideNumber: "G-202",
              currentAttendanceDateTime: "17/11/2026 17:00",
              intervalDays: 15,
              analysisNumber: 490,
            },
          ],
        }}
      />,
    );

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(
      within(rows[1])
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual([
      "201",
      "G-201",
      "17/11/2026 15:36",
      "101",
      "G-101",
      "12/11/2026 14:48",
      "5 dias",
      "501",
    ]);
    expect(
      within(rows[2])
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["202", "G-202", "17/11/2026 17:00", "100", "G-100", "02/11/2026", "15 dias", "490"]);
  });

  it("não exibe o card quando não há consultas anteriores", () => {
    const { container } = render(<PreviousAttendancesCard audit={{ previousAttendances: [] }} />);

    expect(container).toBeEmptyDOMElement();
  });
});

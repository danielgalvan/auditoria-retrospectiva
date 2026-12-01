import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import PreviousAttendancesCell from "./PreviousAttendancesCell";

afterEach(cleanup);

describe("PreviousAttendancesCell", () => {
  it("apresenta o singular para uma comparação de um dia", () => {
    render(
      <PreviousAttendancesCell
        audit={{
          nrSeqAnalise: 5808,
          attendanceIntervalDays: 1,
          previousAttendances: [{ guideNumber: "423", intervalDays: 1 }],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "1 dia · 1 comparação" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("1 dia");
  });

  it("opens the ordered history with guide, date and interval for each visit", () => {
    render(
      <PreviousAttendancesCell
        audit={{
          nrSeqAnalise: 5482,
          attendanceIntervalDays: 5,
          previousAttendances: [
            {
              guideNumber: "G-101",
              attendanceDate: "12/11/2026",
              currentAccountNumber: "201",
              currentGuideNumber: "G-201",
              currentAttendanceDateTime: "17/11/2026 15:36",
              intervalDays: 5,
              analysisNumber: 5001,
            },
            {
              guideNumber: "G-100",
              attendanceDate: "02/11/2026",
              intervalDays: 15,
              analysisNumber: 4900,
            },
          ],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /5 dias.*2 comparações/ }));

    const dialog = screen.getByRole("dialog", {
      name: "Atendimentos anteriores — análise nº 5482",
    });
    expect(dialog).toHaveTextContent("G-101");
    expect(dialog).toHaveTextContent("201");
    expect(dialog).toHaveTextContent("G-201");
    expect(dialog).toHaveTextContent("17/11/2026 15:36");
    expect(dialog).toHaveTextContent("12/11/2026");
    expect(dialog).toHaveTextContent("5 dias");
    expect(dialog).toHaveTextContent("G-100");
    expect(dialog).toHaveTextContent("02/11/2026");
    expect(dialog).toHaveTextContent("15 dias");

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

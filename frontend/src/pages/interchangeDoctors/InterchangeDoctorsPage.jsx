import { useState } from "react";

import InterchangeNursePhysicianTab from "./InterchangeNursePhysicianTab";
import InterchangeDoctorFunctionsPanel from "./InterchangeDoctorFunctionsPanel";
import { useInterchangeDoctorsPage } from "./useInterchangeDoctorsPage";
import "./InterchangeDoctorsPage.css";

const SUBTABS = ["functions", "nurse-physician"];

function InterchangeDoctorsPage() {
  const page = useInterchangeDoctorsPage();
  const [activeSubtab, setActiveSubtab] = useState("functions");
  const [nursePhysicianTabVisited, setNursePhysicianTabVisited] = useState(false);

  function selectSubtab(subtab) {
    setActiveSubtab(subtab);
    if (subtab === "nurse-physician") setNursePhysicianTabVisited(true);
  }

  function handleSubtabKeyDown(event) {
    const currentIndex = SUBTABS.indexOf(event.currentTarget.dataset.subtab);
    let nextIndex;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % SUBTABS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + SUBTABS.length) % SUBTABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = SUBTABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextSubtab = SUBTABS[nextIndex];
    selectSubtab(nextSubtab);
    document.getElementById(`interchange-doctors-${nextSubtab}-tab`)?.focus();
  }

  return (
    <section className="card-container interchange-doctors-page">
      <header className="interchange-doctors-header">
        <h2>Equipe</h2>
        <p>Gerencie as funções e a relação entre enfermeiros e médicos.</p>
      </header>

      <nav className="interchange-doctors-subtabs" role="tablist" aria-label="Seções da equipe">
        <button
          id="interchange-doctors-functions-tab"
          type="button"
          role="tab"
          data-subtab="functions"
          aria-selected={activeSubtab === "functions"}
          aria-controls="interchange-doctors-functions-panel"
          className={activeSubtab === "functions" ? "is-active" : ""}
          tabIndex={activeSubtab === "functions" ? 0 : -1}
          onClick={() => selectSubtab("functions")}
          onKeyDown={handleSubtabKeyDown}
        >
          Funções
        </button>
        <button
          id="interchange-doctors-nurse-physician-tab"
          type="button"
          role="tab"
          data-subtab="nurse-physician"
          aria-selected={activeSubtab === "nurse-physician"}
          aria-controls="interchange-doctors-nurse-physician-panel"
          className={activeSubtab === "nurse-physician" ? "is-active" : ""}
          tabIndex={activeSubtab === "nurse-physician" ? 0 : -1}
          onClick={() => selectSubtab("nurse-physician")}
          onKeyDown={handleSubtabKeyDown}
        >
          Enfermeiro x Médico
        </button>
      </nav>

      <InterchangeDoctorFunctionsPanel page={page} hidden={activeSubtab !== "functions"} />

      <div
        id="interchange-doctors-nurse-physician-panel"
        className="interchange-doctors-tab-panel"
        role="tabpanel"
        aria-labelledby="interchange-doctors-nurse-physician-tab"
        tabIndex={0}
        hidden={activeSubtab !== "nurse-physician"}
      >
        {nursePhysicianTabVisited && (
          <InterchangeNursePhysicianTab
            teamMembers={page.doctors}
            teamLoading={page.loading}
            teamError={page.error}
            onRetryTeam={page.loadDoctors}
          />
        )}
      </div>
    </section>
  );
}

export default InterchangeDoctorsPage;

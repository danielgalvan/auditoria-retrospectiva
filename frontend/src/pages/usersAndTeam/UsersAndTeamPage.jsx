import { useState } from "react";

import InterchangeNursePhysicianTab from "../interchangeDoctors/InterchangeNursePhysicianTab";
import UsersAndTeamDirectory from "./UsersAndTeamDirectory";
import { useUsersAndTeamPage } from "./useUsersAndTeamPage";
import "./UsersAndTeamPage.css";

const SECTIONS = ["people", "links"];

function UsersAndTeamPage() {
  const page = useUsersAndTeamPage();
  const [activeSection, setActiveSection] = useState("people");
  const [linksVisited, setLinksVisited] = useState(false);

  function selectSection(section) {
    setActiveSection(section);
    if (section === "links") {
      setLinksVisited(true);
      void page.loadDirectory();
    }
  }

  function handleTabKeyDown(event) {
    const index = SECTIONS.indexOf(event.currentTarget.dataset.section);
    let nextIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % SECTIONS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + SECTIONS.length) % SECTIONS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = SECTIONS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const section = SECTIONS[nextIndex];
    selectSection(section);
    document.getElementById(`users-team-${section}-tab`)?.focus();
  }

  return (
    <section className="card-container users-team-page">
      <header className="users-team-header">
        <h2>Equipe e Usuários</h2>
        <p>
          Gerencie no mesmo cadastro o acesso à interface e a participação no relatório de
          intercâmbio.
        </p>
      </header>

      <nav className="users-team-tabs" role="tablist" aria-label="Seções de equipe e usuários">
        <button
          id="users-team-people-tab"
          type="button"
          role="tab"
          data-section="people"
          aria-selected={activeSection === "people"}
          aria-controls="users-team-people-panel"
          className={activeSection === "people" ? "is-active" : ""}
          tabIndex={activeSection === "people" ? 0 : -1}
          onClick={() => selectSection("people")}
          onKeyDown={handleTabKeyDown}
        >
          Usuários e equipe
        </button>
        <button
          id="users-team-links-tab"
          type="button"
          role="tab"
          data-section="links"
          aria-selected={activeSection === "links"}
          aria-controls="users-team-links-panel"
          className={activeSection === "links" ? "is-active" : ""}
          tabIndex={activeSection === "links" ? 0 : -1}
          onClick={() => selectSection("links")}
          onKeyDown={handleTabKeyDown}
        >
          Enfermeiro x Médico
        </button>
      </nav>

      <div
        id="users-team-people-panel"
        className="users-team-tab-panel"
        role="tabpanel"
        aria-labelledby="users-team-people-tab"
        hidden={activeSection !== "people"}
      >
        {page.error && (
          <div className="users-team-message is-error" role="alert">
            <span>{page.error}</span>
            <button type="button" onClick={page.loadDirectory} disabled={page.busy || page.loading}>
              Tentar novamente
            </button>
          </div>
        )}
        {page.feedback && (
          <p className="users-team-message is-success" role="status">
            {page.feedback}
          </p>
        )}
        <UsersAndTeamDirectory page={page} />
      </div>

      <div
        id="users-team-links-panel"
        className="users-team-tab-panel interchange-doctors-tab-panel"
        role="tabpanel"
        aria-labelledby="users-team-links-tab"
        tabIndex={0}
        hidden={activeSection !== "links"}
      >
        {linksVisited && (
          <InterchangeNursePhysicianTab
            teamMembers={page.teamMembers}
            teamLoading={page.loading}
            teamError={page.error}
            onRetryTeam={page.loadDirectory}
          />
        )}
      </div>
    </section>
  );
}

export default UsersAndTeamPage;

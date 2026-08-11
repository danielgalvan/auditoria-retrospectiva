import './Home.css';
import AuditTable from "../../components/auditTable/AuditTable";

function Home() {
  return (
    <div className="home">
      <div className="page-header">
        <h1>Listagem de Auditorias</h1>
      </div>

      <AuditTable />
    </div>
  );
}

export default Home;
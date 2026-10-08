import { useParams } from "react-router-dom";
import AuditAccount from "../../components/auditAccount/AuditAccount";

function AuditAccountPage() {
  const { auditNumber } = useParams();
  return <AuditAccount key={auditNumber} />;
}

export default AuditAccountPage;

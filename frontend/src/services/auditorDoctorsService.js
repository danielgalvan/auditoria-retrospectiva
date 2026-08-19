const API_URL = "http://localhost:5174";

function getConnection() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  return connection;
}

export async function getAuditorDoctors(activeOnly = false) {
  const connection = getConnection();
  const params = new URLSearchParams({
    connection,
    active_only: String(activeOnly),
  });
  const response = await fetch(`${API_URL}/audits/auditor-doctors?${params}`, { credentials: "include" });

  if (!response.ok) {
    throw new Error("Erro ao carregar médicos auditores");
  }

  return response.json();
}

export async function createAuditorDoctor(doctor) {
  const connection = getConnection();
  const response = await fetch(
    `${API_URL}/audits/auditor-doctors?connection=${encodeURIComponent(connection)}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doctor),
    },
  );

  if (!response.ok) {
    throw new Error("Erro ao cadastrar médico auditor");
  }

  return response.json();
}

export async function updateAuditorDoctor(cdMedico, doctor) {
  const connection = getConnection();
  const response = await fetch(
    `${API_URL}/audits/auditor-doctors/${cdMedico}?connection=${encodeURIComponent(connection)}`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doctor),
    },
  );

  if (!response.ok) {
    throw new Error("Erro ao atualizar médico auditor");
  }

  return response.json();
}

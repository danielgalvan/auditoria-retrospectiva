import { API_URL, getSessionConnection } from "../../common/apiConfig";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }

  return response.json();
}

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

export function getInterchangeDoctorCatalog() {
  return request(`/interchange-doctors?${connectionQuery()}`);
}

export function getInterchangeNursePhysicianLinks() {
  return request(`/interchange-doctors/nurse-physician?${connectionQuery()}`);
}

export function setInterchangeNursePhysicianLink(
  nurseMemberSequence,
  doctorMemberSequence,
  active,
) {
  return request(
    `/interchange-doctors/nurse-physician/${nurseMemberSequence}?${connectionQuery()}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctor_member_sequence:
          doctorMemberSequence == null || doctorMemberSequence === ""
            ? null
            : Number(doctorMemberSequence),
        active,
      }),
    },
  );
}

export function setInterchangeDoctorActive(memberSequence, active) {
  return request(`/interchange-doctors/${memberSequence}?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ active }),
  });
}

export function setInterchangeDoctorRoles(memberSequences, role) {
  return request(`/interchange-doctors/bulk/role?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ member_sequences: memberSequences.map(Number), role }),
  });
}

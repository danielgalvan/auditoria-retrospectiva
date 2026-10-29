import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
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

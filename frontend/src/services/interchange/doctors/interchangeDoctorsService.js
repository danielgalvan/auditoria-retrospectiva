import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getInterchangeDoctorCatalog() {
  return request(`/interchange-doctors?${getSessionConnectionQuery()}`);
}

export function getInterchangeNursePhysicianLinks() {
  return request(`/interchange-doctors/nurse-physician?${getSessionConnectionQuery()}`);
}

export function setInterchangeNursePhysicianLink(
  nurseMemberSequence,
  doctorMemberSequence,
  active,
) {
  return request(
    `/interchange-doctors/nurse-physician/${nurseMemberSequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", {
      doctor_member_sequence:
        doctorMemberSequence == null || doctorMemberSequence === ""
          ? null
          : Number(doctorMemberSequence),
      active,
    }),
  );
}

export function setInterchangeDoctorActive(memberSequence, active) {
  return request(
    `/interchange-doctors/${memberSequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { active }),
  );
}

export function setInterchangeDoctorRoles(memberSequences, role) {
  return request(
    `/interchange-doctors/bulk/role?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { member_sequences: memberSequences.map(Number), role }),
  );
}

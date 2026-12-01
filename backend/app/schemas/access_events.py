"""Contratos para eventos de navegação enviados pelo frontend."""

from enum import Enum

from pydantic import BaseModel


class ScreenCode(str, Enum):
    audit_list = "audit_list"
    second_consultation_audits = "second_consultation_audits"
    audit_detail = "audit_detail"
    audit_account = "audit_account"
    audit_history = "audit_history"
    audit_messages = "audit_messages"
    internal_messages = "internal_messages"
    interchange_report = "interchange_report"
    audit_protocols = "audit_protocols"
    audit_protocol_item = "audit_protocol_item"
    interchange_doctors = "interchange_doctors"
    users_and_team = "users_and_team"
    application_logs = "application_logs"
    profile_switcher = "profile_switcher"
    catalogs = "catalogs"
    audit_criteria = "audit_criteria"
    group_classifications = "group_classifications"
    group_auditors = "group_auditors"
    profile_auditors = "profile_auditors"
    discount_reasons = "discount_reasons"
    interface_configurations = "interface_configurations"
    catalog_occurrences = "catalog_occurrences"
    release_reasons = "release_reasons"
    about = "about"


class ScreenOpenedPayload(BaseModel):
    screen_code: ScreenCode

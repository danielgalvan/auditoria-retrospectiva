"""Registro central das rotas HTTP da aplicação."""

from fastapi import APIRouter

from app.routers.audit.context.audit_history import router as audit_history_router
from app.routers.messages.audit.audit_messages_commands import (
    router as audit_messages_commands_router,
)
from app.routers.messages.audit.audit_messages_query import (
    router as audit_messages_query_router,
)
from app.routers.messages.audit.audit_message_catalogs import (
    router as audit_message_catalogs_router,
)
from app.routers.interchange.interchange_reports import (
    router as interchange_reports_router,
)
from app.routers.interchange.interchange_catalogs import (
    router as interchange_catalogs_router,
)
from app.routers.interchange.interchange_doctors import (
    router as interchange_doctors_router,
)
from app.routers.messages.internal.internal_audit_messages import (
    router as internal_audit_messages_router,
)
from app.routers.admin.catalogs.group_classifications import (
    router as group_classifications_router,
)
from app.routers.admin.catalogs.audit_criteria import router as audit_criteria_router
from app.routers.admin.catalogs.occurrences import router as occurrences_catalog_router
from app.routers.admin.catalogs.group_classification_groups import (
    router as group_classification_groups_router,
)
from app.routers.admin.profiles.profile_auditors import (
    router as profile_auditors_router,
)
from app.routers.admin.profiles.user_auditors import (
    router as user_auditors_router,
)
from app.routers.admin.profiles.profile_switching import (
    router as profile_switching_router,
)
from app.routers.audit.items.audit_observations import (
    router as audit_observations_router,
)
from app.routers.audit.listing.audit_search import router as audit_search_router
from app.routers.audit.items.billing_items import router as billing_items_router
from app.routers.audit.items.billing_item_checks import (
    router as billing_item_checks_router,
)
from app.routers.audit.workflow.audit_workflow import router as audit_workflow_router
from app.routers.audit.workflow.audit_criteria_finalization import (
    router as audit_criteria_finalization_router,
)
from app.routers.audit.workflow.audit_assumption_workflow import (
    router as audit_assumption_workflow_router,
)
from app.routers.audit.context.audit_account import router as audit_account_router
from app.routers.audit.items.audit_cid_honoraria import (
    router as audit_cid_honoraria_router,
)
from app.routers.audit.items.audit_second_consultation_decisions import (
    router as audit_second_consultation_decisions_router,
)
from app.routers.audit.items.audit_second_consultation_batch import (
    router as audit_second_consultation_batch_router,
)
from app.routers.audit.items.audit_authorizations import (
    router as audit_authorizations_router,
)
from app.routers.audit.items.audit_discount_reasons import (
    router as audit_discount_reasons_router,
)
from app.routers.admin.catalogs.discount_reasons import (
    router as discount_reasons_router,
)
from app.routers.admin.catalogs.tiss_glosa_reasons import (
    router as tiss_glosa_reasons_router,
)
from app.routers.admin.catalogs.interface_configurations import (
    router as interface_configurations_router,
)
from app.routers.audit.items.audit_occurrences import router as audit_occurrences_router
from app.routers.audit.items.audit_protocol_items import (
    router as audit_protocol_items_router,
)
from app.routers.audit.items.audit_pending_issues import router as audit_pending_issues_router
from app.routers.audit.context.audit_protocol import router as audit_protocol_router
from app.routers.attachments.analysis import router as audit_attachments_router
from app.routers.attachments.account import router as account_attachments_router
from app.routers.audit.workflow.audit_editability import (
    router as audit_editability_router,
)
from app.routers.audit.workflow.audit_access_log import (
    router as audit_access_log_router,
)
from app.routers.audit.listing.audit_listing import router as audit_listing_router
from app.routers.audit.listing.audit_table_preferences import (
    router as audit_table_preferences_router,
)
from app.routers.admin.catalogs.catalog_filter_preferences import (
    router as catalog_filter_preferences_router,
)
from app.routers.audit.context.audit_context import router as audit_context_router
from app.routers.audit.workflow.responsible_groups import (
    router as responsible_groups_router,
)
from app.routers.audit.workflow.audit_forwarding import (
    router as audit_forwarding_router,
)
from app.routers.observability.application_logs import router as application_logs_router
from app.routers.observability.access_events import router as access_events_router
from app.routers.observability.performance_metrics import (
    router as performance_metrics_router,
)
from app.routers.auth.auth import router as auth_router

api_router = APIRouter()

api_router.include_router(audit_listing_router)
api_router.include_router(audit_table_preferences_router)
api_router.include_router(catalog_filter_preferences_router)
api_router.include_router(audit_context_router)
api_router.include_router(responsible_groups_router)
api_router.include_router(audit_forwarding_router)
api_router.include_router(audit_history_router)
api_router.include_router(audit_messages_query_router)
api_router.include_router(audit_messages_commands_router)
api_router.include_router(audit_message_catalogs_router)
api_router.include_router(interchange_reports_router)
api_router.include_router(interchange_catalogs_router)
api_router.include_router(interchange_doctors_router)
api_router.include_router(internal_audit_messages_router)
api_router.include_router(group_classifications_router)
api_router.include_router(audit_criteria_router)
api_router.include_router(occurrences_catalog_router)
api_router.include_router(group_classification_groups_router)
api_router.include_router(profile_auditors_router)
api_router.include_router(user_auditors_router)
api_router.include_router(profile_switching_router)
api_router.include_router(audit_observations_router)
api_router.include_router(audit_search_router)
api_router.include_router(billing_items_router)
api_router.include_router(billing_item_checks_router)
api_router.include_router(audit_workflow_router)
api_router.include_router(audit_criteria_finalization_router)
api_router.include_router(audit_assumption_workflow_router)
api_router.include_router(audit_account_router)
api_router.include_router(audit_cid_honoraria_router)
api_router.include_router(audit_second_consultation_decisions_router)
api_router.include_router(audit_second_consultation_batch_router)
api_router.include_router(audit_discount_reasons_router)
api_router.include_router(discount_reasons_router)
api_router.include_router(tiss_glosa_reasons_router)
api_router.include_router(interface_configurations_router)
api_router.include_router(audit_authorizations_router)
api_router.include_router(audit_occurrences_router)
api_router.include_router(audit_protocol_items_router)
api_router.include_router(audit_pending_issues_router)
api_router.include_router(audit_protocol_router)
api_router.include_router(audit_attachments_router)
api_router.include_router(account_attachments_router)
api_router.include_router(audit_editability_router)
api_router.include_router(audit_access_log_router)
api_router.include_router(application_logs_router)
api_router.include_router(access_events_router)
api_router.include_router(performance_metrics_router)
api_router.include_router(auth_router)

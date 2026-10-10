"""Consulta e troca o perfil Tasy ativo na sessão autenticada."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.profiles.profile_switching import SwitchProfilePayload
from app.security.session import require_authenticated_connection
from app.services.admin.profiles.profile_switching_data import get_available_profiles, save_last_profile
from app.services.auth.session.user_connection import get_user_connection, initialize_user_context
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(prefix="/profile-switcher", tags=["Perfis"])


@router.get("")
def list_available_profiles(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        profiles = get_available_profiles(db_connection, session["username"])
        current_profile = session.get("profile_code")
        for profile in profiles:
            profile["current"] = profile["profileCode"] == current_profile
        return {
            "currentProfileCode": current_profile,
            "profiles": profiles,
        }
    finally:
        db_connection.close()


@router.put("/current")
def switch_current_profile(
    payload: SwitchProfilePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        previous_profile_code = session.get("profile_code")
        available_profiles = get_available_profiles(db_connection, session["username"])
        selected_profile = next(
            (
                profile
                for profile in available_profiles
                if profile["profileCode"] == payload.profile_code
            ),
            None,
        )
        if selected_profile is None:
            raise HTTPException(
                status_code=403,
                detail="Esse perfil não está disponível para o usuário na aplicação de auditoria.",
            )

        try:
            save_last_profile(db_connection, session["username"], payload.profile_code)
            initialize_user_context(
                db_connection,
                session["username"],
                int(session.get("establishment", 1)),
                payload.profile_code,
            )
            db_connection.commit()
        except LookupError as error:
            db_connection.rollback()
            raise HTTPException(status_code=403, detail=str(error)) from error
        except Exception:
            db_connection.rollback()
            raise

        session["profile_code"] = selected_profile["profileCode"]
        session["profile_name"] = selected_profile["description"]
        session["profile_role"] = selected_profile["role"]
        if previous_profile_code != selected_profile["profileCode"]:
            record_audit_event(
                connection,
                session,
                category="ACCESS",
                action="profile_changed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="PROFILE",
                resource_id=selected_profile["profileCode"],
                http_method="PUT",
                endpoint="/profile-switcher/current",
                http_status=200,
                details={
                    "previous_code": previous_profile_code,
                    "new_code": selected_profile["profileCode"],
                },
            )
        return {
            "profileCode": selected_profile["profileCode"],
            "profileName": selected_profile["description"],
            "role": selected_profile["role"],
            "roleName": selected_profile["roleName"],
        }
    finally:
        db_connection.close()

import base64
import json

from app.services.tasy_oauth_client import get_session_metadata, get_token_claims


def test_token_claims_and_session_metadata_use_the_jwt_display_values():
    claims = {"name": "Daniel Galvan", "datasource": "OPS_Projetos"}
    encoded = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")

    metadata = get_session_metadata(
        "OPS",
        "t3590",
        {"access_token": f"header.{encoded}.signature"},
    )

    assert get_token_claims("invalid") == {}
    assert metadata == {
        "display_name": "Daniel Galvan",
        "database": "OPS_Projetos",
        "tasy_version": "Versão indisponível",
    }

"""Cliente HTTP dos endpoints públicos de autenticação do Tasy."""

import base64
import json
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException, status

from app.database.connection import DATABASES

OAUTH_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
}
SYSTEM_INFO_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer/resources/public/system/info",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer/resources/public/system/info",
}


def get_configured_connections() -> list[dict[str, str]]:
    """Lista apenas conexões Oracle completas e com endpoint OAuth conhecido."""
    available = []
    for name, database in DATABASES.items():
        if name not in OAUTH_URLS or not isinstance(database, dict):
            continue
        if any(
            not str(database.get(key) or "").strip()
            for key in ("host", "service", "user", "password")
        ):
            continue
        available.append({"id": name, "label": name.replace("_", " ")})
    return available


class TasyTokenData(dict[str, Any]):
    """Dados OAuth com cookies de sessão mantidos fora do payload público."""

    def __init__(
        self,
        token_data: dict[str, Any],
        cookie_header: str = "",
        xsrf_token: str = "",
    ):
        super().__init__(token_data)
        self.session_cookie_header = cookie_header
        self.session_xsrf_token = xsrf_token


def request_oauth_token(payload: Any) -> dict[str, Any]:
    url = OAUTH_URLS.get(payload.connection)
    if not url:
        raise HTTPException(status_code=400, detail="Conexão selecionada inválida.")

    body = json.dumps(
        {
            "username": payload.username,
            "password": payload.password,
            "computerName": payload.computerName,
            "osUsername": payload.osUsername,
            "scope": payload.scope,
            "timezone": payload.timezone,
            "ipMachine": payload.ipMachine,
        }
    ).encode("utf-8")
    request = UrlRequest(
        url, data=body, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urlopen(request, timeout=20) as response:
            token_data = json.loads(response.read().decode("utf-8"))
            response_headers = getattr(response, "headers", None)
            get_all_headers = getattr(response_headers, "get_all", None)
            set_cookie_headers = (
                get_all_headers("Set-Cookie", [])
                if get_all_headers is not None
                else []
            )
            cookies = []
            for set_cookie in set_cookie_headers:
                cookie = str(set_cookie).split(";", 1)[0].strip()
                if cookie:
                    cookies.append(cookie)
            xsrf_token = (
                str(response_headers.get("xsrf-token") or "")
                if response_headers
                else ""
            )
            return TasyTokenData(token_data, "; ".join(cookies), xsrf_token)
    except HTTPError as error:
        if error.code in {400, 401, 403}:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuário ou senha inválidos para a conexão selecionada.",
            ) from error
        raise HTTPException(
            status_code=502, detail="Não foi possível autenticar no Tasy."
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao serviço de autenticação.",
        ) from error


def get_tasy_version(connection_name: str) -> str:
    """Obtém a versão pelo endpoint público de informações do sistema."""
    url = SYSTEM_INFO_URLS.get(connection_name)
    if not url:
        return "Versão indisponível"
    try:
        with urlopen(UrlRequest(url, method="GET"), timeout=10) as response:
            info = json.loads(response.read().decode("utf-8"))
            return (
                str(info[0])
                if isinstance(info, list) and info
                else "Versão indisponível"
            )
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError):
        return "Versão indisponível"


def get_token_claims(access_token: str) -> dict[str, Any]:
    """Extrai somente dados de exibição do payload JWT emitido pelo OAuth."""
    try:
        encoded_payload = access_token.split(".")[1]
        padding = "=" * (-len(encoded_payload) % 4)
        return json.loads(base64.urlsafe_b64decode(encoded_payload + padding))
    except (IndexError, ValueError, UnicodeDecodeError, json.JSONDecodeError):
        return {}


def get_session_metadata(
    connection_name: str, username: str, token_data: dict[str, Any]
) -> dict[str, str]:
    claims = get_token_claims(token_data.get("access_token", ""))
    return {
        "display_name": str(claims.get("name") or username),
        "database": str(claims.get("datasource") or connection_name),
        "tasy_version": "Versão indisponível",
    }

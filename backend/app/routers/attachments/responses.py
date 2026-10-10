"""Respostas HTTP comuns para visualização e download de anexos."""

from urllib.parse import quote

from fastapi import Response


def attachment_preview_response(
    content: bytes, media_type: str, file_name: str
) -> Response:
    """Retorna o arquivo inline com cabeçalhos seguros para visualização."""
    quoted_file_name = quote(file_name, safe="")
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{quoted_file_name}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


def attachment_download_response(content: bytes, file_name: str) -> Response:
    """Retorna o arquivo como download, preservando nomes Unicode."""
    quoted_file_name = quote(file_name, safe="")
    ascii_file_name = (
        "".join(
            character
            if character.isascii() and (character.isalnum() or character in "._-")
            else "_"
            for character in file_name
        ).strip("._")
        or "anexo"
    )
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{ascii_file_name}"; '
                f"filename*=UTF-8''{quoted_file_name}"
            ),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )

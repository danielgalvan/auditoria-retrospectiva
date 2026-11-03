"""Constantes dos serviços de anexos do Tasy."""

import re

TASY_APP_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer",
}
IMAGE_CONVERT_PATH_SUFFIX = "/resources/service/WImagem/convertPathToBase64"
PDF_CONVERT_PATH_SUFFIX = "/resources/service/WPDFViewer/convertPathToBase64"
ATTACHMENT_PANEL_DATASOURCE_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/datasource"
    "?criteria-code=55902&view-code=95507"
)
ATTACHMENT_PANEL_DELETE_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/delete?view-code=95507"
)
ATTACHMENT_PANEL_NEW_RECORD_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/new-record?view-code=95507"
)
ATTACHMENT_PANEL_PERSIST_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/persist?view-code=95507"
)
OCCURRENCE_ATTACHMENT_PANEL_CODE = 1062407
OCCURRENCE_ATTACHMENT_FUNCTION_CODE = 1306
OCCURRENCE_ATTACHMENT_CRITERIA_CODE = 60688
OCCURRENCE_ATTACHMENT_VIEW_CODE = 92805
OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT = 120
OCCURRENCE_ATTACHMENT_DATASOURCE_PATH = (
    f"/resources/schematic/corplsam/dbpanels/{OCCURRENCE_ATTACHMENT_PANEL_CODE}/datasource"
    f"?criteria-code={OCCURRENCE_ATTACHMENT_CRITERIA_CODE}"
    f"&view-code={OCCURRENCE_ATTACHMENT_VIEW_CODE}"
)
OCCURRENCE_ATTACHMENT_DELETE_PATH = (
    f"/resources/schematic/corplsam/dbpanels/{OCCURRENCE_ATTACHMENT_PANEL_CODE}/delete"
    f"?view-code={OCCURRENCE_ATTACHMENT_VIEW_CODE}"
)
OCCURRENCE_ATTACHMENT_NEW_RECORD_PATH = (
    f"/resources/schematic/corplsam/dbpanels/{OCCURRENCE_ATTACHMENT_PANEL_CODE}/new-record"
    f"?view-code={OCCURRENCE_ATTACHMENT_VIEW_CODE}"
)
OCCURRENCE_ATTACHMENT_PERSIST_PATH = (
    f"/resources/schematic/corplsam/dbpanels/{OCCURRENCE_ATTACHMENT_PANEL_CODE}/persist"
    f"?view-code={OCCURRENCE_ATTACHMENT_VIEW_CODE}"
)
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
PDF_EXTENSION = ".pdf"
MAX_RESPONSE_BYTES = 25 * 1024 * 1024
BASE64_PATTERN = re.compile(r"[A-Za-z0-9_+/-]{48,}={0,2}")

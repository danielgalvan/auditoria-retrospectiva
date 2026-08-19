import os
import sys
import subprocess


VENV_PYTHON = os.path.join(
    os.path.dirname(__file__),
    ".venv",
    "Scripts",
    "python.exe"
)


if sys.executable != VENV_PYTHON:
    print("Ativando ambiente virtual...")

    subprocess.run(
        [VENV_PYTHON, __file__],
        check=True
    )

    sys.exit()


import uvicorn


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=os.getenv("APP_HOST", "127.0.0.1"),
        port=int(os.getenv("APP_PORT", "5174")),
        reload=os.getenv("APP_RELOAD", "true").lower() == "true",
    )

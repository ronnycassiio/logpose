#!/bin/sh
set -eu
umask 077

install -d -m 0700 /etc/easypanel/projects/logpose/app/private /opt/logpose/backups

if [ ! -e /etc/easypanel/projects/logpose/app/private/postgres.env ] && [ ! -e /etc/easypanel/projects/logpose/app/private/app.env ]; then
    python3 - <<'PY'
import base64
import secrets
from pathlib import Path

directory = Path("/etc/easypanel/projects/logpose/app/private")
password = secrets.token_urlsafe(36)
with (directory / "postgres.env").open("x") as config:
    config.write(f"POSTGRES_USER=logpose\nPOSTGRES_DB=logpose\nPOSTGRES_PASSWORD={password}\n")
with (directory / "app.env").open("x") as config:
    config.write(f"DATABASE_URL=postgresql://logpose:{password}@db:5432/logpose\n")
    config.write(f"SECRET_KEY={secrets.token_urlsafe(48)}\n")
    config.write(f"CREDENTIAL_ENCRYPTION_KEY={base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()}\n")
    config.write(f"LOGPOSE_SETUP_TOKEN={secrets.token_urlsafe(48)}\n")
    config.write("META_GRAPH_API_VERSION=v25.0\n")
PY
fi
[ -s /etc/easypanel/projects/logpose/app/private/postgres.env ] && [ -s /etc/easypanel/projects/logpose/app/private/app.env ]

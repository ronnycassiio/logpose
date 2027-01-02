#!/bin/sh
set -eu
if [ "$#" -ne 2 ]; then
    printf 'Uso: %s CHAVE_PUBLICA_X25519_HEX EMAIL\n' "$0" >&2
    exit 2
fi
script_dir="$(dirname "$0")"
container="$(docker ps --quiet \
    --filter label=com.docker.compose.project=logpose_app \
    --filter label=com.docker.compose.service=app)"
[ -n "$container" ] || { printf 'App GPTracking indisponível\n' >&2; exit 1; }
docker exec -i "$container" python - "$@" < "$script_dir/setup-owner.py"

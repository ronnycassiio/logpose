#!/bin/sh
set -eu
umask 077

if [ "$#" -ne 1 ]; then
    printf 'Uso: %s NOME_DO_PROJETO_COMPOSE\n' "$0" >&2
    exit 2
fi
project="$1"
backup_dir=/opt/logpose/backups
install -d -m 0700 "$backup_dir"

container="$(docker ps --quiet \
    --filter "label=com.docker.compose.project=$project" \
    --filter "label=com.docker.compose.service=db")"
if [ -z "$container" ]; then
    printf 'Banco do projeto GPTracking indisponível\n' >&2
    exit 1
fi

destination="$backup_dir/logpose-$(date -u +%Y%m%dT%H%M%SZ).dump"
temporary="$(mktemp "$backup_dir/.logpose.XXXXXX")"
trap 'rm -f "$temporary"' EXIT HUP INT TERM
docker exec "$container" pg_dump -U logpose -d logpose -Fc > "$temporary"
docker exec -i "$container" pg_restore -l < "$temporary" > /dev/null
mv "$temporary" "$destination"
find "$backup_dir" -maxdepth 1 -type f -name 'logpose-*.dump' -mtime +13 -delete
printf 'Backup validado: %s\n' "$destination"

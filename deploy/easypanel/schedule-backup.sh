#!/bin/sh
set -eu

cd /opt/logpose-source
sh deploy/easypanel/backup.sh logpose_app
printf '%s\n' '20 3 * * * root /bin/sh /opt/logpose-source/deploy/easypanel/backup.sh logpose_app' \
    > /etc/cron.d/logpose-db
chmod 0644 /etc/cron.d/logpose-db
printf '%s\n' 'Backup local agendado para 03:20 no horário do servidor'

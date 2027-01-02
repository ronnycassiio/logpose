#!/bin/bash
set -e

echo "=== GPTracking Starting ==="
echo "Running database migrations..."

# Execute the main command
exec "$@"

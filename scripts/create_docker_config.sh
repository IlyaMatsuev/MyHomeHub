#!/usr/bin/env bash
set -euo pipefail

CONFIG_FILE="${HOME}/.docker/config.json"

# Docker creates a folder owned by root here when the watcher starts without this file
if [ -d "${CONFIG_FILE}" ] && ! rmdir "${CONFIG_FILE}" 2> /dev/null; then
    echo "Error: '${CONFIG_FILE}' has to be a file, but it's a folder. Remove it and try again: sudo rm -r '${CONFIG_FILE}'" >&2
    exit 1
fi

if [ ! -e "${CONFIG_FILE}" ]; then
    umask 077
    mkdir -p "$(dirname "${CONFIG_FILE}")"
    echo '{}' > "${CONFIG_FILE}"
fi

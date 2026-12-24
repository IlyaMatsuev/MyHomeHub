#!/usr/bin/env bash
set -euo pipefail

CONFIG_DIR="${HOME}/.docker"
CONFIG_FILE="${CONFIG_DIR}/config.json"

# Docker creates a folder owned by root here when the watcher starts without this file
if [ -d "${CONFIG_FILE}" ]; then
    rmdir "${CONFIG_FILE}" 2> /dev/null || true
fi

if [ ! -f "${CONFIG_FILE}" ]; then
    umask 077
    if ! { mkdir -p "${CONFIG_DIR}" && echo '{}' > "${CONFIG_FILE}"; } 2> /dev/null; then
        echo "Error: can't create the file '${CONFIG_FILE}', probably because Docker created a folder owned by root there." >&2
        echo "Fix it and try again: sudo rm -r '${CONFIG_FILE}'; sudo chown $(id -un) '${CONFIG_DIR}'" >&2
        exit 1
    fi
fi

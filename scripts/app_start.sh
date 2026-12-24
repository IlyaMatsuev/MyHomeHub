#!/usr/bin/env bash
set -euo pipefail

# Start all docker services in dependency order, recreate only the ones with changes

cd "$(dirname "$0")/.."

REQUIRED_SETTINGS=(REGISTRATION_TOTP_SECRET JWT_SECRET MQTT_USERNAME MQTT_PASSWORD Z2M_COORDINATOR_URL)
Z2M_CONFIG_FILE="configs/zigbee2mqtt/configuration.yaml"

read_setting() {
    node -p 'util.parseEnv(fs.readFileSync(".env", "utf8"))[process.argv[1]] ?? ""' "$1"
}

if [ ! -f .env ]; then
    echo "Error: .env file does not exist, create it from .env.example" >&2
    exit 1
fi

missing_settings=()
for name in "${REQUIRED_SETTINGS[@]}"; do
    [ -n "$(read_setting "${name}")" ] || missing_settings+=("${name}")
done
if [ ${#missing_settings[@]} -gt 0 ]; then
    echo "Error: these settings are required, but empty in .env: ${missing_settings[*]}" >&2
    exit 1
fi

docker compose pull

npm run mongo:start
npm run redis:start

npm run mqtt:start
bash ./scripts/create_mqtt_user.sh "$(read_setting MQTT_USERNAME)" "$(read_setting MQTT_PASSWORD)"

previous_z2m_config="$(cat "${Z2M_CONFIG_FILE}" 2> /dev/null || true)"
npm run zigbee:config:sync
if [ "$(cat "${Z2M_CONFIG_FILE}")" = "${previous_z2m_config}" ]; then
    docker compose up -d zigbee2mqtt
else
    docker compose up -d zigbee2mqtt --force-recreate
fi

# These two don't notice a changed .env and ~/.docker/config.json otherwise
npm run restart
npm run watcher:restart

#!/usr/bin/env node

/**
 * Prepares Zigbee2MQTT to run against the local MQTT broker:
 *   - validates required Z2M_* / MQTT_* variables in .env
 *   - renders configs/zigbee2mqtt/configuration.example.yaml into configs/zigbee2mqtt/configuration.yaml with their values
 *   - creates the Z2M_MQTT_USERNAME user in the MQTT broker, or updates its password
 * Invoked by the `zigbee:start` / `zigbee:restart` npm scripts.
 */

const fs = require('fs');
const path = require('path');
const util = require('util');
const child_process = require('child_process');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');
const ENV_RELATIVE_FILE = path.relative(ROOT, ENV_FILE);
const Z2M_TEMPLATE_FILE = path.join(ROOT, 'configs/zigbee2mqtt/configuration.example.yaml');
const Z2M_CONFIG_FILE = path.join(ROOT, 'configs/zigbee2mqtt/configuration.yaml');
const CREATE_MQTT_USER_SCRIPT = path.join(__dirname, 'create_mqtt_user.sh');

const REQUIRED_VARS = [
    'Z2M_MQTT_DOMAIN',
    'MQTT_PORT',
    'Z2M_MQTT_USERNAME',
    'Z2M_MQTT_PASSWORD',
    'Z2M_NETWORK_KEY',
    'Z2M_PAN_ID',
    'Z2M_EXT_PAN_ID',
    'Z2M_COORDINATOR_URL',
];
const STRING_VARS = new Set(['Z2M_MQTT_USERNAME', 'Z2M_MQTT_PASSWORD', 'Z2M_COORDINATOR_URL']);

main();

function main() {
    if (!fs.existsSync(ENV_FILE)) {
        fail(`.env file does not exist at ${ENV_RELATIVE_FILE}`);
    }
    if (!fs.existsSync(Z2M_TEMPLATE_FILE)) {
        fail(`template file does not exist at ${path.relative(ROOT, Z2M_TEMPLATE_FILE)}`);
    }

    const env = util.parseEnv(fs.readFileSync(ENV_FILE, 'utf8'));

    const missing = REQUIRED_VARS.filter(name => !env[name]);
    if (missing.length) {
        fail(`missing required variable(s) in .env: ${missing.join(', ')}`);
    }

    const substitutions = {
        MQTT_SERVER_URL: yamlString(`mqtt://${env.Z2M_MQTT_DOMAIN}:${env.MQTT_PORT}`),
    };
    for (const name of REQUIRED_VARS) {
        substitutions[name] = STRING_VARS.has(name) ? yamlString(env[name]) : env[name];
    }

    const renderedConfig = renderTemplate(fs.readFileSync(Z2M_TEMPLATE_FILE, 'utf8'), substitutions);
    const currentConfig = readCurrentConfig();
    const config = mergeConfigs(currentConfig, renderedConfig);

    if (!util.isDeepStrictEqual(config, currentConfig)) {
        fs.writeFileSync(Z2M_CONFIG_FILE, yaml.dump(config));
        console.log(`Rendered ${path.relative(ROOT, Z2M_CONFIG_FILE)} from ${path.relative(ROOT, Z2M_TEMPLATE_FILE)}`);
    }

    createMqttUser(env.Z2M_MQTT_USERNAME, env.Z2M_MQTT_PASSWORD);
}

function fail(message) {
    console.error(`Error: ${message}`);
    process.exit(1);
}

function readCurrentConfig() {
    if (!fs.existsSync(Z2M_CONFIG_FILE)) {
        return {};
    }

    const config = yaml.load(fs.readFileSync(Z2M_CONFIG_FILE, 'utf8'));
    if (config === null || config === undefined) {
        return {};
    }
    if (!isPlainObject(config)) {
        fail(`existing ${path.relative(ROOT, Z2M_CONFIG_FILE)} is not a YAML mapping, remove it to render a fresh one`);
    }
    return config;
}

function mergeConfigs(existing, rendered) {
    const merged = { ...existing };
    for (const [key, value] of Object.entries(rendered)) {
        merged[key] = isPlainObject(value) && isPlainObject(existing[key]) ? mergeConfigs(existing[key], value) : value;
    }
    return merged;
}

function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function yamlString(value) {
    return `'${value.replace(/'/g, "''")}'`;
}

function renderTemplate(template, substitutions) {
    return yaml.load(
        template.replace(/__([A-Z0-9_]+?)__/g, (_, name) => {
            if (!(name in substitutions)) {
                fail(`template references unknown placeholder '${name}'`);
            }
            return substitutions[name];
        }),
    );
}

function createMqttUser(username, password) {
    const result = child_process.spawnSync('bash', [CREATE_MQTT_USER_SCRIPT, username, password], { stdio: 'inherit' });
    if (result.error || result.status !== 0) {
        fail(`failed to create MQTT user '${username}'`);
    }
}

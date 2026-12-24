#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENV_FILE = path.resolve(__dirname, '../.env');
const RESERVED_PAN_IDS = [0, 0xffff];

const GENERATORS = {
    USER_PASSWORD_SECRET: randomHex,
    USER_PASSWORD_SALT: randomHex,
    JWT_REFRESH_SECRET: randomHex,
    MONGO_INITDB_ROOT_PASSWORD: randomHex,
    Z2M_MQTT_PASSWORD: randomHex,
    Z2M_NETWORK_KEY: () => randomByteList(16),
    Z2M_PAN_ID: randomPanId,
    Z2M_EXT_PAN_ID: () => randomByteList(8),
};

main();

function main() {
    if (!fs.existsSync(ENV_FILE)) {
        fail('.env file does not exist, create it from .env.example');
    }

    const generated = [];
    const env = fs.readFileSync(ENV_FILE, 'utf8').replace(/^(\w+)=GENERATE\s*?$/gm, (_, name) => {
        if (!GENERATORS[name]) {
            fail(`${name} is set to GENERATE but no generator is defined for it`);
        }
        generated.push(name);
        return `${name}=${GENERATORS[name]()}`;
    });

    if (generated.length) {
        fs.writeFileSync(ENV_FILE, env);
        console.log(`Generated and saved to .env: ${generated.join(', ')}`);
    }
}

function fail(message) {
    console.error(`Error: ${message}`);
    process.exit(1);
}

function randomHex() {
    return crypto.randomBytes(32).toString('hex');
}

function randomByteList(count) {
    const bytes = Array.from(crypto.randomBytes(count)).map(b => `0x${b.toString(16).padStart(2, '0')}`);
    return `[${bytes.join(',')}]`;
}

function randomPanId() {
    while (true) {
        const byte = crypto.randomBytes(2).readUInt16BE(0);
        if (!RESERVED_PAN_IDS.includes(byte)) {
            return `0x${byte.toString(16).padStart(4, '0')}`;
        }
    }
}

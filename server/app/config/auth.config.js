const fs = require('fs');
const crypto = require('crypto');
//const path = require('path');

// Relative key paths are resolved from the server folder, not from wherever node was started.
//const SERVER_ROOT = path.join(__dirname, '..', '..');

function readKeyFile(envName) {
    const file = process.env[envName];
    if (!file) throw new Error(`Missing required environment variable: ${envName}`);
    return fs.readFileSync(file, 'utf-8');
}

// Parse once at startup: a malformed or missing key crashes the boot,
// not the first user who tries to log in.
const privateKey = crypto.createPrivateKey(readKeyFile('JWT_PRIVATE_KEY_FILE'));
const publicKey = crypto.createPublicKey(readKeyFile('JWT_PUBLIC_KEY_FILE'));


// The two files must be a matching pair: prove it once, at startup.
const probe = Buffer.from('key-pair-check');
const signature = crypto.sign('sha256', probe, privateKey);
if (!crypto.verify('sha256', probe, publicKey, signature)) {
    throw new Error('JWT_PRIVATE_KEY_FILE and JWT_PUBLIC_KEY_FILE are not a matching key pair');
}

module.exports = {
    privateKey,
    publicKey,
    algorithm: 'ES256',
    issuer: 'amaken-auth',
    audience: 'amaken-api',
};
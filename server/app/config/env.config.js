function requireEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

module.exports = {
    dbUrl: requireEnv('DB_URL'),
    allowedOrigins: requireEnv('ALLOWED_ORIGIN').split(',').map(s => s.trim()),
};
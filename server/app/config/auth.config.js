if (!process.env.JWT_SECRET) {
    throw new Error('Missing required environment variable: JWT_SECRET');
}

module.exports = { secret: process.env.JWT_SECRET };
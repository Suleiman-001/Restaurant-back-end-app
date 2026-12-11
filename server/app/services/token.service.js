const crypto = require('crypto');
const createError = require('http-errors');
const jwt = require('jsonwebtoken');
const config = require('../config/auth.config');
const RefreshToken = require('../models/refreshToken');

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function signAccessToken(user) {
    if (!user.populated('roles')) {
        throw new Error('signAccessToken: user.roles must be populated');
    }
    return jwt.sign(
        { roles: user.roles.map(r => r.name), tv: user.tokenVersion },
        config.privateKey,
        {
            algorithm: config.algorithm,
            expiresIn: ACCESS_TTL_SECONDS,
            issuer: config.issuer,
            audience: config.audience,
            subject: user.id,
        });
}

// Create a new refresh token. the raw value is returned ONCE; only its hash is stored.
async function issueRefreshToken(userId, { family = crypto.randomUUID(), userAgent } = {}) {
    const token = crypto.randomBytes(32).toString('base64url');
    await RefreshToken.create({
        user: userId,
        family,
        tokenHash: sha256(token),
        expireAt: new Date(Date.now() + REFRESH_TTL_MS),
        userAgent
    });
    return { token, family };
}

const revokeFamily = family =>
    RefreshToken.updateMany({ family, revokedAt: null }, { $set: { revokedAt: new Date() } });


async function rotateRefreshToken(token) {
    const tokenHash = sha256(token);

    // Calim the token atomically: only ONE request can ever succeed with a given token
    const current = await RefreshToken.findOneAndUpdate(
        { tokenHash, usedAt: null, revokedAt: null, expireAt: { $gt: new Date() } },
        { $set: { usedAt: new Date() } }
    );

    if (!current) {
        // Unknown, expired, or already used. Already used = someone replayed an old token.
        const known = await RefreshToken.findOne({ tokenHash });
        if (known && (known.usedAt || known.revokedAt)) {
            await revokeFamily(known.family);
        }
        throw createError(401, 'Invalid refresh token');
    }


    let next;
    try {
        next = await issueRefreshToken(current.user, { family: current.family });
    } catch (err) {
        // give the claimed token back so the client can retry
        await RefreshToken.updateOne({ _id: current._id }, { $set: { usedAt: null } });
        throw err;
    }
    return { userId: current.user, token: next.token };
}

async function revokeByToken(token) {
    const known = await RefreshToken.findOne({ tokenHash: sha256(token) });
    if (known) await revokeFamily(known.family);
}

module.exports = {
    REFRESH_TTL_MS,
    signAccessToken,
    issueRefreshToken,
    rotateRefreshToken,
    revokeByToken
};
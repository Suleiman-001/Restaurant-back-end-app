const { authJwt } = require('../middleware');
const controller = require('../controllers/auth.controller');

module.exports = function (app) {
    app.get(
        '/api/auth/me',
        [
            authJwt.verifyToken
        ], controller.me
    )
    app.post(
        '/api/auth/signup',
        controller.signup
    );

    app.post(
        '/api/auth/signin',
        controller.signin
    );
    app.post(
        '/api/auth/refresh',
        controller.refresh
    );
    app.post('/api/auth/logout',
        controller.logout
    );
    app.post('/api/auth/logout-all',
        [
            authJwt.verifyToken
        ],
        controller.logoutAll
    );
};
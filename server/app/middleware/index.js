const authJwt = require('./authJwt');
const verifySignUp = require('./verifySingUp');
const errorHandler = require('./errorhandler');

module.exports = {
    authJwt,
    verifySignUp,
    errorHandler
};
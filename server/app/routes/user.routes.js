const { authJwt } = require('../middleware');
const controller = require('../controllers/user.controller');
const setRole = require('../controllers/setRole.controller')
const express = require('express');

const app = express()

const router = express.Router();

app.use(function (req, res, next) {
  res.header(
    "Access-Control-Allow-Headers",
    "x-access-token, Origin, Content-Type, Accept"
  );
  next();
});


router.get('/test/all',
  controller.allAccess)
router.get('/test/user',
  [authJwt.verifyToken],
  controller.userBoard)
router.get('/test/mod',
  [authJwt.verifyToken, authJwt.isModerator],
  controller.moderatorBoard)
router.get('/test/admin',
  [authJwt.verifyToken, authJwt.isAdmin],
  controller.adminBoard)

router.put('/users/:id/roles', [authJwt.verifyToken, authJwt.isAdmin], setRole.setRole)

module.exports = router

//odule.exports = function (app) {
// app.use(function (req, res, next) {
//   res.header(
//     "Access-Control-Allow-Headers",
//     "x-access-token, Origin, Content-Type, Accept"
//   );
//   next();
// });
//
// app.get("/api/test/all", controller.allAccess);
//
// app.get("/api/test/user", [authJwt.verifyToken], controller.userBoard);
//
// app.get(
//   "/api/test/mod",
//   [authJwt.verifyToken, authJwt.isModerator],
//   controller.moderatorBoard
// );
//
// app.get(
//   "/api/test/admin",
//   [authJwt.verifyToken, authJwt.isAdmin],
//   controller.adminBoard
// );
//};
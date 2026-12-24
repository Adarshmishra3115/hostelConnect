const session = require('express-session');
const { Op } = require('sequelize');
const appConfig = require('./appConfig');
const { UserSession } = require('../models');

class SequelizeSessionStore extends session.Store {
  get(sid, cb) {
    UserSession.findByPk(sid)
      .then((row) => {
        if (!row) return cb(null, null);
        if (row.expires && row.expires.getTime() <= Date.now()) {
          return row.destroy().then(() => cb(null, null), () => cb(null, null));
        }
        return cb(null, JSON.parse(row.data));
      })
      .catch((err) => cb(err));
  }

  set(sid, sess, cb) {
    const expires =
      sess.cookie && sess.cookie.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + appConfig.sessionMaxAgeMs);
    const userId = sess.userId || null;
    const data = JSON.stringify(sess);
    UserSession.upsert({ sid, user_id: userId, expires, data })
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  destroy(sid, cb) {
    UserSession.destroy({ where: { sid } })
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  touch(sid, sess, cb) {
    const expires =
      sess.cookie && sess.cookie.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + appConfig.sessionMaxAgeMs);
    UserSession.update({ expires }, { where: { sid } })
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  async destroyByUserId(userId) {
    return UserSession.destroy({ where: { user_id: userId } });
  }

  async pruneExpired() {
    return UserSession.destroy({ where: { expires: { [Op.lt]: new Date() } } });
  }
}

const sessionStore = new SequelizeSessionStore();

const sessionMiddleware = session({
  name: 'hc.sid',
  secret: appConfig.sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: appConfig.cookieSecure,
    maxAge: appConfig.sessionMaxAgeMs,
  },
});

module.exports = { sessionMiddleware, sessionStore };

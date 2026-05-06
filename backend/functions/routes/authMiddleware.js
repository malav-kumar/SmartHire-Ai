const admin = require('firebase-admin');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) {
      return res.status(401).json({ error: { message: 'Authentication required', code: 'auth_required' } });
    }
    req.user = await admin.auth().verifyIdToken(token);
    return next();
  } catch (err) {
    return res.status(401).json({ error: { message: 'Invalid authentication token', code: 'invalid_token' } });
  }
}

module.exports = { requireAuth };

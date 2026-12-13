const jwt = require('jsonwebtoken');

// Read the JWT from an "Authorization: Bearer <token>" header, falling back
// to the jwt cookie. The header is needed in browsers that block
// third-party cookies (Safari, Firefox), where the cookie set by this API
// is not sent with requests from the frontend's domain.
const getToken = (req) => {
  const header = req.get ? req.get('authorization') : req.headers?.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return req.cookies ? req.cookies.jwt : undefined;
};
exports.getToken = getToken;

exports.authenticateToken = (req, res, next) => {
  const token = getToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token.' });
  }
};

exports.generateToken = (user) => {
  const token = jwt.sign(
    { 
      id: user._id,
      email: user.email,
      name: user.name,
      picture: user.picture
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
  return token;
}; 
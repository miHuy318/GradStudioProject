// Browsers may call the API only from the one origin named in CORS_ORIGIN. With none configured,
// no CORS headers are sent at all (the Vite proxy makes the browser's calls same-origin).
export function cors(allowedOrigin) {
  return (req, res, next) => {
    const origin = req.get('origin');
    if (!allowedOrigin || origin !== allowedOrigin) return next();
    res.set('Access-Control-Allow-Origin', allowedOrigin);
    res.vary('Origin');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      return res.status(204).end();
    }
    next();
  };
}

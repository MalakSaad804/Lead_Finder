// Custom Request Logger Middleware

const requestLogger = (req, res, next) => {
  console.log("Method:", req.method);
  console.log("URL:", req.url);

  next();
};

// Export Middleware
module.exports = requestLogger;

// Request logger middleware to record incoming HTTP method and URL
const requestLogger = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);

  // Pass control to the next middleware or route handler
  next();
};

export default requestLogger;

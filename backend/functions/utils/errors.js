function httpError(status, message, code = 'request_error', details) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (details) err.details = details;
  return err;
}

module.exports = { httpError };

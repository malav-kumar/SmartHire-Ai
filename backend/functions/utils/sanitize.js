function sanitizeText(value) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .replace(/\u0000/g, '')
    .trim();
}

module.exports = { sanitizeText };

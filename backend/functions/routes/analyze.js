const express = require('express');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { requireAuth } = require('./authMiddleware');
const { analyzeCandidate } = require('../aiService');
const { sanitizeText } = require('../utils/sanitize');
const { rateLimit } = require('../utils/rateLimit');
const { analyzeSchema, parseRequest } = require('../utils/validation');
const { getAiProvider } = require('../config');

const router = express.Router();

router.post('/', requireAuth, rateLimit, async (req, res, next) => {
  try {
    const parsed = parseRequest(analyzeSchema, req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const payload = {
      resume_text: sanitizeText(parsed.data.resume_text),
      job_description: sanitizeText(parsed.data.job_description)
    };

    const result = await analyzeCandidate(payload);
    await getFirestore().collection('evaluations').add({
      userId: req.user.uid,
      type: 'single',
      candidateName: result.candidate?.name || null,
      score: result.evaluation?.score ?? null,
      result,
      modelProvider: getAiProvider(),
      createdAt: FieldValue.serverTimestamp()
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

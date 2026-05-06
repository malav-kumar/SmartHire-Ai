const express = require('express');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { requireAuth } = require('./authMiddleware');
const { rankCandidates } = require('../aiService');
const { sanitizeText } = require('../utils/sanitize');
const { rateLimit } = require('../utils/rateLimit');
const { parseRequest, rankSchema } = require('../utils/validation');
const { getAiProvider } = require('../config');

const router = express.Router();

router.post('/', requireAuth, rateLimit, async (req, res, next) => {
  try {
    const parsed = parseRequest(rankSchema, req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const payload = {
      resumes: parsed.data.resumes.map((resume) => ({
        name: sanitizeText(resume.name || ''),
        resume_text: sanitizeText(resume.resume_text)
      })),
      job_description: sanitizeText(parsed.data.job_description)
    };

    const result = await rankCandidates(payload);
    await getFirestore().collection('evaluations').add({
      userId: req.user.uid,
      type: 'ranking',
      candidateCount: payload.resumes.length,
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

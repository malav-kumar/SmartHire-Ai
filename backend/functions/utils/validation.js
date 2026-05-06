const { z } = require('zod');
const { MAX_RESUMES_PER_RANKING } = require('../config');

const textField = (name) => z.string().trim().min(1, `${name} is required`).max(30000, `${name} is too long`);

const analyzeSchema = z.object({
  resume_text: textField('resume_text'),
  job_description: textField('job_description')
}).strict();

const rankSchema = z.object({
  resumes: z.array(
    z.object({
      name: z.string().trim().max(120).optional().default(''),
      resume_text: textField('resume_text')
    }).strict()
  ).min(1, 'At least one resume is required').max(MAX_RESUMES_PER_RANKING, `Maximum ${MAX_RESUMES_PER_RANKING} candidates per ranking request`),
  job_description: textField('job_description')
}).strict();

function parseRequest(schema, body) {
  const parsed = schema.safeParse(body);
  if (parsed.success) return { data: parsed.data, error: null };
  return {
    data: null,
    error: {
      message: 'Invalid input',
      code: 'invalid_input',
      details: parsed.error.flatten().fieldErrors
    }
  };
}

module.exports = { analyzeSchema, parseRequest, rankSchema };

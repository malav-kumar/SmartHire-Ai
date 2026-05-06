const assert = require('assert');
const { deterministicAnalyze, deterministicRank } = require('../deterministicEvaluator');

(async function run() {
  const resume = 'Alice Sharma is a Data Scientist with 4 years of experience in Python, Machine Learning, and SQL. She built fraud detection models and worked on data analysis projects.';
  const job = 'We are hiring a Data Scientist. Required skills: Python, Machine Learning, SQL. Minimum 2 years of experience. Preferred: fraud detection experience.';

  const analysis = deterministicAnalyze({ resume_text: resume, job_description: job });
  assert.strictEqual(analysis.candidate.name, 'Alice Sharma');
  assert.strictEqual(analysis.evaluation.score, 100);
  assert.deepStrictEqual(analysis.evaluation.missing_skills, []);
  assert.strictEqual(analysis.recommendation, 'Select');
  assert.strictEqual(analysis.evaluation.recommendation, 'Select');

  const ranking = await deterministicRank({
    job_description: job,
    resumes: [
      { name: 'Alice Sharma', resume_text: resume },
      { name: 'Rahul Verma', resume_text: 'Rahul Verma has 2 years of experience in Python and SQL. Worked on reporting projects.' }
    ]
  });
  assert.strictEqual(ranking.ranking[0].name, 'Alice Sharma');
  assert.strictEqual(ranking.ranking[0].rank, 1);
  assert.ok(ranking.ranking[0].score > ranking.ranking[1].score);

  console.log('All tests passed');
}());

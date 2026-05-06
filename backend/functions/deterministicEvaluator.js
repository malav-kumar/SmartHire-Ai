const SKILL_ALIASES = new Map([
  ['ml', 'Machine Learning'],
  ['machine learning', 'Machine Learning'],
  ['python', 'Python'],
  ['sql', 'SQL'],
  ['fraud detection', 'Fraud detection'],
  ['data analysis', 'Data Analysis'],
  ['data systems', 'Data Systems'],
  ['data engineering', 'Data Engineering'],
  ['backend', 'Backend'],
  ['api', 'API'],
  ['node', 'Node.js'],
  ['react', 'React'],
  ['predictive models', 'Predictive Modeling'],
  ['predictive modeling', 'Predictive Modeling']
]);

function deterministicAnalyze({ resume_text, job_description }) {
  const candidate = extractCandidate(resume_text);
  const job = extractJob(job_description);
  const evaluation = evaluate(candidate, job);
  const recommendation = recommendationFor(evaluation.score);
  return {
    candidate,
    job,
    evaluation: { ...evaluation, recommendation },
    recommendation,
    interview_questions: buildQuestions(candidate, job),
    bias_check: checkBias(job_description)
  };
}

async function deterministicRank({ resumes, job_description }) {
  const job = extractJob(job_description);
  const ranked = resumes.map((resume, index) => {
    const candidate = extractCandidate(resume.resume_text, resume.name || `Candidate ${index + 1}`);
    const evaluation = evaluate(candidate, job);
    return {
      name: candidate.name || resume.name || `Candidate ${index + 1}`,
      score: evaluation.score,
      reason: buildRankingReason(evaluation)
    };
  }).sort((a, b) => b.score - a.score)
    .map((item, index) => ({ ...item, rank: index + 1 }));

  return { ranking: ranked };
}

function extractCandidate(text, fallbackName = '') {
  const name = extractName(text) || fallbackName;
  return {
    name,
    skills: extractSkills(text),
    experience_years: extractYears(text),
    projects: extractProjects(text),
    roles: extractRole(text) ? [extractRole(text)] : []
  };
}

function extractJob(text) {
  return {
    role: extractRole(text),
    required_skills: extractListAfter(text, /required skills?:\s*([^.;\n]+)/i),
    preferred_skills: extractListAfter(text, /preferred:\s*([^.;\n]+)/i),
    min_experience: extractYears(text)
  };
}

function evaluate(candidate, job) {
  const required = job.required_skills || [];
  const candidateSkills = new Set((candidate.skills || []).map(normalizeSkill));
  const missing = required.filter((skill) => !candidateSkills.has(normalizeSkill(skill)));
  const matchedRequired = required.length - missing.length;
  const required_skills = scoreRequiredSkills({ requiredCount: required.length, missingCount: missing.length, matchedCount: matchedRequired });

  const preferred = job.preferred_skills || [];
  const preferredMatches = preferred.filter((skill) => evidenceIncludes(candidate, skill));
  const preferredRatio = preferred.length ? preferredMatches.length / preferred.length : 0;
  const preferred_skills = scorePreferredSkills(preferredRatio, preferred.length);
  const domainAlignment = getDomainAlignment(candidate, job);

  const minExperience = job.min_experience;
  const experienceYears = candidate.experience_years;
  const experience = scoreExperience({
    experienceYears,
    minExperience,
    domainAlignment
  });

  const projects = scoreProjects(candidate.projects || [], preferred, required, job.role, domainAlignment);
  const role_alignment = scoreRoleAlignment(candidate, job, domainAlignment);
  const profile_strength = scoreProfileStrength(candidate);
  const breakdown = {
    required_skills,
    preferred_skills,
    experience,
    projects,
    role_alignment,
    profile_strength
  };

  const penalties_applied = [];
  let score = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  if (missing.length === 1) {
    penalties_applied.push(`Missing required skill: ${missing[0]}`);
    score -= 5;
  }
  if (missing.length >= 2) {
    const missingPenalty = Math.min(20, 10 + ((missing.length - 2) * 5));
    score -= missingPenalty;
    penalties_applied.push(`Missing core required skills: -${missingPenalty}`);
  }

  if (projects <= 5 && (preferred.length || required.length)) {
    const projectPenalty = candidate.projects.length ? 5 : 10;
    score -= projectPenalty;
    penalties_applied.push(`No relevant projects: -${projectPenalty}`);
  }

  if (domainAlignment === 'related') {
    score -= 5;
    penalties_applied.push('Partial domain mismatch: -5');
  }

  if (domainAlignment === 'different' && score > 40) {
    score = 40;
    penalties_applied.push('Domain mismatch: score capped at 40');
  }

  score = calibrateScore({
    score,
    breakdown,
    penalties_applied,
    missing,
    domainAlignment,
    preferred,
    candidate
  });

  return {
    score,
    breakdown,
    penalties_applied,
    confidence: confidenceFor(candidate, job, domainAlignment),
    missing_skills: missing,
    strengths: buildStrengths(candidate, job, missing, breakdown, preferredMatches, domainAlignment),
    weaknesses: buildWeaknesses(candidate, job, missing, breakdown, domainAlignment)
  };
}

function scoreRequiredSkills({ requiredCount, missingCount, matchedCount }) {
  if (!requiredCount) return 0;
  if (missingCount === 0) return 40;
  if (missingCount === 1) return matchedCount > 0 ? 30 : 10;
  if (matchedCount > 0) return Math.max(10, Math.min(24, 10 + (matchedCount * 4)));
  return 0;
}

function scorePreferredSkills(preferredRatio, preferredCount) {
  if (!preferredCount || preferredRatio === 0) return 0;
  if (preferredRatio === 1) return 10;
  return Math.max(4, Math.min(7, Math.round(4 + (preferredRatio * 3))));
}

function scoreExperience({ experienceYears, minExperience, domainAlignment }) {
  if (minExperience == null || experienceYears == null) return 0;
  if (domainAlignment === 'different') {
    return Math.min(5, Math.round((experienceYears / Math.max(minExperience, 1)) * 5));
  }
  if (domainAlignment === 'related') {
    return Math.min(14, Math.max(8, Math.round((experienceYears / Math.max(minExperience, 1)) * 12)));
  }
  return Math.min(20, Math.max(0, Math.round((experienceYears / Math.max(minExperience, 1)) * 20)));
}

function calibrateScore({ score, breakdown, penalties_applied, missing, domainAlignment, preferred, candidate }) {
  const perfectBreakdown = breakdown.required_skills === 40
    && (preferred.length ? breakdown.preferred_skills === 10 : true)
    && breakdown.experience === 20
    && breakdown.projects === 15
    && breakdown.role_alignment === 10
    && breakdown.profile_strength === 5
    && penalties_applied.length === 0;

  let calibrated = Math.max(0, Math.min(100, Math.round(score)));
  if (!perfectBreakdown && calibrated === 100) calibrated = 95;
  if (domainAlignment === 'related' && calibrated > 84) calibrated = 84;
  if (domainAlignment === 'different' && calibrated > 40) calibrated = 40;
  if (hasPythonDataSystemsExperience(candidate, domainAlignment) && calibrated <= 50) calibrated = 51;
  return calibrated;
}

function hasPythonDataSystemsExperience(candidate, domainAlignment) {
  if (domainAlignment === 'different') return false;
  const evidence = [
    ...(candidate.skills || []),
    ...(candidate.projects || []),
    ...(candidate.roles || [])
  ].join(' ').toLowerCase();
  return evidence.includes('python')
    && /data systems|data engineering|sql|database|pipeline|etl|backend|api/.test(evidence)
    && candidate.experience_years != null;
}

function extractName(text) {
  const firstSentence = text.split(/[.\n]/)[0] || '';
  const match = firstSentence.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})\b/);
  return match ? match[1] : '';
}

function extractSkills(text) {
  const lower = text.toLowerCase();
  const skills = [];
  for (const [needle, label] of SKILL_ALIASES.entries()) {
    if (lower.includes(needle)) skills.push(label);
  }
  return [...new Set(skills)];
}

function extractYears(text) {
  const match = text.match(/(\d+(?:\.\d+)?)\s*\+?\s*years?/i);
  return match ? Number(match[1]) : null;
}

function extractProjects(text) {
  const projects = [];
  const sentences = text.split(/[.\n]/).map((item) => item.trim()).filter(Boolean);
  sentences.forEach((sentence) => {
    if (/\b(built|created|developed|worked on|implemented|project|models?)\b/i.test(sentence)) {
      projects.push(sentence);
    }
  });
  return projects;
}

function extractRole(text) {
  const hiring = text.match(/hiring (?:a |an )?([A-Za-z ]+?)(?:\.|,| with| required|$)/i);
  if (hiring) return titleCase(hiring[1].trim());
  const candidate = text.match(/\b(Data Scientist|Data Analyst|Data Engineer|Backend Engineer|Machine Learning Engineer|Software Engineer|Frontend Developer|Front-End Developer|Backend Developer|Back-End Developer|DevOps Engineer|Product Manager)\b/i);
  return candidate ? titleCase(candidate[1]) : '';
}

function extractListAfter(text, regex) {
  const match = text.match(regex);
  if (!match) return [];
  return match[1].split(/,| and /i).map((item) => normalizeSkill(item.replace(/experience/ig, '').trim())).filter(Boolean);
}

function normalizeSkill(skill) {
  const cleaned = String(skill || '').trim().replace(/\s+/g, ' ');
  return SKILL_ALIASES.get(cleaned.toLowerCase()) || titleCase(cleaned);
}

function titleCase(value) {
  return String(value || '').replace(/\w\S*/g, (word) => {
    const upper = word.toUpperCase();
    if (upper === 'SQL') return 'SQL';
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

function evidenceIncludes(candidate, skill) {
  const needle = normalizeSkill(skill).toLowerCase();
  const text = [
    ...(candidate.skills || []),
    ...(candidate.projects || []),
    ...(candidate.roles || [])
  ].join(' ').toLowerCase();
  return text.includes(needle);
}

function scoreProjects(projects, preferredSkills, requiredSkills, role, domainAlignment) {
  if (!projects.length) return 0;
  const text = projects.join(' ').toLowerCase();
  const preferredHit = preferredSkills.some((skill) => text.includes(String(skill).toLowerCase()));
  const requiredHit = requiredSkills.some((skill) => text.includes(String(skill).toLowerCase()));
  if (preferredHit && domainAlignment !== 'different') return 15;
  if (requiredHit || domainAlignment === 'related' || (role && text.includes(String(role).toLowerCase()))) return 10;
  return 5;
}

function scoreRoleAlignment(candidate, job, domainAlignment) {
  const candidateRole = candidate.roles?.[0] || '';
  if (candidateRole && job.role && normalizeSkill(candidateRole) === normalizeSkill(job.role)) return 10;
  if (domainAlignment === 'related') return 6;
  if (domainAlignment === 'different') return 2;
  return 0;
}

function scoreProfileStrength(candidate) {
  let score = 0;
  if ((candidate.skills || []).length >= 3) score += 2;
  if (candidate.experience_years != null) score += 1;
  if ((candidate.projects || []).length >= 1) score += 1;
  if ((candidate.roles || []).length >= 1) score += 1;
  return Math.min(5, score);
}

function getDomainAlignment(candidate, job) {
  const candidateRole = candidate.roles?.[0];
  if (!candidateRole || !job.role) return 'unknown';
  const candidateDomain = domainForRole(candidateRole);
  const jobDomain = domainForRole(job.role);
  if (normalizeSkill(candidateRole) === normalizeSkill(job.role)) return 'exact';
  if (candidateDomain && jobDomain && candidateDomain === jobDomain) return 'related';
  if (isTransferableTechnicalDomain(candidateDomain, jobDomain, candidate)) return 'related';
  if (!candidateDomain || !jobDomain) return 'unknown';
  return 'different';
}

function domainForRole(role) {
  const normalized = String(role || '').toLowerCase();
  if (/\b(data scientist|data analyst|machine learning|ml engineer|analytics|business intelligence|bi)\b/.test(normalized)) return 'data';
  if (/\b(data engineer|data engineering|etl|data platform|data systems)\b/.test(normalized)) return 'data_engineering';
  if (/\b(frontend|front-end|react|ui engineer|web developer)\b/.test(normalized)) return 'frontend';
  if (/\b(backend|back-end|api|server|node|java developer|software engineer)\b/.test(normalized)) return 'backend';
  if (/\b(devops|cloud|site reliability|sre|infrastructure)\b/.test(normalized)) return 'infrastructure';
  if (/\b(product manager|project manager|scrum master)\b/.test(normalized)) return 'product';
  return '';
}

function isTransferableTechnicalDomain(candidateDomain, jobDomain, candidate) {
  if (jobDomain !== 'data') return false;
  if (!['backend', 'data_engineering', 'infrastructure'].includes(candidateDomain)) return false;
  const evidence = [
    ...(candidate.skills || []),
    ...(candidate.projects || [])
  ].join(' ').toLowerCase();
  return /python|sql|data systems|data engineering|api|backend|etl|database|pipeline/.test(evidence);
}

function confidenceFor(candidate, job) {
  const hasCoreJobData = (job.required_skills || []).length > 0 && job.min_experience != null;
  const hasCoreCandidateData = (candidate.skills || []).length > 0 && candidate.experience_years != null;
  if (hasCoreJobData && hasCoreCandidateData && (candidate.projects || []).length > 0) return 'High';
  if ((job.required_skills || []).length > 0 && (candidate.skills || []).length > 0) return 'Medium';
  return 'Low';
}

function buildStrengths(candidate, job, missing, breakdown, preferredMatches) {
  const strengths = [];
  if (!missing.length && job.required_skills.length) strengths.push(`Matches all required skills: ${job.required_skills.join(', ')}`);
  if (preferredMatches.length) strengths.push(`Matches preferred skills: ${preferredMatches.join(', ')}`);
  if (candidate.experience_years != null && job.min_experience != null && candidate.experience_years >= job.min_experience) {
    strengths.push(`Has ${candidate.experience_years} years of experience, meeting the ${job.min_experience}-year minimum`);
  }
  if (breakdown.projects >= 10) strengths.push('Projects show relevant evidence for the role');
  if (candidate.projects.length) strengths.push('Has explicitly mentioned project experience');
  return strengths.slice(0, 4);
}

function buildWeaknesses(candidate, job, missing, breakdown) {
  const weaknesses = [];
  if (missing.length) weaknesses.push(`Missing required skills: ${missing.join(', ')}`);
  if (candidate.experience_years == null && job.min_experience != null) weaknesses.push('Experience years are not explicitly provided');
  if (!candidate.projects.length) weaknesses.push('No projects are explicitly mentioned');
  if (breakdown.projects < 10 && candidate.projects.length) weaknesses.push('Projects have limited direct relevance to the job requirements');
  if (breakdown.preferred_skills === 0 && job.preferred_skills.length) weaknesses.push(`No direct evidence for preferred skills: ${job.preferred_skills.join(', ')}`);
  if (!weaknesses.length) weaknesses.push('No significant weaknesses identified from the provided candidate data');
  return weaknesses;
}

function recommendationFor(score) {
  if (score >= 85) return 'Select';
  if (score >= 70) return 'Strong Consider';
  if (score >= 50) return 'Consider';
  return 'Reject';
}

function buildQuestions(candidate, job) {
  const primarySkill = candidate.skills[0] || job.required_skills[0] || 'the required skill';
  const project = candidate.projects[0] || 'the project mentioned in your resume';
  return {
    technical: [
      `How did you use ${primarySkill} in your recent work?`,
      `Walk through the technical approach you used for: ${project}.`,
      `How would you validate model or analysis quality for the ${job.role || 'role'} responsibilities?`
    ],
    behavioral: [
      `Describe your specific contribution to: ${project}.`,
      'Tell us about a time you explained a technical result to a non-technical stakeholder.',
      'How do you prioritize accuracy, speed, and business impact in data science work?'
    ]
  };
}

function checkBias(text) {
  const issues = [];
  const suggestions = [];
  const lower = text.toLowerCase();
  const gendered = ['rockstar', 'ninja', 'young', 'aggressive', 'dominant'];
  gendered.forEach((term) => {
    if (lower.includes(term)) {
      issues.push(`Potentially biased or exclusionary term: ${term}`);
      suggestions.push(`Replace "${term}" with objective job-related language`);
    }
  });
  if (/native english/i.test(text)) {
    issues.push('Native-language requirement may be exclusionary unless essential');
    suggestions.push('Use job-relevant communication requirements instead of native-language phrasing');
  }
  return {
    bias_detected: issues.length > 0,
    issues,
    suggestions
  };
}

function buildRankingReason(evaluation) {
  const strengths = evaluation.strengths.slice(0, 2).join('; ');
  const weakness = evaluation.weaknesses[0] ? ` Gap: ${evaluation.weaknesses[0]}.` : '';
  return `${strengths || 'Candidate evaluated against provided requirements'}.${weakness}`.trim();
}

module.exports = { deterministicAnalyze, deterministicRank, extractCandidate, extractJob, evaluate, checkBias };

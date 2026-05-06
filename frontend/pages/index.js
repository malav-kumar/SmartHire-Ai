import Head from 'next/head';
import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Brain, LogOut, Plus, Sparkles, Trash2 } from 'lucide-react';
import AuthForm from '../components/AuthForm';
import EvaluationCard from '../components/EvaluationCard';
import RankingList from '../components/RankingList';
import { analyzeCandidate, rankCandidates } from '../services/api';
import { auth, onAuthStateChanged, signOut } from '../services/firebase';

const emptyResume = { id: cryptoSafeId(), name: '', resume_text: '' };
const MAX_RANKING_CANDIDATES = 20;

function cryptoSafeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Math.random().toString(36).slice(2);
}

export default function Home() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [ranking, setRanking] = useState(null);
  const [rankingResumes, setRankingResumes] = useState([emptyResume]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [rankingLoading, setRankingLoading] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
  }, []);

  const canAnalyze = useMemo(
    () => resumeText.trim().length > 0 && jobDescription.trim().length > 0,
    [resumeText, jobDescription]
  );
  const canRank = useMemo(
    () => jobDescription.trim().length > 0 && rankingResumes.some((item) => item.resume_text.trim().length > 0),
    [jobDescription, rankingResumes]
  );

  async function handleAnalyze(event) {
    event.preventDefault();
    setError('');
    setEvaluation(null);
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const result = await analyzeCandidate({ resume_text: resumeText, job_description: jobDescription }, token);
      setEvaluation(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRank(event) {
    event.preventDefault();
    setError('');
    setRanking(null);
    setRankingLoading(true);
    try {
      const resumes = rankingResumes
        .map((item) => ({ name: item.name.trim(), resume_text: item.resume_text.trim() }))
        .filter((item) => item.resume_text);
      const token = await user.getIdToken();
      const result = await rankCandidates({ resumes, job_description: jobDescription }, token);
      setRanking(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setRankingLoading(false);
    }
  }

  function updateRankingResume(id, key, value) {
    setRankingResumes((items) => items.map((item) => (item.id === id ? { ...item, [key]: value } : item)));
  }

  function addRankingResume() {
    setRankingResumes((items) => {
      if (items.length >= MAX_RANKING_CANDIDATES) return items;
      return [...items, { id: cryptoSafeId(), name: '', resume_text: '' }];
    });
  }

  function removeRankingResume(id) {
    setRankingResumes((items) => (items.length === 1 ? items : items.filter((item) => item.id !== id)));
  }

  if (!authReady) {
    return <main className="centerScreen">Loading SmartHire AI...</main>;
  }

  if (!user) {
    return <AuthForm />;
  }

  return (
    <>
      <Head>
        <title>SmartHire AI</title>
        <meta name="description" content="AI-powered candidate evaluation and ranking system" />
      </Head>
      <main className="appShell">
        <header className="topbar">
          <div>
            <p className="eyebrow">SmartHire AI</p>
            <h1>Candidate evaluation workspace</h1>
          </div>
          <button className="ghostButton" onClick={() => signOut(auth)} type="button">
            <LogOut size={18} />
            Sign out
          </button>
        </header>

        {error ? <div className="alert">{error}</div> : null}

        <section className="workspaceGrid">
          <form className="panel" onSubmit={handleAnalyze}>
            <div className="panelTitle">
              <Brain size={20} />
              <h2>Single candidate analysis</h2>
            </div>
            <label>
              Resume text
              <textarea
                value={resumeText}
                onChange={(event) => setResumeText(event.target.value)}
                placeholder="Paste resume text here"
                rows={9}
              />
            </label>
            <label>
              Job description
              <textarea
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Paste job description here"
                rows={7}
              />
            </label>
            <button className="primaryButton" disabled={!canAnalyze || loading} type="submit">
              <Sparkles size={18} />
              {loading ? 'Analyzing...' : 'Analyze candidate'}
            </button>
          </form>

          <div className="panel resultPanel">
            <div className="panelTitle">
              <BarChart3 size={20} />
              <h2>Evaluation output</h2>
            </div>
            <EvaluationCard evaluation={evaluation} />
          </div>
        </section>

        <section className="panel fullWidthPanel">
          <div className="panelTitle">
            <BarChart3 size={20} />
            <h2>Multi-candidate ranking</h2>
          </div>
          <form onSubmit={handleRank}>
            <div className="candidateList">
              {rankingResumes.map((item, index) => (
                <div className="candidateInput" key={item.id}>
                  <div className="candidateInputHeader">
                    <strong>Candidate {index + 1}</strong>
                    <button className="iconButton" onClick={() => removeRankingResume(item.id)} type="button" title="Remove candidate">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <input
                    value={item.name}
                    onChange={(event) => updateRankingResume(item.id, 'name', event.target.value)}
                    placeholder="Optional candidate name"
                  />
                  <textarea
                    value={item.resume_text}
                    onChange={(event) => updateRankingResume(item.id, 'resume_text', event.target.value)}
                    placeholder="Paste resume text"
                    rows={5}
                  />
                </div>
              ))}
            </div>
            <div className="actionRow">
              <button className="secondaryButton" onClick={addRankingResume} type="button">
                <Plus size={18} />
                Add candidate
              </button>
              <button className="primaryButton" disabled={!canRank || rankingLoading} type="submit">
                <BarChart3 size={18} />
                {rankingLoading ? 'Ranking...' : 'Rank candidates'}
              </button>
            </div>
          </form>
          <RankingList ranking={ranking} />
        </section>
      </main>
    </>
  );
}

export default function EvaluationCard({ evaluation }) {
  if (!evaluation) {
    return <div className="emptyState">Run an analysis to see score, recommendation, strengths, gaps, and interview questions.</div>;
  }

  const result = evaluation.evaluation || {};

  return (
    <div className="evaluationStack">
      <div className="scoreBand">
        <div>
          <span>Score</span>
          <strong>{result.score ?? 0}</strong>
        </div>
        <div>
          <span>Recommendation</span>
          <strong>{evaluation.recommendation}</strong>
        </div>
        <div>
          <span>Confidence</span>
          <strong>{result.confidence || 'Low'}</strong>
        </div>
      </div>
      <BreakdownBlock breakdown={result.breakdown} />
      <ListBlock title="Penalties applied" items={result.penalties_applied} emptyText="None" />
      <ListBlock title="Strengths" items={result.strengths} />
      <ListBlock title="Weaknesses" items={result.weaknesses} />
      <ListBlock title="Missing skills" items={result.missing_skills} emptyText="None" />
      <ListBlock title="Technical questions" items={evaluation.interview_questions?.technical} />
      <ListBlock title="Behavioral questions" items={evaluation.interview_questions?.behavioral} />
    </div>
  );
}

function BreakdownBlock({ breakdown = {} }) {
  const rows = [
    ['Required skills', breakdown.required_skills, 40],
    ['Preferred skills', breakdown.preferred_skills, 10],
    ['Experience', breakdown.experience, 20],
    ['Projects', breakdown.projects, 15],
    ['Role alignment', breakdown.role_alignment, 10],
    ['Profile strength', breakdown.profile_strength, 5]
  ];

  return (
    <section className="listBlock">
      <h3>ATS breakdown</h3>
      <div className="breakdownList">
        {rows.map(([label, value = 0, max]) => (
          <div className="breakdownRow" key={label}>
            <span>{label}</span>
            <strong>{value}/{max}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function ListBlock({ title, items = [], emptyText = 'No items returned' }) {
  return (
    <section className="listBlock">
      <h3>{title}</h3>
      {items.length ? (
        <ul>
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>{emptyText}</p>
      )}
    </section>
  );
}

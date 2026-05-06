export default function RankingList({ ranking }) {
  if (!ranking?.ranking?.length) return null;
  const maxScore = Math.max(...ranking.ranking.map((item) => item.score || 0), 1);

  return (
    <div className="rankingList">
      {ranking.ranking.map((item) => (
        <article className="rankingItem" key={`${item.rank}-${item.name}`}>
          <div className="rankBadge">{item.rank}</div>
          <div className="rankingBody">
            <div className="rankingHeader">
              <strong>{item.name}</strong>
              <span>{item.score}/100</span>
            </div>
            <div className="scoreTrack">
              <div style={{ width: `${((item.score || 0) / maxScore) * 100}%` }} />
            </div>
            <p>{item.reason}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

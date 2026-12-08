import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

type LeaderboardResponse = { leaderboard: LeaderboardEntry[] };

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getJson<LeaderboardResponse>('/api/leaderboard')
      .then(({ leaderboard: result }) => {
        if (active) setLeaderboard(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        <p>Compare team point totals.</p>
        {leaderboard === null && error === null && <p role="status">Loading leaderboard...</p>}
        {error !== null && <p role="alert">Unable to load leaderboard: {error}</p>}
        {leaderboard?.length === 0 && <p>No leaderboard rankings yet.</p>}
        {leaderboard && leaderboard.length > 0 && (
          <table className="table">
            <caption className="visually-hidden">Team leaderboard</caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Team</th>
                <th scope="col">Total points</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map(({ teamName, totalPoints, rank }) => (
                <tr key={`${rank}-${teamName}`}>
                  <td>{rank}</td>
                  <td>{teamName}</td>
                  <td>{totalPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = {
  title: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason: string;
};

type WorkoutSuggestionsResponse = { suggestions: WorkoutSuggestion[] };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const userEmail = encodeURIComponent('mona@example.com');

    getJson<WorkoutSuggestionsResponse>(`/api/workouts/suggestions/${userEmail}`)
      .then(({ suggestions: result }) => {
        if (active) setSuggestions(result);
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
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {suggestions === null && error === null && <p role="status">Loading workout suggestions...</p>}
        {error !== null && <p role="alert">Unable to load workout suggestions: {error}</p>}
        {suggestions?.length === 0 && <p>No workout suggestions yet.</p>}
        {suggestions && suggestions.length > 0 && (
          <ul aria-label="Workout suggestions" className="list-group">
            {suggestions.map((suggestion, index) => (
              <li
                className="list-group-item"
                key={`${suggestion.title}-${index}`}
              >
                <h3 className="h5">{suggestion.title}</h3>
                {suggestion.focus && <p>Focus: {suggestion.focus}</p>}
                {suggestion.minutes !== undefined && <p>Duration: {suggestion.minutes} minutes</p>}
                {suggestion.difficulty && <p>Difficulty: {suggestion.difficulty}</p>}
                <p>{suggestion.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: React owns rendering and navigation, and calls the shared API client using relative `/api` paths. Each page presents accessible loading, error, empty, and data states; it does not contain business rules or access MongoDB directly.
- Logic tier decision: Express routes expose the API on port `8000`; TypeScript services own input validation, status-appropriate errors, and application rules. Keep request/response handling in the routes and persistence in the data tier.
- Data tier decision: MongoDB on port `27017`, accessed through Mongoose models, is the source of persisted users, teams, activities, and workouts. Require the contract's essential fields, preserve reference types and defaults such as an empty team-members array, and keep demo seeding additive and idempotent.
- Activity tracking approach: Validate the request shape, ObjectId format, and existence of both referenced user and team before writing; return a deliberate 4xx for invalid input or references. Persist the submitted user, team, type, and minutes with a computed positive points value and occurrence timestamp. **Scoring assumption:** no points formula is defined by the API requirements or tests. Propose `points = minutes` initially: it is deterministic, satisfies the positive-points contract, and matches the activity fixtures, which use equal minutes and points. Revisit if product requirements define activity-specific weights.
- Team management approach: Reject a missing name with `400`, retain the submitted name and mascot, and create/list teams with member IDs. Validate member references before persistence; default omitted members to an empty array.
- Leaderboard approach: Sum persisted activity points per team, sort totals descending, and return `teamName`, `totalPoints`, and sequential 1-based ranks. The leaderboard aggregates recorded points; it does not recalculate the scoring formula.
- Workout suggestions approach: Find the user by email and return `404` when there is no match. Use the user's fitness goal and recent activity patterns to rank workouts so the first suggestion matches at least one, and include a concise reason for the match.
- Implementation sequence: (1) add Mongoose model constraints/defaults and validate the data tier; (2) implement and validate activity/team services; (3) implement leaderboard and personalized suggestions; (4) connect React pages to the shared client and implement accessible request states; (5) run both builds and rerun all contract suites.

## Test plan

Record the commands you run and what each failure means.

- Baseline: backend contracts have 8 failures and 1 success (four model validation failures and four API failures); frontend contracts have 15 failures. These are the observed starting results, not results from the implementation steps below.
- Data-tier command, step 1: `npm run test:data --prefix octofit-tracker/backend` — verifies required model fields/defaults and additive, idempotent seeding. Failures point to schema constraints, defaults, or seed behavior.
- API command, steps 2–3: `npm run test:api --prefix octofit-tracker/backend` — verifies activity validation/creation/listing, team creation/listing, point aggregation/ranking, and user-specific workout suggestions. Failures point to service behavior, response shape, or status codes.
- Frontend command, step 4: `npm test --prefix octofit-tracker/frontend` — verifies API-backed rendering, the user-specific suggestions request, and accessible loading, empty, and error states on each route. Failures point to page data flow or presentation states.
- Backend build command, step 5: `npm run build --prefix octofit-tracker/backend` — type-checks the backend; failures indicate TypeScript or backend integration errors.
- Frontend build command, step 5: `npm run build --prefix octofit-tracker/frontend` — type-checks and builds the frontend; failures indicate TypeScript, Vite, or frontend integration errors.
- Final regression sequence: run the data-tier, API, and frontend commands above, then both build commands. Each contract suite should pass before moving on; builds confirm the combined changes still type-check and bundle.

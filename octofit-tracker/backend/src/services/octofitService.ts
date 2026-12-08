import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

const objectIdPattern = /^[\da-f]{24}$/i;

function requestError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function focusForActivity(type: string) {
  const normalizedType = type.trim().toLowerCase();
  if (normalizedType === 'run' || normalizedType === 'cycle' || normalizedType === 'walk') {
    return 'endurance';
  }
  return normalizedType;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Activity input must be an object', 400);
  }

  const { userId, teamId, type, minutes } = input;
  if (typeof userId !== 'string' || !objectIdPattern.test(userId)) {
    throw requestError('A valid userId is required', 400);
  }
  if (typeof teamId !== 'string' || !objectIdPattern.test(teamId)) {
    throw requestError('A valid teamId is required', 400);
  }
  if (typeof type !== 'string' || type.trim().length === 0) {
    throw requestError('A non-empty activity type is required', 400);
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw requestError('Minutes must be a positive number', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);
  if (!user || !team) {
    throw requestError('The referenced user or team does not exist', 404);
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Team input must be an object', 400);
  }

  const { name, mascot, members } = input;
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw requestError('A team name is required', 400);
  }
  if (typeof mascot !== 'string' || mascot.trim().length === 0) {
    throw requestError('A team mascot is required', 400);
  }
  if (members !== undefined && !Array.isArray(members)) {
    throw requestError('Team members must be an array of user IDs', 400);
  }

  const memberIds = members ?? [];
  if (!memberIds.every((memberId) => typeof memberId === 'string' && objectIdPattern.test(memberId))) {
    throw requestError('Team members must be valid user IDs', 400);
  }

  const uniqueMemberIds = [...new Set(memberIds.map((memberId) => memberId.toLowerCase()))];
  if (uniqueMemberIds.length > 0) {
    const existingMembers = await User.find({ _id: { $in: uniqueMemberIds } }).select('_id').lean();
    if (existingMembers.length !== uniqueMemberIds.length) {
      throw requestError('One or more team members do not exist', 404);
    }
  }

  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const totalsByTeam = new Map(pointTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));

  return teams
    .map(({ _id, name }) => ({
      teamName: name,
      totalPoints: totalsByTeam.get(_id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw requestError('User not found', 404);
  }

  const [recentActivities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).select('type').lean(),
    Workout.find().lean(),
  ]);
  const goalFocus = user.fitnessGoal.trim().toLowerCase();

  const suggestions = workouts.flatMap((workout) => {
    const matchesGoal = workout.focus.trim().toLowerCase() === goalFocus;
    const matchedActivity = recentActivities.find(
      (activity) => focusForActivity(activity.type) === workout.focus.trim().toLowerCase(),
    );
    if (!matchesGoal && !matchedActivity) {
      return [];
    }

    const reason = matchesGoal && matchedActivity
      ? `Matches your ${user.fitnessGoal} goal and recent ${matchedActivity.type} activity.`
      : matchesGoal
        ? `Matches your ${user.fitnessGoal} fitness goal.`
        : `Matches your recent ${matchedActivity?.type} activity.`;

    return [{ ...workout, reason, priority: (matchesGoal ? 2 : 0) + (matchedActivity ? 1 : 0) }];
  });

  return suggestions
    .sort((left, right) => right.priority - left.priority)
    .map(({ priority: _priority, ...suggestion }) => suggestion);
}

export { User };

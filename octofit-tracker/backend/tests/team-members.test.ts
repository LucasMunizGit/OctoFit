import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Team, User } from '../src/models/index.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
beforeEach(async () => {
  await Promise.all([Team.deleteMany({}), User.deleteMany({})]);
});

describe('team member reference validation', () => {
  it('rejects a valid ObjectId with no user and does not create a team', async () => {
    const missingUserId = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .post('/api/teams')
      .send({ name: 'Octocats', mascot: 'Mona', members: [missingUserId] });

    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/team members do not exist/i);
    expect(await Team.countDocuments()).toBe(0);
  });

  it('checks duplicate member IDs only once', async () => {
    const user = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      fitnessGoal: 'endurance',
    });
    const userId = user._id.toString();
    const response = await request(app)
      .post('/api/teams')
      .send({ name: 'Octocats', mascot: 'Mona', members: [userId, userId] });

    expect(response.status).toBe(201);
    expect(response.body.team.members).toHaveLength(2);
    expect(await Team.countDocuments()).toBe(1);
  });
});

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/skillswap_test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-that-is-at-least-32-characters';
process.env.CLIENT_URLS = 'http://localhost:5173';
process.env.API_RATE_LIMIT_MAX = '10000';
process.env.AUTH_RATE_LIMIT_MAX = '10000';
process.env.LOGIN_RATE_LIMIT_MAX = '10000';
process.env.OTP_RATE_LIMIT_MAX = '10000';

const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Skill = require('../src/models/Skill');
const RefreshToken = require('../src/models/RefreshToken');
const Swap = require('../src/models/Swap');
const Message = require('../src/models/Message');
const Block = require('../src/models/Block');
const Report = require('../src/models/Report');
const Review = require('../src/models/Review');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await Promise.all([
    User.syncIndexes(),
    Skill.syncIndexes(),
    RefreshToken.syncIndexes(),
    Swap.syncIndexes(),
    Message.syncIndexes(),
    Block.syncIndexes(),
    Report.syncIndexes(),
    Review.syncIndexes(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Skill.deleteMany({}),
    RefreshToken.deleteMany({}),
    Swap.deleteMany({}),
    Message.deleteMany({}),
    Block.deleteMany({}),
    Report.deleteMany({}),
    Review.deleteMany({}),
  ]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

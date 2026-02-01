import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

beforeAll(async () => {
  // Setup test database
  // In production, use a separate test database
});

afterAll(async () => {
  // Cleanup
  await prisma.$disconnect();
});

beforeEach(async () => {
  // Clean database before each test
  const modelNames = Object.keys(prisma).filter(
    (key) => key[0] !== '_' && typeof prisma[key as any] === 'object'
  );

  for (const modelName of modelNames) {
    const model: any = prisma[modelName as string];
    if (model && typeof model.deleteMany === 'function') {
      await model.deleteMany({});
    }
  }
});

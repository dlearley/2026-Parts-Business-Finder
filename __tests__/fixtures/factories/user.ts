import { v4 as uuid } from 'uuid';
import { faker } from '@faker-js/faker';

export const userFactory = {
  create: (overrides = {}) => ({
    id: uuid(),
    email: faker.internet.email(),
    name: faker.person.fullName(),
    role: 'customer',
    createdAt: new Date().toISOString(),
    ...overrides
  })
};

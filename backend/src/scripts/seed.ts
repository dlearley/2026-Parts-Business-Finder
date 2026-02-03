import sequelize from '../config/database';
import UserProfile from '../models/UserProfile';
import UserAddress from '../models/UserAddress';
import UserVehicle from '../models/UserVehicle';
import UserPreference from '../models/UserPreference';
import { faker } from '@faker-js/faker';

async function seedDatabase() {
  try {
    console.log('Seeding database...');

    // Clear existing data
    await UserPreference.destroy({ where: {} });
    await UserVehicle.destroy({ where: {} });
    await UserAddress.destroy({ where: {} });
    await UserProfile.destroy({ where: {} });

    // Create mock users
    const users = [];
    for (let i = 0; i < 10; i++) {
      const user = await UserProfile.create({
        email: faker.internet.email(),
        username: faker.internet.userName(),
        first_name: faker.person.firstName(),
        last_name: faker.person.lastName(),
        phone: faker.phone.number(),
        account_type: faker.helpers.arrayElement(['individual', 'business', 'mechanic', 'fleet']),
        business_name: faker.company.name(),
        business_category: faker.commerce.department(),
        language: 'en',
        timezone: 'America/New_York',
        currency: 'USD',
        verified: faker.datatype.boolean()
      });
      users.push(user);
    }

    // Create addresses for users
    for (const user of users) {
      await UserAddress.create({
        user_id: user.id,
        address_type: 'primary',
        street: faker.location.streetAddress(),
        city: faker.location.city(),
        state: faker.location.state(),
        zipcode: faker.location.zipCode(),
        country: 'US',
        is_primary: true
      });

      // Create vehicles for users
      const vehicleCount = faker.helpers.arrayElement([1, 2, 3]);
      for (let i = 0; i < vehicleCount; i++) {
        await UserVehicle.create({
          user_id: user.id,
          name: faker.vehicle.model(),
          year: faker.date.past({ years: 10 }).getFullYear(),
          make: faker.vehicle.manufacturer(),
          model: faker.vehicle.model(),
          mileage: faker.number.int({ min: 1000, max: 200000 }),
          is_primary: i === 0
        });
      }

      // Create preferences for users
      await UserPreference.create({
        user_id: user.id,
        personalization_enabled: true,
        personalization_level: 'medium',
        data_sharing_consent: true,
        analytics_tracking: true,
        marketing_emails: true,
        sort_by_default: 'relevance',
        search_refinement_style: 'simple',
        communication_frequency: 'weekly'
      });
    }

    console.log('Database seeded successfully');
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

seedDatabase();
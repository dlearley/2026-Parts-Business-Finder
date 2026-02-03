import UserProfile from '../models/UserProfile';
import UserAddress from '../models/UserAddress';
import UserVehicle from '../models/UserVehicle';
import redis from '../config/redis';
import appConfig from '../config/app';
import { Op } from 'sequelize';

class UserService {
  async getUserProfile(userId: string) {
    const cacheKey = `user:profile:${userId}`;
    const cachedProfile = await redis.get(cacheKey);
    
    if (cachedProfile) {
      return JSON.parse(cachedProfile);
    }

    const profile = await UserProfile.findByPk(userId, {
      include: [
        { model: UserAddress, where: { is_primary: true }, required: false },
        { model: UserVehicle, where: { is_primary: true }, required: false }
      ]
    });

    if (profile) {
      await redis.setex(cacheKey, appConfig.caching.userProfileTTL, JSON.stringify(profile));
    }

    return profile;
  }

  async updateUserProfile(userId: string, updateData: Partial<UserProfile>) {
    const profile = await UserProfile.findByPk(userId);
    
    if (!profile) {
      throw new Error('User not found');
    }

    await profile.update(updateData);
    
    // Invalidate cache
    const cacheKey = `user:profile:${userId}`;
    await redis.del(cacheKey);

    return profile;
  }

  async getUserAddresses(userId: string) {
    return UserAddress.findAll({ where: { user_id: userId } });
  }

  async addUserAddress(userId: string, addressData: Omit<UserAddress, 'id' | 'user_id'>) {
    // Check if this is the first address
    const addressCount = await UserAddress.count({ where: { user_id: userId } });
    
    return UserAddress.create({
      ...addressData,
      user_id: userId,
      is_primary: addressCount === 0 // Set as primary if first address
    });
  }

  async updateUserAddress(addressId: string, userId: string, updateData: Partial<UserAddress>) {
    const address = await UserAddress.findOne({ where: { id: addressId, user_id: userId } });
    
    if (!address) {
      throw new Error('Address not found');
    }

    await address.update(updateData);
    return address;
  }

  async deleteUserAddress(addressId: string, userId: string) {
    const address = await UserAddress.findOne({ where: { id: addressId, user_id: userId } });
    
    if (!address) {
      throw new Error('Address not found');
    }

    await address.destroy();
    return { success: true };
  }

  async setPrimaryAddress(addressId: string, userId: string) {
    // First, unset all other primary addresses
    await UserAddress.update(
      { is_primary: false },
      { where: { user_id: userId } }
    );

    // Then set the selected address as primary
    const address = await UserAddress.findOne({ where: { id: addressId, user_id: userId } });
    
    if (!address) {
      throw new Error('Address not found');
    }

    await address.update({ is_primary: true });
    return address;
  }
}

export default new UserService();
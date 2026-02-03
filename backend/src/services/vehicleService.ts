import UserVehicle from '../models/UserVehicle';
import UserProfile from '../models/UserProfile';
import redis from '../config/redis';
import appConfig from '../config/app';
import { Op } from 'sequelize';

class VehicleService {
  async getUserVehicles(userId: string) {
    const cacheKey = `user:vehicles:${userId}`;
    const cachedVehicles = await redis.get(cacheKey);
    
    if (cachedVehicles) {
      return JSON.parse(cachedVehicles);
    }

    const vehicles = await UserVehicle.findAll({ 
      where: { user_id: userId },
      order: [['is_primary', 'DESC'], ['name', 'ASC']]
    });

    if (vehicles) {
      await redis.setex(cacheKey, appConfig.caching.vehicleListTTL, JSON.stringify(vehicles));
    }

    return vehicles;
  }

  async getVehicleById(vehicleId: string, userId: string) {
    return UserVehicle.findOne({ 
      where: { id: vehicleId, user_id: userId }
    });
  }

  async addVehicle(userId: string, vehicleData: Omit<UserVehicle, 'id' | 'user_id' | 'added_at' | 'updated_at'>) {
    // Check if this is the first vehicle
    const vehicleCount = await UserVehicle.count({ where: { user_id: userId } });
    
    const vehicle = await UserVehicle.create({
      ...vehicleData,
      user_id: userId,
      is_primary: vehicleCount === 0 // Set as primary if first vehicle
    });

    // Invalidate cache
    const cacheKey = `user:vehicles:${userId}`;
    await redis.del(cacheKey);

    return vehicle;
  }

  async updateVehicle(vehicleId: string, userId: string, updateData: Partial<UserVehicle>) {
    const vehicle = await UserVehicle.findOne({ where: { id: vehicleId, user_id: userId } });
    
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }

    await vehicle.update(updateData);
    
    // Invalidate cache
    const cacheKey = `user:vehicles:${userId}`;
    await redis.del(cacheKey);

    return vehicle;
  }

  async deleteVehicle(vehicleId: string, userId: string) {
    const vehicle = await UserVehicle.findOne({ where: { id: vehicleId, user_id: userId } });
    
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }

    await vehicle.destroy();
    
    // Invalidate cache
    const cacheKey = `user:vehicles:${userId}`;
    await redis.del(cacheKey);

    return { success: true };
  }

  async setPrimaryVehicle(vehicleId: string, userId: string) {
    // First, unset all other primary vehicles
    await UserVehicle.update(
      { is_primary: false },
      { where: { user_id: userId } }
    );

    // Then set the selected vehicle as primary
    const vehicle = await UserVehicle.findOne({ where: { id: vehicleId, user_id: userId } });
    
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }

    await vehicle.update({ is_primary: true });
    
    // Invalidate cache
    const cacheKey = `user:vehicles:${userId}`;
    await redis.del(cacheKey);

    return vehicle;
  }

  async getCompatiblePartsForVehicle(vehicleId: string, userId: string, filters: any = {}) {
    // This would integrate with the parts compatibility service
    // For now, return a mock response
    const vehicle = await this.getVehicleById(vehicleId, userId);
    
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }

    // Mock response - in a real implementation, this would query the parts database
    return {
      vehicle,
      parts: [],
      total: 0,
      filtersApplied: filters
    };
  }

  async syncCompatiblePartsCount(vehicleId: string, userId: string) {
    const vehicle = await UserVehicle.findOne({ where: { id: vehicleId, user_id: userId } });
    
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }

    // Mock sync - in a real implementation, this would query the parts database
    const compatiblePartsCount = Math.floor(Math.random() * 1000); // Mock count
    
    await vehicle.update({
      compatible_parts_count: compatiblePartsCount,
      last_compatible_parts_sync: new Date()
    });

    return { success: true, compatiblePartsCount };
  }
}

export default new VehicleService();
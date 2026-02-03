import { Request, Response } from 'express';
import vehicleService from '../services/vehicleService';
import { validationResult } from 'express-validator';

class VehicleController {
  async getVehicles(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const vehicles = await vehicleService.getUserVehicles(userId);
      res.json(vehicles);
    } catch (error) {
      console.error('Error getting user vehicles:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getVehicle(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const vehicle = await vehicleService.getVehicleById(vehicleId, userId);
      
      if (!vehicle) {
        return res.status(404).json({ error: 'Vehicle not found' });
      }

      res.json(vehicle);
    } catch (error) {
      console.error('Error getting vehicle:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async addVehicle(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const vehicleData = req.body;
      const vehicle = await vehicleService.addVehicle(userId, vehicleData);

      res.status(201).json(vehicle);
    } catch (error) {
      console.error('Error adding vehicle:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateVehicle(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const updateData = req.body;
      const vehicle = await vehicleService.updateVehicle(vehicleId, userId, updateData);

      res.json(vehicle);
    } catch (error) {
      console.error('Error updating vehicle:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deleteVehicle(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await vehicleService.deleteVehicle(vehicleId, userId);
      res.json(result);
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async setPrimaryVehicle(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const vehicle = await vehicleService.setPrimaryVehicle(vehicleId, userId);
      res.json(vehicle);
    } catch (error) {
      console.error('Error setting primary vehicle:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getCompatibleParts(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      const filters = req.query;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await vehicleService.getCompatiblePartsForVehicle(vehicleId, userId, filters);
      res.json(result);
    } catch (error) {
      console.error('Error getting compatible parts:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async syncCompatibleParts(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const vehicleId = req.params.vehicleId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await vehicleService.syncCompatiblePartsCount(vehicleId, userId);
      res.json(result);
    } catch (error) {
      console.error('Error syncing compatible parts:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default new VehicleController();
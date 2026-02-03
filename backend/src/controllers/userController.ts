import { Request, Response } from 'express';
import userService from '../services/userService';
import { validationResult } from 'express-validator';

class UserController {
  async getProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const profile = await userService.getUserProfile(userId);
      
      if (!profile) {
        return res.status(404).json({ error: 'Profile not found' });
      }

      res.json(profile);
    } catch (error) {
      console.error('Error getting user profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateProfile(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const updateData = req.body;
      const profile = await userService.updateUserProfile(userId, updateData);

      res.json(profile);
    } catch (error) {
      console.error('Error updating user profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getAddresses(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const addresses = await userService.getUserAddresses(userId);
      res.json(addresses);
    } catch (error) {
      console.error('Error getting user addresses:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async addAddress(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const addressData = req.body;
      const address = await userService.addUserAddress(userId, addressData);

      res.status(201).json(address);
    } catch (error) {
      console.error('Error adding user address:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateAddress(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      const addressId = req.params.addressId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const updateData = req.body;
      const address = await userService.updateUserAddress(addressId, userId, updateData);

      res.json(address);
    } catch (error) {
      console.error('Error updating user address:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deleteAddress(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const addressId = req.params.addressId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await userService.deleteUserAddress(addressId, userId);
      res.json(result);
    } catch (error) {
      console.error('Error deleting user address:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async setPrimaryAddress(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const addressId = req.params.addressId;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const address = await userService.setPrimaryAddress(addressId, userId);
      res.json(address);
    } catch (error) {
      console.error('Error setting primary address:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default new UserController();
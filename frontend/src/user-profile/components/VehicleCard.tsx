import { Button } from './ui/button';
import { Car, Star, Edit, Trash2, CheckCircle } from 'lucide-react';

interface VehicleCardProps {
  vehicle: {
    id: string;
    name: string;
    year: number;
    make: string;
    model: string;
    trim?: string;
    mileage: number;
    is_primary: boolean;
    color?: string;
    license_plate?: string;
  };
  showActions?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onSetPrimary?: () => void;
}

export default function VehicleCard({ vehicle, showActions = false, onEdit, onDelete, onSetPrimary }: VehicleCardProps) {
  return (
    <div className="border rounded-lg p-4 bg-white hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <Car className="h-5 w-5 text-gray-500" />
            <h3 className="text-lg font-semibold">{vehicle.name}</h3>
            {vehicle.is_primary && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                <Star className="h-3 w-3 mr-1" />
                Primary
              </span>
            )}
          </div>
          <p className="text-gray-600">
            {vehicle.year} {vehicle.make} {vehicle.model} {vehicle.trim && `(${vehicle.trim})`}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Mileage: {vehicle.mileage.toLocaleString()} miles
          </p>
          {vehicle.color && (
            <p className="text-sm text-gray-500">Color: {vehicle.color}</p>
          )}
          {vehicle.license_plate && (
            <p className="text-sm text-gray-500">License: {vehicle.license_plate}</p>
          )}
        </div>
        {showActions && (
          <div className="flex space-x-2 ml-4">
            {!vehicle.is_primary && (
              <Button variant="outline" size="sm" onClick={onSetPrimary}>
                <CheckCircle className="h-4 w-4 mr-1" /> Set Primary
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onEdit}>
              <Edit className="h-4 w-4 mr-1" /> Edit
            </Button>
            <Button variant="outline" size="destructive" size="sm" onClick={onDelete}>
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
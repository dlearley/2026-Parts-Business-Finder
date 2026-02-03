import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useUserProfile } from '../user-profile/hooks/useUserProfile';
import ProfileHeader from '../user-profile/components/ProfileHeader';
import AddressManager from '../user-profile/components/AddressManager';
import VehicleCard from '../user-profile/components/VehicleCard';
import { Button } from '../user-profile/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../user-profile/components/ui/tabs';

const ProfilePage = () => {
  const navigate = useNavigate();
  const { profile, isLoading, error, updateProfile } = useUserProfile();
  const [activeTab, setActiveTab] = useState('profile');

  const handleUpdateProfile = async (data: Partial<{ first_name: string; last_name: string; phone: string; language: string; timezone: string; currency: string }>) => {
    try {
      await updateProfile(data);
      // Profile will be automatically updated through the query cache
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Error!</strong>
          <span className="block sm:inline"> Failed to load profile.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <ProfileHeader 
          profile={profile} 
          onUpdate={handleUpdateProfile}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
            <TabsTrigger value="addresses">Addresses</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <div className="mt-6">
              <h3 className="text-xl font-semibold mb-4">Profile Information</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Name</label>
                  <p className="text-lg">{profile.first_name} {profile.last_name}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <p className="text-lg">{profile.email}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Phone</label>
                  <p className="text-lg">{profile.phone || 'Not provided'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Account Type</label>
                  <p className="text-lg capitalize">{profile.account_type}</p>
                </div>
                {profile.business_name && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Business Name</label>
                    <p className="text-lg">{profile.business_name}</p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="vehicles">
            <div className="mt-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold">Your Vehicles</h3>
                <Button onClick={() => navigate('/vehicles')}>Manage Vehicles</Button>
              </div>
              {profile.vehicles && profile.vehicles.length > 0 ? (
                <div className="space-y-4">
                  {profile.vehicles.map((vehicle) => (
                    <VehicleCard key={vehicle.id} vehicle={vehicle} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500 mb-4">No vehicles added yet</p>
                  <Button onClick={() => navigate('/vehicles')}>Add Your First Vehicle</Button>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="addresses">
            <div className="mt-6">
              <AddressManager userId={profile.id} />
            </div>
          </TabsContent>

          <TabsContent value="settings">
            <div className="mt-6">
              <h3 className="text-xl font-semibold mb-4">Account Settings</h3>
              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-medium mb-2">Language & Region</h4>
                  <p>Language: {profile.language}</p>
                  <p>Currency: {profile.currency}</p>
                  <p>Timezone: {profile.timezone || 'Not set'}</p>
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-2">Account Status</h4>
                  <p>Verified: {profile.verified ? 'Yes' : 'No'}</p>
                  <p>Member since: {new Date(profile.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default ProfilePage;
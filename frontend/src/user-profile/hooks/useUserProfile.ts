import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getUserProfile, updateUserProfile } from '../services/profileService';

export function useUserProfile() {
  const queryClient = useQueryClient();
  
  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['userProfile'],
    queryFn: getUserProfile,
    retry: 1
  });

  const { mutate: updateProfile } = useMutation({
    mutationFn: updateUserProfile,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(['userProfile'], updatedProfile);
    },
    onError: (error) => {
      console.error('Error updating profile:', error);
    }
  });

  return {
    profile,
    isLoading,
    error,
    updateProfile
  };
}
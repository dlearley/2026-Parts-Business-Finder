export const mockDataAsset = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'test-asset',
  description: 'Test data asset',
  category: 'operational' as const,
  owner_id: 'test-user',
  classification_level: 'public' as const,
  sensitivity_score: 50,
  retention_days: 365,
  encryption_required: false,
  created_at: new Date('2024-01-01'),
  updated_at: new Date('2024-01-01')
};

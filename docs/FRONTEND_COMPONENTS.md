# Frontend Components Documentation

## Overview

The frontend is built with React 18 and TypeScript, using a component-based architecture with the following key technologies:

- **State Management**: Zustand + React Query
- **UI Components**: Custom components with Radix UI primitives
- **Forms**: React Hook Form + Zod validation
- **Styling**: Tailwind CSS
- **Routing**: React Router v6

## Component Structure

```
/src
├── pages/                  # Page-level components
├── user-profile/           # User profile feature
│   ├── components/         # Reusable UI components
│   ├── hooks/              # Custom React hooks
│   ├── services/           # API service functions
│   └── stores/             # Zustand state stores
└── lib/                    # Utility functions
```

## Main Pages

### ProfilePage

**Location**: `/src/pages/ProfilePage.tsx`

**Description**: Main user profile dashboard with tabs for profile information, vehicles, addresses, and settings.

**Features**:
- Profile information display and editing
- Vehicle management overview
- Address management
- Account settings

**Usage**:
```tsx
import ProfilePage from './pages/ProfilePage';

// In your router
<Route path="/profile" element={<ProfilePage />} />
```

### VehiclesPage

**Location**: `/src/pages/VehiclesPage.tsx`

**Description**: Vehicle management page for adding, editing, and managing user vehicles.

**Features**:
- Vehicle list with cards
- Add/Edit vehicle form
- Set primary vehicle
- Delete vehicles
- Compatible parts viewing

**Usage**:
```tsx
import VehiclesPage from './pages/VehiclesPage';

// In your router
<Route path="/vehicles" element={<VehiclesPage />} />
```

### PreferencesPage

**Location**: `/src/pages/PreferencesPage.tsx`

**Description**: User preferences and settings management.

**Features**:
- Shopping preferences
- Personalization settings
- Privacy and consent management
- Communication preferences

**Usage**:
```tsx
import PreferencesPage from './pages/PreferencesPage';

// In your router
<Route path="/preferences" element={<PreferencesPage />} />
```

### SavedSearchesPage

**Location**: `/src/pages/SavedSearchesPage.tsx`

**Description**: Management interface for saved searches.

**Features**:
- List of saved searches
- Create new saved searches
- Edit existing searches
- Execute searches
- Notification settings

**Usage**:
```tsx
import SavedSearchesPage from './pages/SavedSearchesPage';

// In your router
<Route path="/saved-searches" element={<SavedSearchesPage />} />
```

### WishlistsPage

**Location**: `/src/pages/WishlistsPage.tsx`

**Description**: Wishlist management interface.

**Features**:
- List of wishlists
- Create new wishlists
- Add/Remove items
- Share wishlists
- Set item priorities

**Usage**:
```tsx
import WishlistsPage from './pages/WishlistsPage';

// In your router
<Route path="/wishlists" element={<WishlistsPage />} />
```

## UI Components

### ProfileHeader

**Location**: `/src/user-profile/components/ProfileHeader.tsx`

**Description**: Header component for profile pages with user information and edit functionality.

**Props**:
```tsx
interface ProfileHeaderProps {
  profile: {
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    language: string;
    timezone?: string;
    currency: string;
  };
  onUpdate: (data: Partial<ProfileHeaderProps['profile']>) => Promise<void>;
}
```

**Usage**:
```tsx
<ProfileHeader 
  profile={userProfile} 
  onUpdate={handleProfileUpdate}
/>
```

### VehicleCard

**Location**: `/src/user-profile/components/VehicleCard.tsx`

**Description**: Card component for displaying vehicle information.

**Props**:
```tsx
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
```

**Usage**:
```tsx
<VehicleCard 
  vehicle={vehicle} 
  showActions 
  onEdit={() => setEditingVehicle(vehicle)}
  onDelete={() => handleDelete(vehicle.id)}
  onSetPrimary={() => handleSetPrimary(vehicle.id)}
/>
```

### AddressManager

**Location**: `/src/user-profile/components/AddressManager.tsx`

**Description**: Component for managing user addresses with CRUD operations.

**Props**:
```tsx
interface AddressManagerProps {
  userId: string;
}
```

**Usage**:
```tsx
<AddressManager userId={user.id} />
```

### AddVehicleForm

**Location**: `/src/user-profile/components/AddVehicleForm.tsx`

**Description**: Form for adding or editing vehicle information.

**Props**:
```tsx
interface AddVehicleFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (vehicleData: VehicleFormData) => Promise<void>;
  vehicle?: Vehicle | null;
}
```

**Usage**:
```tsx
<AddVehicleForm
  isOpen={isFormOpen}
  onClose={() => setIsFormOpen(false)}
  onSubmit={handleAddVehicle}
  vehicle={editingVehicle}
/>
```

### PreferenceSettings

**Location**: `/src/user-profile/components/PreferenceSettings.tsx`

**Description**: Component for managing user preferences.

**Props**:
```tsx
interface PreferenceSettingsProps {
  preferences: UserPreferences;
  onUpdate: (preferences: Partial<UserPreferences>) => Promise<void>;
}
```

**Usage**:
```tsx
<PreferenceSettings 
  preferences={userPreferences} 
  onUpdate={handleUpdatePreferences}
/>
```

### ConsentManager

**Location**: `/src/user-profile/components/ConsentManager.tsx`

**Description**: Component for managing privacy and consent settings.

**Props**:
```tsx
interface ConsentManagerProps {
  consents: {
    data_sharing_consent: boolean;
    analytics_tracking: boolean;
    marketing_emails: boolean;
  };
  onUpdate: (consents: Partial<ConsentManagerProps['consents']>) => Promise<void>;
}
```

**Usage**:
```tsx
<ConsentManager 
  consents={userConsents} 
  onUpdate={handleUpdateConsents}
/>
```

## Hooks

### useUserProfile

**Location**: `/src/user-profile/hooks/useUserProfile.ts`

**Description**: Custom hook for fetching and managing user profile data.

**Returns**:
```tsx
{
  profile: UserProfile | null;
  isLoading: boolean;
  error: Error | null;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
}
```

**Usage**:
```tsx
const { profile, isLoading, error, updateProfile } = useUserProfile();
```

### useUserVehicles

**Location**: `/src/user-profile/hooks/useUserVehicles.ts`

**Description**: Custom hook for managing user vehicles.

**Returns**:
```tsx
{
  vehicles: UserVehicle[] | null;
  isLoading: boolean;
  error: Error | null;
  addVehicle: (vehicleData: VehicleFormData) => Promise<void>;
  updateVehicle: (vehicleId: string, vehicleData: VehicleFormData) => Promise<void>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
  setPrimaryVehicle: (vehicleId: string) => Promise<void>;
}
```

**Usage**:
```tsx
const { vehicles, isLoading, error, addVehicle, updateVehicle, deleteVehicle, setPrimaryVehicle } = useUserVehicles();
```

### useUserPreferences

**Location**: `/src/user-profile/hooks/useUserPreferences.ts`

**Description**: Custom hook for managing user preferences.

**Returns**:
```tsx
{
  preferences: UserPreferences | null;
  isLoading: boolean;
  error: Error | null;
  updatePreferences: (preferences: Partial<UserPreferences>) => Promise<void>;
  updateConsents: (consents: Partial<ConsentSettings>) => Promise<void>;
  resetPreferences: () => Promise<void>;
}
```

**Usage**:
```tsx
const { preferences, isLoading, error, updatePreferences, updateConsents, resetPreferences } = useUserPreferences();
```

## Services

### profileService

**Location**: `/src/user-profile/services/profileService.ts`

**Description**: API service for user profile operations.

**Functions**:
- `getUserProfile()`: Fetch user profile
- `updateUserProfile(data)`: Update user profile

### vehicleService

**Location**: `/src/user-profile/services/vehicleService.ts`

**Description**: API service for vehicle operations.

**Functions**:
- `getUserVehicles()`: Fetch user vehicles
- `addVehicle(data)`: Add new vehicle
- `updateVehicle(vehicleId, data)`: Update vehicle
- `deleteVehicle(vehicleId)`: Delete vehicle
- `setPrimaryVehicle(vehicleId)`: Set primary vehicle

### preferenceService

**Location**: `/src/user-profile/services/preferenceService.ts`

**Description**: API service for preference operations.

**Functions**:
- `getUserPreferences()`: Fetch user preferences
- `updateUserPreferences(data)`: Update preferences
- `getConsentSettings()`: Get consent settings
- `updateConsentSettings(data)`: Update consent settings
- `resetPreferences()`: Reset to default preferences

## State Management

### profileStore

**Location**: `/src/user-profile/stores/profileStore.ts`

**Description**: Zustand store for user profile state.

**State**:
```tsx
{
  profile: UserProfile | null;
  isLoading: boolean;
  error: Error | null;
}
```

**Actions**:
- `fetchProfile()`: Fetch profile data
- `updateProfile(data)`: Update profile
- `clearProfile()`: Clear profile data

**Usage**:
```tsx
import { useProfileStore } from './stores/profileStore';

const profile = useProfileStore(state => state.profile);
const fetchProfile = useProfileStore(state => state.fetchProfile);
```

### vehicleStore

**Location**: `/src/user-profile/stores/vehicleStore.ts`

**Description**: Zustand store for vehicle state.

**State**:
```tsx
{
  vehicles: UserVehicle[];
  isLoading: boolean;
  error: Error | null;
}
```

**Actions**:
- `fetchVehicles()`: Fetch vehicles
- `addVehicle(data)`: Add vehicle
- `updateVehicle(vehicleId, data)`: Update vehicle
- `deleteVehicle(vehicleId)`: Delete vehicle
- `setPrimaryVehicle(vehicleId)`: Set primary vehicle

**Usage**:
```tsx
import { useVehicleStore } from './stores/vehicleStore';

const vehicles = useVehicleStore(state => state.vehicles);
const fetchVehicles = useVehicleStore(state => state.fetchVehicles);
```

## Utility Functions

### API Configuration

**Location**: `/src/user-profile/services/apiConfig.ts`

**Description**: Configuration for API base URLs.

**Constants**:
- `API_BASE_URL`: Base URL for API requests

### Form Validation

**Location**: `/src/user-profile/utils/validation.ts`

**Description**: Form validation schemas using Zod.

**Schemas**:
- `profileSchema`: Profile form validation
- `vehicleSchema`: Vehicle form validation
- `addressSchema`: Address form validation
- `preferenceSchema`: Preference form validation

## Styling

The application uses Tailwind CSS for styling with the following conventions:

### Color Palette

```js
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3b82f6',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#64748b',
          foreground: '#ffffff',
        },
        destructive: {
          DEFAULT: '#ef4444',
          foreground: '#ffffff',
        },
        accent: {
          DEFAULT: '#e2e8f0',
          foreground: '#0f172a',
        },
      },
    },
  },
}
```

### Typography

- **Font Family**: System sans-serif stack
- **Headings**: `font-bold` with appropriate sizes
- **Body**: `text-base` with `text-gray-700`
- **Labels**: `text-sm font-medium text-gray-700`

### Spacing

- **Container**: `container mx-auto px-4 py-8`
- **Sections**: `mb-6` or `mb-8`
- **Elements**: Consistent padding and margins using Tailwind classes

### Responsive Design

- **Breakpoints**: `sm`, `md`, `lg`, `xl`, `2xl`
- **Mobile First**: Design starts with mobile and scales up
- **Grid**: Uses Tailwind's grid system for layouts

## Internationalization

The application supports multiple languages with the following structure:

### Language Files

```
/src/i18n/
├── en.json    # English
├── es.json    # Spanish
└── fr.json    # French
```

### Usage

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation();

// In JSX
<h1>{t('profile.title')}</h1>
```

## Testing

### Unit Testing

- **Framework**: Jest + React Testing Library
- **Location**: `/tests/unit/`
- **Coverage**: Components, hooks, utilities

### Integration Testing

- **Framework**: Jest + Supertest
- **Location**: `/tests/integration/`
- **Coverage**: API endpoints, service integration

### E2E Testing

- **Framework**: Playwright
- **Location**: `/tests/e2e/`
- **Coverage**: User flows, UI interactions

## Performance Optimization

### Code Splitting

```tsx
const ProfilePage = React.lazy(() => import('./pages/ProfilePage'));

// With Suspense
<Suspense fallback={<LoadingSpinner />}>
  <ProfilePage />
</Suspense>
```

### Caching

- **React Query**: Automatic caching and background updates
- **Zustand**: Optimized state management
- **Memoization**: `React.memo()` for performance-critical components

### Lazy Loading

```tsx
// Images
<img src={imageSrc} loading="lazy" alt="Description" />

// Components
const HeavyComponent = React.lazy(() => import('./HeavyComponent'));
```

## Accessibility

### ARIA Attributes

```tsx
<button 
  aria-label="Close dialog"
  aria-describedby="dialog-description"
  onClick={onClose}
>
  ×
</button>
```

### Keyboard Navigation

- **Tab Order**: Logical tab order
- **Focus Management**: Programmatic focus control
- **Keyboard Shortcuts**: Standard keyboard interactions

### Screen Reader Support

- **Semantic HTML**: Proper use of HTML5 elements
- **ARIA Labels**: Descriptive labels for interactive elements
- **Live Regions**: For dynamic content updates

## Error Handling

### API Errors

```tsx
const { data, error, isLoading } = useQuery({
  queryKey: ['userProfile'],
  queryFn: getUserProfile,
  retry: 3,
  onError: (error) => {
    toast.error('Failed to load profile');
    console.error('Profile load error:', error);
  }
});
```

### Form Validation Errors

```tsx
<form onSubmit={handleSubmit(onSubmit, (errors) => {
  console.error('Form validation errors:', errors);
  toast.error('Please fix the form errors');
})}>
  {/* form fields */}
</form>
```

### UI Error States

```tsx
{if (error) {
  return (
    <div className="error-state">
      <Alert variant="destructive">
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    </div>
  );
}}
```

## Best Practices

### Component Design

1. **Single Responsibility**: Each component should do one thing well
2. **Reusability**: Design components to be reusable
3. **Composition**: Prefer composition over inheritance
4. **Type Safety**: Use TypeScript interfaces for props

### State Management

1. **Local State**: Use React state for component-specific state
2. **Global State**: Use Zustand for shared state
3. **Server State**: Use React Query for API data
4. **Derived State**: Calculate state from existing state

### Performance

1. **Memoization**: Use `React.memo()` and `useMemo()`
2. **Virtualization**: For large lists
3. **Debouncing**: For search inputs and rapid updates
4. **Code Splitting**: For large bundles

### Security

1. **Input Validation**: Validate all user inputs
2. **Sanitization**: Sanitize HTML content
3. **Authentication**: Secure API endpoints
4. **Data Protection**: Encrypt sensitive data

## Contributing

### Component Development

1. **Create Component**: Add new component file
2. **Add Types**: Define TypeScript interfaces
3. **Add Tests**: Write unit tests
4. **Add Documentation**: Update component docs

### Code Style

- **Formatting**: Prettier for consistent formatting
- **Linting**: ESLint for code quality
- **Naming**: Consistent naming conventions
- **Comments**: JSDoc for public APIs

### Pull Request Process

1. **Create Branch**: Feature or bugfix branch
2. **Implement Feature**: Follow best practices
3. **Write Tests**: Ensure good coverage
4. **Update Docs**: Document changes
5. **Create PR**: Submit for review

## License

MIT License - See LICENSE file for details.
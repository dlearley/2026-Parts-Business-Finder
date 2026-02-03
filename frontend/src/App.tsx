import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ProfilePage from './pages/ProfilePage';
import VehiclesPage from './pages/VehiclesPage';
import PreferencesPage from './pages/PreferencesPage';
import SavedSearchesPage from './pages/SavedSearchesPage';
import WishlistsPage from './pages/WishlistsPage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/vehicles" element={<VehiclesPage />} />
          <Route path="/preferences" element={<PreferencesPage />} />
          <Route path="/saved-searches" element={<SavedSearchesPage />} />
          <Route path="/wishlists" element={<WishlistsPage />} />
          <Route path="/*" element={<ProfilePage />} />
        </Routes>
      </Router>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

export default App;
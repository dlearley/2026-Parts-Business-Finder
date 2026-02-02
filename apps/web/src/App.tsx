import { Routes, Route } from 'react-router-dom';
import DashboardsPage from './pages/DashboardsPage';
import DashboardViewerPage from './pages/DashboardViewerPage';
import AnalyticsPage from './pages/AnalyticsPage';

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        <Route path="/" element={<AnalyticsPage />} />
        <Route path="/dashboards" element={<DashboardsPage />} />
        <Route path="/dashboards/:id" element={<DashboardViewerPage />} />
      </Routes>
    </div>
  );
}

export default App;

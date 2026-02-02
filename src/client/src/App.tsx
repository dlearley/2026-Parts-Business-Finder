import { Routes, Route } from 'react-router-dom';
import { Toaster } from 'sonner';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Dashboard from './pages/Dashboard';
import VendorList from './pages/VendorList';
import VendorDetail from './pages/VendorDetail';
import VendorComparison from './pages/VendorComparison';
import ContractManagement from './pages/ContractManagement';
import RiskManagement from './pages/RiskManagement';
import Analytics from './pages/Analytics';

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex h-screen">
        {/* Sidebar */}
        <Sidebar />
        
        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header />
          
          <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/vendors" element={<VendorList />} />
              <Route path="/vendors/:vendorId" element={<VendorDetail />} />
              <Route path="/comparison" element={<VendorComparison />} />
              <Route path="/contracts" element={<ContractManagement />} />
              <Route path="/risks" element={<RiskManagement />} />
              <Route path="/analytics" element={<Analytics />} />
            </Routes>
          </main>
        </div>
      </div>
      
      <Toaster position="top-right" />
    </div>
  );
}

export default App;
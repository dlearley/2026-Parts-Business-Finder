import React from 'react';
import { registeredProcessors } from '@/lib/compliance/processor-registry';

export default function AdminPrivacyDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Admin Privacy Dashboard</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Processor Management</h2>
            <ProcessorRegistry />
          </section>
          
          <section>
            <h2 className="text-2xl font-semibold mb-4">Compliance Status</h2>
            <ComplianceStatus />
          </section>
        </div>
        
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium mb-4">Quick Actions</h3>
            <div className="space-y-2">
              <button className="w-full text-left px-3 py-2 text-sm bg-gray-100 rounded hover:bg-gray-200">
                Run Compliance Audit
              </button>
              <button className="w-full text-left px-3 py-2 text-sm bg-gray-100 rounded hover:bg-gray-200">
                Generate DPIA Report
              </button>
              <button className="w-full text-left px-3 py-2 text-sm bg-gray-100 rounded hover:bg-gray-200">
                Review Data Retention
              </button>
              <button className="w-full text-left px-3 py-2 text-sm bg-gray-100 rounded hover:bg-gray-200">
                Check Processor Agreements
              </button>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium mb-4">Recent Activity</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span>Deletion request #1234</span>
                <span className="text-gray-500">2 hours ago</span>
              </div>
              <div className="flex justify-between">
                <span>Consent update</span>
                <span className="text-gray-500">5 hours ago</span>
              </div>
              <div className="flex justify-between">
                <span>Data export request</span>
                <span className="text-gray-500">1 day ago</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const ProcessorRegistry = () => {
  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Processor
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Type
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              DPA Status
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Location
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {registeredProcessors.map(processor => (
            <tr key={processor.id}>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-gray-900">{processor.name}</div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm text-gray-500 capitalize">{processor.type.replace('_', ' ')}</div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                  processor.dpaInPlace ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {processor.dpaInPlace ? 'Active' : 'Pending'}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {processor.location}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const ComplianceStatus = () => {
  const complianceItems = [
    { name: 'GDPR Compliance', status: 'compliant' },
    { name: 'CCPA Compliance', status: 'compliant' },
    { name: 'Data Retention Policy', status: 'compliant' },
    { name: 'Processor Agreements', status: 'compliant' },
    { name: 'Consent Management', status: 'compliant' },
    { name: 'Breach Notification', status: 'compliant' },
    { name: 'Audit Logging', status: 'compliant' },
    { name: 'Privacy Policy', status: 'needs-review' }
  ];
  
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="space-y-4">
        {complianceItems.map(item => (
          <div key={item.name} className="flex items-center justify-between">
            <div className="flex items-center">
              <span className={`w-2 h-2 rounded-full mr-3 ${
                item.status === 'compliant' ? 'bg-green-500' : 'bg-yellow-500'
              }`} />
              <span className="text-sm font-medium text-gray-900">{item.name}</span>
            </div>
            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
              item.status === 'compliant' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
            }`}>
              {item.status === 'compliant' ? 'Compliant' : 'Needs Review'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
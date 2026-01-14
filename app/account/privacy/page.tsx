import React from 'react';
import { ConsentManagement } from '@/components/ConsentManagement';
import { DataDeletionRequest } from '@/components/DataDeletionRequest';

export default function PrivacyDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Privacy Dashboard</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <section>
            <ConsentManagement />
          </section>
          
          <section>
            <DataDeletionRequest />
          </section>
        </div>
        
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium mb-4">Your Privacy Rights</h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to access your personal data</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to correct inaccurate data</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to delete your data</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to restrict processing</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to data portability</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Right to object to processing</span>
              </li>
            </ul>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium mb-4">Data Export</h3>
            <p className="text-sm text-gray-700 mb-4">
              Download all your personal data in a portable format.
            </p>
            <a
              href="/api/compliance/export"
              className="inline-block bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
            >
              Export My Data
            </a>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium mb-4">Privacy Resources</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/privacy-policy" className="text-blue-600 hover:underline">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/cookie-policy" className="text-blue-600 hover:underline">
                  Cookie Policy
                </a>
              </li>
              <li>
                <a href="/terms-of-service" className="text-blue-600 hover:underline">
                  Terms of Service
                </a>
              </li>
              <li>
                <a href="/data-processing" className="text-blue-600 hover:underline">
                  Data Processing Information
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
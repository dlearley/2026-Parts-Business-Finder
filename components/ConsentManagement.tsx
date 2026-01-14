import React, { useState, useEffect } from 'react';
import { ConsentType } from '@/lib/compliance/consent.service';

export const ConsentManagement: React.FC = () => {
  const [consentStatus, setConsentStatus] = useState<Record<ConsentType, boolean>>({
    marketing_emails: false,
    transactional_emails: false,
    analytics: false,
    personalization: false,
    third_party_data: false,
    communications: false,
    newsletters: false
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchConsentStatus = async () => {
      try {
        const response = await fetch('/api/compliance/consent');
        if (response.ok) {
          const data = await response.json();
          setConsentStatus(data);
        }
      } catch (error) {
        console.error('Failed to fetch consent status:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchConsentStatus();
  }, []);

  const handleConsentChange = async (type: ConsentType, value: boolean) => {
    setSaving(true);
    try {
      const response = await fetch('/api/compliance/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [type]: value })
      });
      
      if (response.ok) {
        setConsentStatus(prev => ({ ...prev, [type]: value }));
      }
    } catch (error) {
      console.error('Failed to update consent:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleWithdrawAll = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/compliance/consent', {
        method: 'DELETE'
      });
      
      if (response.ok) {
        const newStatus = Object.keys(consentStatus).reduce((acc, key) => {
          acc[key as ConsentType] = false;
          return acc;
        }, {} as Record<ConsentType, boolean>);
        setConsentStatus(newStatus);
      }
    } catch (error) {
      console.error('Failed to withdraw all consents:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div>Loading consent preferences...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Consent Management</h2>
      
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium mb-4">Your Consent Preferences</h3>
        
        <div className="space-y-4">
          {Object.entries(consentStatus).map(([type, granted]) => (
            <div key={type} className="flex items-center justify-between p-4 border rounded">
              <div>
                <h4 className="font-medium capitalize">{type.replace('_', ' ')}</h4>
                <p className="text-sm text-gray-600">
                  {getConsentDescription(type as ConsentType)}
                </p>
              </div>
              <div className="flex items-center">
                <span className="mr-4 text-sm">
                  {granted ? 'Granted' : 'Not Granted'}
                </span>
                <button
                  onClick={() => handleConsentChange(type as ConsentType, !granted)}
                  disabled={saving}
                  className={`px-4 py-2 rounded text-sm ${granted ? 'bg-red-600' : 'bg-green-600'} text-white hover:opacity-90`}
                >
                  {granted ? 'Withdraw' : 'Grant'}
                </button>
              </div>
            </div>
          ))}
        </div>
        
        <div className="mt-6 pt-4 border-t">
          <button
            onClick={handleWithdrawAll}
            disabled={saving}
            className="bg-red-600 text-white px-6 py-2 rounded hover:bg-red-700 disabled:opacity-50"
          >
            {saving ? 'Processing...' : 'Withdraw All Consents'}
          </button>
        </div>
      </div>
      
      <div className="bg-gray-50 rounded-lg p-6">
        <h3 className="text-lg font-medium mb-2">About Consent</h3>
        <p className="text-gray-700">
          We respect your privacy and give you control over how your data is used.
          You can grant or withdraw consent at any time. Withdrawing consent may
          limit some functionality but will not affect essential services.
        </p>
      </div>
    </div>
  );
};

const getConsentDescription = (type: ConsentType): string => {
  const descriptions: Record<ConsentType, string> = {
    marketing_emails: 'Receive promotional emails and offers',
    transactional_emails: 'Receive essential transactional emails',
    analytics: 'Allow us to collect analytics data to improve our service',
    personalization: 'Allow personalized content and recommendations',
    third_party_data: 'Allow sharing data with trusted third parties for enhanced services',
    communications: 'Allow communication via email, phone, or SMS',
    newsletters: 'Subscribe to our newsletters and updates'
  };
  
  return descriptions[type] || 'Manage your consent preferences';
};
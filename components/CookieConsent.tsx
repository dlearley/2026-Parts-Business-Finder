import React, { useState, useEffect } from 'react';
import { CookieCategory, CookieConsent } from '@/lib/compliance/cookies';

export const CookieConsent: React.FC = () => {
  const [showBanner, setShowBanner] = useState(false);
  const [consent, setConsent] = useState<Record<CookieCategory, boolean>>({
    [CookieCategory.ESSENTIAL]: true,
    [CookieCategory.ANALYTICAL]: false,
    [CookieCategory.MARKETING]: false,
    [CookieCategory.PREFERENCE]: false,
    [CookieCategory.SOCIAL]: false
  });

  useEffect(() => {
    // Check if consent has been given before
    const existingConsent = localStorage.getItem('cookieConsent');
    if (!existingConsent) {
      setShowBanner(true);
    }
  }, []);

  const handleConsent = async () => {
    const consentData: CookieConsent = {
      consentId: Math.random().toString(36).substring(2),
      timestamp: new Date(),
      version: '1.0',
      categories: consent,
      ipAddress: '', // Would be populated server-side
      userAgent: navigator.userAgent,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    };

    // Save consent
    localStorage.setItem('cookieConsent', JSON.stringify(consentData));
    
    // Send to server
    try {
      const response = await fetch('/api/compliance/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(consent)
      });
      
      if (response.ok) {
        setShowBanner(false);
        // Initialize tracking based on consent
        initializeTracking(consent);
      }
    } catch (error) {
      console.error('Failed to save consent:', error);
    }
  };

  const initializeTracking = (consent: Record<CookieCategory, boolean>) => {
    // Initialize tracking libraries based on consent
    if (consent[CookieCategory.ANALYTICAL]) {
      // Load analytics
    }
    if (consent[CookieCategory.MARKETING]) {
      // Load marketing
    }
  };

  const handleToggle = (category: CookieCategory) => {
    // Essential cookies cannot be disabled
    if (category === CookieCategory.ESSENTIAL) return;
    
    setConsent(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-6 z-50">
      <div className="max-w-6xl mx-auto">
        <h3 className="text-xl font-semibold mb-4">Cookie Consent</h3>
        <p className="mb-4">
          We use cookies to enhance your experience. You can choose which types of cookies to allow.
        </p>
        
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          {Object.values(CookieCategory).map(category => (
            <div key={category} className="flex items-center">
              <input
                type="checkbox"
                id={category}
                checked={consent[category]}
                onChange={() => handleToggle(category)}
                disabled={category === CookieCategory.ESSENTIAL}
                className="mr-2"
              />
              <label htmlFor={category} className="capitalize">
                {category} {category === CookieCategory.ESSENTIAL && '(required)'}
              </label>
            </div>
          ))}
        </div>
        
        <div className="flex gap-4">
          <button
            onClick={() => handleConsent()}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          >
            Accept Selected
          </button>
          <button
            onClick={() => {
              const allConsent = Object.values(CookieCategory).reduce((acc, category) => {
                acc[category] = true;
                return acc;
              }, {} as Record<CookieCategory, boolean>);
              setConsent(allConsent);
              handleConsent();
            }}
            className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
          >
            Accept All
          </button>
          <button
            onClick={() => {
              const minimalConsent = Object.values(CookieCategory).reduce((acc, category) => {
                acc[category] = category === CookieCategory.ESSENTIAL;
                return acc;
              }, {} as Record<CookieCategory, boolean>);
              setConsent(minimalConsent);
              handleConsent();
            }}
            className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-700"
          >
            Reject Non-Essential
          </button>
        </div>
        
        <div className="mt-4 text-sm">
          <a href="/privacy-policy" className="text-blue-600 hover:underline">
            Learn more about our privacy policy
          </a>
        </div>
      </div>
    </div>
  );
};
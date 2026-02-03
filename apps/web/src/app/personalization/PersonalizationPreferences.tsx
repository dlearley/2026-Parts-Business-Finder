'use client';

import React, { useEffect, useState } from 'react';

interface Segment {
  segmentId: string;
  segmentName: string;
  segmentType: string;
  score: number;
}

interface PersonalizationPreferencesProps {
  userId: string;
}

export const PersonalizationPreferences: React.FC<
  PersonalizationPreferencesProps
> = ({ userId }) => {
  const [segments, setSegments] = useState<Segment[]>([]);
  const [personalizationLevel, setPersonalizationLevel] = useState<string>('full');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        const [segmentsRes, prefsRes] = await Promise.all([
          fetch('/api/v1/personalization/segments/evaluate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId }),
          }),
          fetch(`/api/v1/users/${userId}/preferences`),
        ]);

        if (segmentsRes.ok) {
          const segmentsData = await segmentsRes.json();
          setSegments(segmentsData.segments || []);
        }

        if (prefsRes.ok) {
          const prefsData = await prefsRes.json();
          setPersonalizationLevel(prefsData.personalization || 'full');
        }
      } catch (err) {
        console.error('Failed to load preferences:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId]);

  const handlePersonalizationChange = async (level: string) => {
    try {
      const response = await fetch(`/api/v1/users/${userId}/preferences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personalization: level,
        }),
      });

      if (response.ok) {
        setPersonalizationLevel(level);
      }
    } catch (err) {
      console.error('Failed to update personalization level:', err);
    }
  };

  if (loading) {
    return <div className="preferences-skeleton">Loading...</div>;
  }

  return (
    <div className="personalization-preferences">
      <section className="preferences-section">
        <h2>Personalization Level</h2>
        <p>Control how much we personalize your experience</p>

        <div className="radio-group">
          <label>
            <input
              type="radio"
              name="personalization"
              value="off"
              checked={personalizationLevel === 'off'}
              onChange={(e) => handlePersonalizationChange(e.target.value)}
            />
            <span>Off - Show default content to everyone</span>
          </label>

          <label>
            <input
              type="radio"
              name="personalization"
              value="minimal"
              checked={personalizationLevel === 'minimal'}
              onChange={(e) => handlePersonalizationChange(e.target.value)}
            />
            <span>Minimal - Basic personalization only</span>
          </label>

          <label>
            <input
              type="radio"
              name="personalization"
              value="full"
              checked={personalizationLevel === 'full'}
              onChange={(e) => handlePersonalizationChange(e.target.value)}
            />
            <span>Full - Maximum personalization</span>
          </label>
        </div>
      </section>

      <section className="preferences-section">
        <h2>Your Segments</h2>
        <p>Based on your behavior, you belong to these segments:</p>

        {segments.length === 0 ? (
          <p className="no-segments">No segments assigned yet</p>
        ) : (
          <div className="segments-list">
            {segments.map((segment) => (
              <div key={segment.segmentId} className="segment-card">
                <div className="segment-header">
                  <h3>{segment.segmentName}</h3>
                  <span className="segment-type">{segment.segmentType}</span>
                </div>
                <div className="segment-score">
                  <div className="score-bar">
                    <div
                      className="score-fill"
                      style={{ width: `${segment.score * 100}%` }}
                    ></div>
                  </div>
                  <span className="score-label">
                    {Math.round(segment.score * 100)}% match
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="preferences-section">
        <h2>Data Privacy</h2>
        <p>
          Your personalization data is used to improve your experience.
          You can delete your personalization data at any time.
        </p>
        <button className="danger-button">
          Delete Personalization Data
        </button>
      </section>
    </div>
  );
};

export default PersonalizationPreferences;

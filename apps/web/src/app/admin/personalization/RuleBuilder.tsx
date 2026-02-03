'use client';

import React, { useState, useEffect } from 'react';

interface Condition {
  field: string;
  operator: string;
  value: any;
}

interface Action {
  type: string;
  target: string;
  value: any;
  metadata?: any;
}

interface Rule {
  id?: string;
  name: string;
  description: string;
  ruleType: string;
  conditions: { rules: Condition[]; logic: 'AND' | 'OR' };
  actions: Action[];
  targetSegments: string[];
  priority: number;
  active: boolean;
  startDate?: string;
  endDate?: string;
}

interface Segment {
  id: string;
  name: string;
  segmentType: string;
}

export const RuleBuilder: React.FC = () => {
  const [rule, setRule] = useState<Rule>({
    name: '',
    description: '',
    ruleType: 'content_swap',
    conditions: { rules: [], logic: 'AND' },
    actions: [],
    targetSegments: [],
    priority: 0,
    active: true,
  });

  const [segments, setSegments] = useState<Segment[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const fetchSegments = async () => {
      try {
        const response = await fetch('/api/v1/personalization/segments?active=true');
        if (response.ok) {
          const data = await response.json();
          setSegments(data.segments || []);
        }
      } catch (err) {
        console.error('Failed to load segments:', err);
      }
    };

    fetchSegments();
  }, []);

  const addCondition = () => {
    setRule({
      ...rule,
      conditions: {
        ...rule.conditions,
        rules: [
          ...rule.conditions.rules,
          { field: '', operator: 'equals', value: '' },
        ],
      },
    });
  };

  const updateCondition = (index: number, field: string, value: any) => {
    const updatedRules = [...rule.conditions.rules];
    updatedRules[index] = { ...updatedRules[index], [field]: value };
    setRule({
      ...rule,
      conditions: { ...rule.conditions, rules: updatedRules },
    });
  };

  const removeCondition = (index: number) => {
    const updatedRules = rule.conditions.rules.filter((_, i) => i !== index);
    setRule({
      ...rule,
      conditions: { ...rule.conditions, rules: updatedRules },
    });
  };

  const addAction = () => {
    setRule({
      ...rule,
      actions: [
        ...rule.actions,
        { type: 'hide', target: '', value: null },
      ],
    });
  };

  const updateAction = (index: number, field: string, value: any) => {
    const updatedActions = [...rule.actions];
    updatedActions[index] = { ...updatedActions[index], [field]: value };
    setRule({ ...rule, actions: updatedActions });
  };

  const removeAction = (index: number) => {
    const updatedActions = rule.actions.filter((_, i) => i !== index);
    setRule({ ...rule, actions: updatedActions });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch('/api/v1/personalization/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...rule,
          createdBy: 'admin',
        }),
      });

      if (response.ok) {
        setMessage('Rule created successfully!');
        setRule({
          name: '',
          description: '',
          ruleType: 'content_swap',
          conditions: { rules: [], logic: 'AND' },
          actions: [],
          targetSegments: [],
          priority: 0,
          active: true,
        });
      } else {
        setMessage('Failed to create rule');
      }
    } catch (err) {
      setMessage('Error creating rule');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rule-builder">
      <h1>Create Personalization Rule</h1>

      {message && (
        <div className={`message ${message.includes('success') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h2>Basic Information</h2>

          <div className="form-group">
            <label>Rule Name *</label>
            <input
              type="text"
              value={rule.name}
              onChange={(e) => setRule({ ...rule, name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              value={rule.description}
              onChange={(e) => setRule({ ...rule, description: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Rule Type *</label>
            <select
              value={rule.ruleType}
              onChange={(e) => setRule({ ...rule, ruleType: e.target.value })}
              required
            >
              <option value="content_swap">Content Swap</option>
              <option value="visibility">Visibility</option>
              <option value="reorder">Reorder</option>
              <option value="highlight">Highlight</option>
              <option value="message">Message</option>
              <option value="pricing">Pricing</option>
            </select>
          </div>

          <div className="form-group">
            <label>Priority</label>
            <input
              type="number"
              value={rule.priority}
              onChange={(e) => setRule({ ...rule, priority: parseInt(e.target.value) })}
            />
          </div>
        </div>

        <div className="form-section">
          <h2>Target Segments</h2>
          <div className="segments-checkboxes">
            {segments.map((segment) => (
              <label key={segment.id}>
                <input
                  type="checkbox"
                  checked={rule.targetSegments.includes(segment.id)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setRule({
                        ...rule,
                        targetSegments: [...rule.targetSegments, segment.id],
                      });
                    } else {
                      setRule({
                        ...rule,
                        targetSegments: rule.targetSegments.filter(
                          (id) => id !== segment.id
                        ),
                      });
                    }
                  }}
                />
                {segment.name} ({segment.segmentType})
              </label>
            ))}
          </div>
        </div>

        <div className="form-section">
          <h2>Conditions</h2>
          <div className="logic-toggle">
            <label>
              <input
                type="radio"
                checked={rule.conditions.logic === 'AND'}
                onChange={() =>
                  setRule({
                    ...rule,
                    conditions: { ...rule.conditions, logic: 'AND' },
                  })
                }
              />
              ALL conditions must match (AND)
            </label>
            <label>
              <input
                type="radio"
                checked={rule.conditions.logic === 'OR'}
                onChange={() =>
                  setRule({
                    ...rule,
                    conditions: { ...rule.conditions, logic: 'OR' },
                  })
                }
              />
              ANY condition must match (OR)
            </label>
          </div>

          {rule.conditions.rules.map((condition, index) => (
            <div key={index} className="condition-row">
              <input
                type="text"
                placeholder="Field (e.g., profile.loyaltyTier)"
                value={condition.field}
                onChange={(e) =>
                  updateCondition(index, 'field', e.target.value)
                }
              />
              <select
                value={condition.operator}
                onChange={(e) =>
                  updateCondition(index, 'operator', e.target.value)
                }
              >
                <option value="equals">Equals</option>
                <option value="not_equals">Not Equals</option>
                <option value="greater_than">Greater Than</option>
                <option value="less_than">Less Than</option>
                <option value="contains">Contains</option>
                <option value="in">In</option>
              </select>
              <input
                type="text"
                placeholder="Value"
                value={condition.value}
                onChange={(e) =>
                  updateCondition(index, 'value', e.target.value)
                }
              />
              <button
                type="button"
                onClick={() => removeCondition(index)}
                className="remove-button"
              >
                Remove
              </button>
            </div>
          ))}

          <button type="button" onClick={addCondition} className="add-button">
            Add Condition
          </button>
        </div>

        <div className="form-section">
          <h2>Actions</h2>

          {rule.actions.map((action, index) => (
            <div key={index} className="action-row">
              <select
                value={action.type}
                onChange={(e) => updateAction(index, 'type', e.target.value)}
              >
                <option value="hide">Hide</option>
                <option value="show">Show</option>
                <option value="replace">Replace</option>
                <option value="reorder">Reorder</option>
                <option value="highlight">Highlight</option>
                <option value="insert">Insert</option>
              </select>
              <input
                type="text"
                placeholder="Target (e.g., hero, deals)"
                value={action.target}
                onChange={(e) => updateAction(index, 'target', e.target.value)}
              />
              <input
                type="text"
                placeholder="Value (JSON or string)"
                value={action.value || ''}
                onChange={(e) => updateAction(index, 'value', e.target.value)}
              />
              <button
                type="button"
                onClick={() => removeAction(index)}
                className="remove-button"
              >
                Remove
              </button>
            </div>
          ))}

          <button type="button" onClick={addAction} className="add-button">
            Add Action
          </button>
        </div>

        <div className="form-actions">
          <button type="submit" disabled={saving} className="submit-button">
            {saving ? 'Creating...' : 'Create Rule'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RuleBuilder;

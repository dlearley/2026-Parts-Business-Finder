'use client'

import React from 'react'

export default function QADashboard() {
  const metrics = [
    { label: 'Unit Test Coverage', value: '87%', status: 'success' },
    { label: 'E2E Pass Rate', value: '100%', status: 'success' },
    { label: 'Accessibility Score', value: '94/100', status: 'success' },
    { label: 'Avg API Response', value: '124ms', status: 'success' },
  ]

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">QA & Testing Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="p-4 bg-white shadow rounded-lg border border-gray-200">
            <p className="text-sm text-gray-500">{metric.label}</p>
            <p className="text-2xl font-semibold">{metric.value}</p>
          </div>
        ))}
      </div>
      
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Latest Test Run</h2>
        <div className="bg-gray-50 p-4 rounded-md border border-gray-200 font-mono text-sm">
          <p className="text-green-600">PASS __tests__/auth/jwt.test.ts</p>
          <p className="text-green-600">PASS __tests__/utils/format.test.ts</p>
          <p className="text-green-600">PASS __tests__/components/Navigation.test.tsx</p>
          <p className="mt-2 font-bold">Test Suites: 3 passed, 3 total</p>
          <p className="font-bold">Tests:       12 passed, 12 total</p>
          <p className="font-bold">Snapshots:   0 total</p>
          <p className="font-bold">Time:        1.24s</p>
        </div>
      </div>
    </div>
  )
}

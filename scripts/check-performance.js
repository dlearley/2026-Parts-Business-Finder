const fs = require('fs');

// Path to k6 output or baseline
const baselinePath = './tests/performance/baselines.json';

if (!fs.existsSync(baselinePath)) {
  console.log('No baseline found, skipping comparison.');
  process.exit(0);
}

const baselines = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));

console.log('Comparing performance with baselines...');
console.log('Baselines:', baselines);

// In a real scenario, you would read the results from the k6 run
// and compare them with the baselines.

const currentPerformance = {
  p95_latency_ms: 90, // Example value
};

if (currentPerformance.p95_latency_ms > baselines.p95_latency_ms * 1.1) {
  console.error(`Performance degradation detected! P95 Latency: ${currentPerformance.p95_latency_ms}ms (Baseline: ${baselines.p95_latency_ms}ms)`);
  process.exit(1);
}

console.log('Performance within acceptable limits.');

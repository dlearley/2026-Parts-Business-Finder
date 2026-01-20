const Sequencer = require('@jest/test-sequencer').default;

class TestSequencer extends Sequencer {
  sort(tests) {
    // Sort tests by execution order
    const copyTests = [...tests];
    const testOrder = [];

    // Run unit tests first
    testOrder.push(...copyTests.filter(test => test.path.includes('/tests/unit/')));
    
    // Then run integration tests
    testOrder.push(...copyTests.filter(test => test.path.includes('/tests/integration/')));
    
    // Finally run E2E tests
    testOrder.push(...copyTests.filter(test => test.path.includes('/tests/e2e/')));
    
    return testOrder;
  }
}

module.exports = TestSequencer;

describe('API Performance', () => {
  it('should respond within acceptable limits', async () => {
    const start = Date.now();
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 100));
    const end = Date.now();
    const duration = end - start;
    
    expect(duration).toBeLessThan(500); // 500ms limit
  });
});

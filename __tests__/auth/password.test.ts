import bcrypt from 'bcrypt';

describe('Password Security', () => {
  it('should hash and compare passwords correctly', async () => {
    const password = 'securePassword123';
    const saltRounds = 10;
    const hash = await bcrypt.hash(password, saltRounds);
    
    expect(hash).not.toBe(password);
    
    const isMatch = await bcrypt.compare(password, hash);
    expect(isMatch).toBe(true);
    
    const isWrongMatch = await bcrypt.compare('wrongPassword', hash);
    expect(isWrongMatch).toBe(false);
  });
});

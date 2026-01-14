import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Navigation } from '@/components/Navigation';

describe('Accessibility', () => {
  it('Navigation should have no accessibility violations', async () => {
    const { container } = render(<Navigation />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

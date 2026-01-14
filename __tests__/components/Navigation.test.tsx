import { render, screen } from '@testing-library/react';
import { Navigation } from '@/components/Navigation';
import { usePathname } from 'next/navigation';

// Mock usePathname
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
}));

describe('Navigation', () => {
  it('renders all navigation items', () => {
    (usePathname as jest.Mock).mockReturnValue('/');
    render(<Navigation />);
    
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Search')).toBeInTheDocument();
    expect(screen.getByText('Categories')).toBeInTheDocument();
    expect(screen.getByText('About')).toBeInTheDocument();
  });

  it('highlights the active link', () => {
    (usePathname as jest.Mock).mockReturnValue('/search');
    render(<Navigation />);
    
    const searchLink = screen.getByText('Search');
    expect(searchLink).toHaveClass('text-blue-600');
    
    const homeLink = screen.getByText('Home');
    expect(homeLink).toHaveClass('text-gray-700');
  });
});

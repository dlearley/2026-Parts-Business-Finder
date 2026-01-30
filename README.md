# Parts Business Finder

An advanced customer-facing platform for finding industrial and commercial parts from trusted vendors worldwide.

## Features

### 🔍 Advanced Search & Filtering
- **Faceted Search**: Multi-dimensional filtering by category, manufacturer, specifications, price range, availability, and certifications
- **Smart Autocomplete**: Real-time suggestions with < 200ms latency
- **Typo Correction**: Automatic spelling suggestions for misspelled queries
- **Advanced Query Support**: Boolean operators (AND, OR, NOT), phrase search, field-specific search
- **Search Analytics**: Track popular searches and no-results queries

### 📱 Mobile Optimization
- **Responsive Design**: Optimized for all screen sizes (320px - 1920px+)
- **Mobile-First UX**: Touch-friendly buttons (min 44x44px), swipeable filters
- **Bottom Navigation**: Quick access to key features on mobile
- **Performance Optimized**: Target < 3s page load on 4G

### ❤️ Personalization
- **User Preferences**: Currency, units, notification settings
- **Saved Searches**: Save complex queries with alerts
- **Price Alerts**: Get notified when prices drop
- **Stock Alerts**: Know when items are back in stock
- **Browse History**: Privacy-compliant behavior tracking

### 🎯 Intelligent Recommendations
- **Similar Parts**: Content-based filtering by specifications
- **Complementary Parts**: Frequently bought together
- **Trending**: Popular items this week
- **Personalized**: Based on browsing history and favorites

### 🛒 Enhanced UX
- **Rich Product Pages**: Detailed specs, multiple images, datasheets
- **Vendor Comparison**: Compare prices across multiple vendors
- **Quick Actions**: Favorites, compare, share with one click
- **Reviews & Ratings**: User-generated feedback

### ♿ Accessibility
- **WCAG 2.1 Level AA**: Full keyboard navigation, screen reader support
- **Focus Management**: Visible focus indicators, logical tab order
- **Reduced Motion**: Respects user preferences
- **Color Contrast**: Meets 4.5:1 ratio requirements

## Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) with App Router
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [Radix UI](https://www.radix-ui.com/)
- **Database**: SQLite with [Prisma ORM](https://www.prisma.io/)
- **Search**: [Fuse.js](https://fusejs.io/) for fuzzy search
- **State Management**: [Zustand](https://zustand-demo.pmnd.rs/)
- **Testing**: [Jest](https://jestjs.io/) + [React Testing Library](https://testing-library.com/)

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd parts-business-finder
```

2. Install dependencies:
```bash
npm install
```

3. Set up the database:
```bash
npm run db:generate
npm run db:push
npm run db:seed
```

4. Start the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes
│   ├── categories/        # Category browsing
│   ├── compare/           # Part comparison
│   ├── favorites/         # User favorites
│   ├── parts/             # Part detail pages
│   └── search/            # Search results
├── components/
│   ├── layout/            # Header, footer, navigation
│   ├── parts/             # Part-related components
│   ├── search/            # Search components
│   └── ui/                # Reusable UI components
├── hooks/                 # Custom React hooks
├── lib/                   # Utility functions
├── store/                 # Zustand stores
└── types/                 # TypeScript types
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint errors |
| `npm run format` | Format code with Prettier |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:migrate` | Run database migrations |
| `npm run db:seed` | Seed database with sample data |
| `npm run db:studio` | Open Prisma Studio |

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | Database connection string | `file:./dev.db` |
| `NEXTAUTH_SECRET` | NextAuth.js secret key | - |
| `NEXTAUTH_URL` | Application URL | `http://localhost:3000` |
| `NEXT_PUBLIC_ENABLE_TRACKING` | Enable analytics tracking | `true` |

## Performance Targets

| Metric | Target |
|--------|--------|
| Search Latency (p95) | < 200ms |
| Page Load (4G) | < 3s |
| LCP | < 2.5s |
| FID | < 100ms |
| CLS | < 0.1 |

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is proprietary software. All rights reserved.

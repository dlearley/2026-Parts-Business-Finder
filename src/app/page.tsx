import Link from 'next/link';
import { ArrowRight, Search, Zap, Shield, BarChart3, Users, Globe, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchBar } from '@/components/search/search-bar';

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 via-background to-background py-16 md:py-24">
        <div className="container relative z-10">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              Find the Perfect Parts for Your Business
            </h1>
            <p className="mt-6 text-balance text-lg text-muted-foreground md:text-xl">
              Search millions of industrial and commercial parts from trusted vendors worldwide.
              Compare prices, check availability, and get personalized recommendations.
            </p>

            {/* Search bar */}
            <div className="mx-auto mt-8 max-w-xl">
              <SearchBar
                placeholder="Search by part name, SKU, or specifications..."
                className="w-full"
              />
            </div>

            {/* Quick actions */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <Button asChild size="lg">
                <Link href="/search">
                  Browse All Parts
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/categories">Explore Categories</Link>
              </Button>
            </div>

            {/* Stats */}
            <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard value="1M+" label="Parts Available" />
              <StatCard value="500+" label="Verified Vendors" />
              <StatCard value="50+" label="Categories" />
              <StatCard value="24/7" label="Support" />
            </div>
          </div>
        </div>

        {/* Background decoration */}
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="absolute left-1/2 top-0 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl" />
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 md:py-24" aria-labelledby="features-heading">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="features-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything You Need to Find the Right Parts
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Powerful tools and features designed to make your parts sourcing faster and easier.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <FeatureCard
              icon={Search}
              title="Advanced Search"
              description="Powerful faceted search with filters for category, manufacturer, specifications, price, and more."
            />
            <FeatureCard
              icon={Zap}
              title="Lightning Fast"
              description="Search results in under 200ms with smart autocomplete and typo correction."
            />
            <FeatureCard
              icon={Shield}
              title="Verified Vendors"
              description="All vendors are verified for quality and reliability. Shop with confidence."
            />
            <FeatureCard
              icon={BarChart3}
              title="Price Comparison"
              description="Compare prices across multiple vendors to find the best deals."
            />
            <FeatureCard
              icon={Heart}
              title="Personalized"
              description="Save searches, set price alerts, and get recommendations tailored to your needs."
            />
            <FeatureCard
              icon={Globe}
              title="Global Reach"
              description="Access vendors and parts from around the world, all in one place."
            />
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="bg-muted/30 py-16 md:py-24" aria-labelledby="categories-heading">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="categories-heading" className="text-3xl font-bold tracking-tight">
                Popular Categories
              </h2>
              <p className="mt-2 text-muted-foreground">Browse parts by category</p>
            </div>
            <Button variant="outline" asChild>
              <Link href="/categories">
                View All
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CategoryCard
              name="Electronics"
              description="Semiconductors, capacitors, resistors, and more"
              href="/categories/electronics"
              partCount={125000}
            />
            <CategoryCard
              name="Industrial"
              description="Motors, pumps, valves, and industrial equipment"
              href="/categories/industrial"
              partCount={89000}
            />
            <CategoryCard
              name="Automotive"
              description="Auto parts, accessories, and replacement components"
              href="/categories/automotive"
              partCount={156000}
            />
            <CategoryCard
              name="Hardware"
              description="Fasteners, tools, and construction materials"
              href="/categories/hardware"
              partCount={78000}
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 md:py-24" aria-labelledby="cta-heading">
        <div className="container">
          <div className="rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-12 md:py-16">
            <h2 id="cta-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to Find Your Parts?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-primary-foreground/80">
              Create a free account to save searches, set alerts, and get personalized
              recommendations.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/register">
                  Get Started Free
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10" asChild>
                <Link href="/search">Browse Parts</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <div className="text-2xl font-bold text-primary sm:text-3xl">{value}</div>
      <div className="mt-1 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <CardTitle className="mt-4">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <CardDescription className="text-base">{description}</CardDescription>
      </CardContent>
    </Card>
  );
}

function CategoryCard({
  name,
  description,
  href,
  partCount,
}: {
  name: string;
  description: string;
  href: string;
  partCount: number;
}) {
  return (
    <Link href={href} className="group">
      <Card className="transition-colors group-hover:border-primary">
        <CardHeader>
          <CardTitle className="group-hover:text-primary">{name}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {partCount.toLocaleString()} parts available
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

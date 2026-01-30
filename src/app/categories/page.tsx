import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import prisma from '@/lib/prisma';

export const metadata = {
  title: 'Categories',
  description: 'Browse parts by category',
};

export default async function CategoriesPage() {
  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
      parentId: null, // Only top-level categories
    },
    include: {
      children: {
        where: { isActive: true },
        include: {
          _count: {
            select: { parts: true },
          },
        },
      },
      _count: {
        select: { parts: true },
      },
    },
    orderBy: { sortOrder: 'asc' },
  });

  return (
    <div className="container py-6 md:py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold md:text-3xl">Categories</h1>
        <p className="mt-1 text-muted-foreground">
          Browse our extensive catalog of industrial and commercial parts
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <Card key={category.id} className="group">
            <CardHeader>
              <Link href={`/categories/${category.slug}`} className="hover:underline">
                <CardTitle className="flex items-center justify-between">
                  {category.name}
                  <ChevronRight
                    className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </CardTitle>
              </Link>
              <CardDescription>{category.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {category.children.length > 0 && (
                <div className="mb-4">
                  <p className="mb-2 text-sm font-medium">Subcategories:</p>
                  <ul className="space-y-1">
                    {category.children.slice(0, 5).map((child) => (
                      <li key={child.id}>
                        <Link
                          href={`/categories/${child.slug}`}
                          className="flex items-center justify-between text-sm text-muted-foreground hover:text-foreground hover:underline"
                        >
                          <span>{child.name}</span>
                          <span className="text-xs">({child._count.parts})</span>
                        </Link>
                      </li>
                    ))}
                    {category.children.length > 5 && (
                      <li className="text-sm text-muted-foreground">
                        +{category.children.length - 5} more
                      </li>
                    )}
                  </ul>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {category._count.parts.toLocaleString()} parts
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {categories.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No categories found.</p>
        </div>
      )}
    </div>
  );
}

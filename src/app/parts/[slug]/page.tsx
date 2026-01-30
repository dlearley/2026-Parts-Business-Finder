import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { PartDetail, PartSpecifications, VendorOffers } from '@/components/parts/part-detail';
import { SimilarParts } from '@/components/parts/recommendations';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PartWithRelations, VendorOfferWithVendor } from '@/types';

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const part = await prisma.part.findUnique({
    where: { slug: params.slug },
    select: {
      name: true,
      shortDescription: true,
      metaTitle: true,
      metaDescription: true,
    },
  });

  if (!part) {
    return {
      title: 'Part Not Found',
    };
  }

  return {
    title: part.metaTitle || part.name,
    description: part.metaDescription || part.shortDescription || `View details for ${part.name}`,
  };
}

export default async function PartPage({ params }: PageProps) {
  const part = await prisma.part.findUnique({
    where: { slug: params.slug },
    include: {
      category: true,
      manufacturer: true,
      vendorOffers: {
        where: { isActive: true },
        include: {
          vendor: true,
        },
        orderBy: {
          price: 'asc',
        },
      },
      reviews: {
        where: { status: 'approved' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
      },
      _count: {
        select: {
          favorites: true,
          reviews: true,
        },
      },
    },
  });

  if (!part) {
    notFound();
  }

  // Get similar parts
  const similarParts = await prisma.part.findMany({
    where: {
      categoryId: part.categoryId,
      id: { not: part.id },
      status: 'active',
    },
    include: {
      category: true,
      manufacturer: true,
      vendorOffers: {
        where: { isActive: true },
        include: { vendor: true },
        orderBy: { price: 'asc' },
        take: 1,
      },
      _count: {
        select: { favorites: true, reviews: true },
      },
    },
    take: 6,
  });

  return (
    <div className="container py-6 md:py-8">
      {/* Main product info */}
      <PartDetail part={part as unknown as PartWithRelations} />

      {/* Tabs for additional content */}
      <div className="mt-12">
        <Tabs defaultValue="specifications">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="specifications">Specifications</TabsTrigger>
            <TabsTrigger value="vendors">
              Vendors ({part.vendorOffers.length})
            </TabsTrigger>
            <TabsTrigger value="reviews">
              Reviews ({part._count.reviews})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="specifications" className="mt-6">
            <PartSpecifications part={part as unknown as PartWithRelations} />
          </TabsContent>

          <TabsContent value="vendors" className="mt-6">
            <VendorOffers offers={part.vendorOffers as unknown as VendorOfferWithVendor[]} />
          </TabsContent>

          <TabsContent value="reviews" className="mt-6">
            {part.reviews.length > 0 ? (
              <div className="space-y-4">
                {part.reviews.map((review) => (
                  <div key={review.id} className="rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{review.user.name || 'Anonymous'}</span>
                      {review.isVerified && (
                        <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                          Verified
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          className={i < review.rating ? 'text-yellow-400' : 'text-gray-300'}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                    {review.title && <p className="mt-2 font-medium">{review.title}</p>}
                    <p className="mt-1 text-muted-foreground">{review.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No reviews yet.</p>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Similar parts */}
      {similarParts.length > 0 && (
        <div className="mt-12">
          <SimilarParts parts={similarParts as unknown as PartWithRelations[]} />
        </div>
      )}
    </div>
  );
}

'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Heart,
  Scale,
  Share2,
  Bell,
  ChevronLeft,
  ChevronRight,
  Star,
  Check,
  ExternalLink,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useUserStore } from '@/store/user-store';
import {
  cn,
  formatPrice,
  getStockStatusColor,
  getStockStatusLabel,
  getRatingStars,
  parseJSON,
} from '@/lib/utils';
import type { PartWithRelations, VendorOfferWithVendor } from '@/types';

interface PartDetailProps {
  part: PartWithRelations;
}

export function PartDetail({ part }: PartDetailProps) {
  const [selectedImage, setSelectedImage] = React.useState(0);
  const { isFavorite, toggleFavorite, isInComparison, addToComparison, removeFromComparison } =
    useUserStore();

  const favorite = isFavorite(part.id);
  const inComparison = isInComparison(part.id);

  // Parse JSON fields
  const images = [part.imageUrl, ...parseJSON<string[]>(part.images, [])].filter(Boolean) as string[];
  const specifications = parseJSON<Record<string, string>>(part.specifications, {});
  const certifications = parseJSON<string[]>(part.certifications, []);

  // Get price range
  const prices = part.vendorOffers?.map((o) => o.price) || [];
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;

  // Get average rating
  const averageRating = part.reviews?.length
    ? part.reviews.reduce((sum, r) => sum + r.rating, 0) / part.reviews.length
    : 0;
  const reviewCount = part._count?.reviews || 0;

  const handlePrevImage = () => {
    setSelectedImage((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const handleNextImage = () => {
    setSelectedImage((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Image Gallery */}
      <div className="space-y-4">
        <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
          {images.length > 0 ? (
            <>
              <Image
                src={images[selectedImage]}
                alt={`${part.name} - Image ${selectedImage + 1}`}
                fill
                className="object-contain"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority
              />
              {images.length > 1 && (
                <>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute left-2 top-1/2 -translate-y-1/2"
                    onClick={handlePrevImage}
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={handleNextImage}
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </>
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              No Image Available
            </div>
          )}
        </div>

        {/* Thumbnails */}
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {images.map((image, index) => (
              <button
                key={index}
                onClick={() => setSelectedImage(index)}
                className={cn(
                  'relative h-20 w-20 shrink-0 overflow-hidden rounded-md border-2 transition-colors',
                  selectedImage === index ? 'border-primary' : 'border-transparent'
                )}
                aria-label={`View image ${index + 1}`}
                aria-pressed={selectedImage === index}
              >
                <Image
                  src={image}
                  alt={`Thumbnail ${index + 1}`}
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="space-y-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </li>
            <li>/</li>
            <li>
              <Link href={`/categories/${part.category.slug}`} className="hover:underline">
                {part.category.name}
              </Link>
            </li>
            <li>/</li>
            <li className="text-foreground">{part.name}</li>
          </ol>
        </nav>

        {/* Title & SKU */}
        <div>
          <h1 className="text-2xl font-bold lg:text-3xl">{part.name}</h1>
          <p className="mt-1 text-muted-foreground">SKU: {part.sku}</p>
          {part.manufacturer && (
            <Link
              href={`/manufacturers/${part.manufacturer.slug}`}
              className="mt-1 block text-primary hover:underline"
            >
              {part.manufacturer.name}
            </Link>
          )}
        </div>

        {/* Rating */}
        {reviewCount > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex" aria-label={`${averageRating.toFixed(1)} out of 5 stars`}>
              {getRatingStars(averageRating).map((star, i) => (
                <Star
                  key={i}
                  className={cn(
                    'h-5 w-5',
                    star === 'full' && 'fill-yellow-400 text-yellow-400',
                    star === 'half' && 'fill-yellow-400/50 text-yellow-400',
                    star === 'empty' && 'text-muted-foreground'
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            <span className="font-medium">{averageRating.toFixed(1)}</span>
            <Link href="#reviews" className="text-muted-foreground hover:underline">
              ({reviewCount} reviews)
            </Link>
          </div>
        )}

        {/* Price */}
        <div className="rounded-lg bg-muted p-4">
          {minPrice !== null ? (
            <>
              <div className="text-3xl font-bold text-primary">
                {minPrice === maxPrice
                  ? formatPrice(minPrice)
                  : `${formatPrice(minPrice)} - ${formatPrice(maxPrice!)}`}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Available from {part.vendorOffers?.length || 0} vendor
                {(part.vendorOffers?.length || 0) !== 1 ? 's' : ''}
              </p>
            </>
          ) : (
            <div className="text-lg">Contact for pricing</div>
          )}
        </div>

        {/* Certifications */}
        {certifications.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {certifications.map((cert) => (
              <Badge key={cert} variant="outline">
                <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                {cert}
              </Badge>
            ))}
          </div>
        )}

        {/* Description */}
        {part.shortDescription && (
          <p className="text-muted-foreground">{part.shortDescription}</p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={favorite ? 'secondary' : 'outline'}
                  onClick={() => toggleFavorite(part.id)}
                >
                  <Heart
                    className={cn('mr-2 h-4 w-4', favorite && 'fill-red-500 text-red-500')}
                    aria-hidden="true"
                  />
                  {favorite ? 'Saved' : 'Save'}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {favorite ? 'Remove from favorites' : 'Add to favorites'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={inComparison ? 'secondary' : 'outline'}
                  onClick={() =>
                    inComparison ? removeFromComparison(part.id) : addToComparison(part.id)
                  }
                >
                  <Scale
                    className={cn('mr-2 h-4 w-4', inComparison && 'text-primary')}
                    aria-hidden="true"
                  />
                  {inComparison ? 'In Compare' : 'Compare'}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {inComparison ? 'Remove from comparison' : 'Add to comparison'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Button variant="outline">
            <Bell className="mr-2 h-4 w-4" aria-hidden="true" />
            Set Alert
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              if (navigator.share) {
                navigator.share({
                  title: part.name,
                  text: part.shortDescription || '',
                  url: window.location.href,
                });
              }
            }}
          >
            <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Share
          </Button>
        </div>

        {/* Datasheet */}
        {part.datasheetUrl && (
          <Button variant="link" className="h-auto p-0" asChild>
            <a href={part.datasheetUrl} target="_blank" rel="noopener noreferrer">
              <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
              Download Datasheet
              <ExternalLink className="ml-1 h-3 w-3" aria-hidden="true" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

export function PartSpecifications({ part }: PartDetailProps) {
  const specifications = parseJSON<Record<string, string>>(part.specifications, {});
  const entries = Object.entries(specifications);

  if (entries.length === 0) {
    return <p className="text-muted-foreground">No specifications available.</p>;
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full">
        <tbody>
          {entries.map(([key, value], index) => (
            <tr key={key} className={cn(index % 2 === 0 && 'bg-muted/50')}>
              <th className="px-4 py-3 text-left font-medium">{key}</th>
              <td className="px-4 py-3">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function VendorOffers({ offers }: { offers: VendorOfferWithVendor[] }) {
  if (offers.length === 0) {
    return <p className="text-muted-foreground">No vendor offers available.</p>;
  }

  // Sort by price
  const sortedOffers = [...offers].sort((a, b) => a.price - b.price);

  return (
    <div className="space-y-4">
      {sortedOffers.map((offer) => (
        <Card key={offer.id}>
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold">{offer.vendor.name}</h4>
                {offer.vendor.isVerified && (
                  <Badge variant="success">
                    <Check className="mr-1 h-3 w-3" aria-hidden="true" />
                    Verified
                  </Badge>
                )}
              </div>
              <div className="mt-1 flex items-center gap-4 text-sm text-muted-foreground">
                {offer.vendor.averageRating > 0 && (
                  <div className="flex items-center gap-1">
                    <Star
                      className="h-4 w-4 fill-yellow-400 text-yellow-400"
                      aria-hidden="true"
                    />
                    <span>{offer.vendor.averageRating.toFixed(1)}</span>
                  </div>
                )}
                {offer.estimatedDelivery && <span>{offer.estimatedDelivery}</span>}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xl font-bold">{formatPrice(offer.price)}</div>
                <Badge
                  variant="outline"
                  className={cn('mt-1', getStockStatusColor(offer.stockStatus))}
                >
                  {getStockStatusLabel(offer.stockStatus)}
                </Badge>
              </div>

              <Button asChild>
                <a
                  href={offer.vendor.website || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Offer
                  <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

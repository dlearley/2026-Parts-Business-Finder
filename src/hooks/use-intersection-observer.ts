'use client';

import { useState, useEffect, useRef, RefObject } from 'react';

interface UseIntersectionObserverOptions {
  threshold?: number | number[];
  root?: Element | null;
  rootMargin?: string;
  freezeOnceVisible?: boolean;
}

interface IntersectionResult {
  isIntersecting: boolean;
  entry?: IntersectionObserverEntry;
}

export function useIntersectionObserver<T extends Element>(
  options: UseIntersectionObserverOptions = {}
): [RefObject<T>, IntersectionResult] {
  const {
    threshold = 0,
    root = null,
    rootMargin = '0px',
    freezeOnceVisible = false,
  } = options;

  const ref = useRef<T>(null);
  const [result, setResult] = useState<IntersectionResult>({
    isIntersecting: false,
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Skip if we already intersected and freezeOnceVisible is true
    if (freezeOnceVisible && result.isIntersecting) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setResult({
          isIntersecting: entry.isIntersecting,
          entry,
        });
      },
      {
        threshold,
        root,
        rootMargin,
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [threshold, root, rootMargin, freezeOnceVisible, result.isIntersecting]);

  return [ref, result];
}

// Hook for lazy loading images
export function useLazyImage(src: string): {
  ref: RefObject<HTMLImageElement>;
  isLoaded: boolean;
  currentSrc: string;
} {
  const [ref, { isIntersecting }] = useIntersectionObserver<HTMLImageElement>({
    threshold: 0,
    rootMargin: '50px',
    freezeOnceVisible: true,
  });

  const [isLoaded, setIsLoaded] = useState(false);
  const [currentSrc, setCurrentSrc] = useState('');

  useEffect(() => {
    if (isIntersecting && !currentSrc) {
      const img = new Image();
      img.onload = () => {
        setCurrentSrc(src);
        setIsLoaded(true);
      };
      img.onerror = () => {
        setIsLoaded(true);
      };
      img.src = src;
    }
  }, [isIntersecting, src, currentSrc]);

  return { ref, isLoaded, currentSrc };
}

// Hook for infinite scroll
export function useInfiniteScroll(
  onLoadMore: () => void,
  hasMore: boolean,
  isLoading: boolean
): RefObject<HTMLDivElement> {
  const [ref, { isIntersecting }] = useIntersectionObserver<HTMLDivElement>({
    threshold: 0,
    rootMargin: '100px',
  });

  useEffect(() => {
    if (isIntersecting && hasMore && !isLoading) {
      onLoadMore();
    }
  }, [isIntersecting, hasMore, isLoading, onLoadMore]);

  return ref;
}

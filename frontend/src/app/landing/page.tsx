/**
 * Landing Page für payments.mojo
 *
 * Fokus: Handyzahlung für Gesundheitsdienstleister
 *
 * Flow: Hero → Social Proof → Steps → Pain Points → Features →
 *       Comparison → Pricing → Testimonials → FAQ → CTA → Footer
 */

'use client';

import { lazy, Suspense, useEffect, useState, useRef, useCallback, memo } from 'react';
import { useRouter } from 'next/navigation';
import { LandingNavigation } from '@/components/landing/LandingNavigation';
import { SkipLinks } from '@/components/landing/SkipLinks';
import { StructuredData } from '@/components/landing/StructuredData';
import { SectionSkeleton } from '@/components/landing/sections/SectionSkeleton';

// Above-the-fold: Sofort laden für schnellen First Paint
import { HeroSection } from '@/components/landing/sections/HeroSection';
import { SocialProofBar } from '@/components/landing/sections/SocialProofBar';

// Below-the-fold: Lazy loading für bessere TTI
const StepsSection = lazy(() => import('@/components/landing/sections/StepsSection').then(m => ({ default: m.StepsSection })));
const PainPointsSection = lazy(() => import('@/components/landing/sections/PainPointsSection').then(m => ({ default: m.PainPointsSection })));
const FeaturesSection = lazy(() => import('@/components/landing/sections/FeaturesSection').then(m => ({ default: m.FeaturesSection })));
const ComparisonSection = lazy(() => import('@/components/landing/sections/ComparisonSection').then(m => ({ default: m.ComparisonSection })));
const PricingSection = lazy(() => import('@/components/landing/sections/PricingSection').then(m => ({ default: m.PricingSection })));
const TestimonialsSection = lazy(() => import('@/components/landing/sections/TestimonialsSection').then(m => ({ default: m.TestimonialsSection })));
const FAQSection = lazy(() => import('@/components/landing/sections/FAQSection').then(m => ({ default: m.FAQSection })));
const CTASection = lazy(() => import('@/components/landing/sections/CTASection').then(m => ({ default: m.CTASection })));
const FooterSection = lazy(() => import('@/components/landing/sections/FooterSection').then(m => ({ default: m.FooterSection })));

// Intersection Observer Hook für Lazy Loading
function useIntersectionObserver(rootMargin = '200px') {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rootMargin]);

  return { ref, isIntersecting };
}

// Lazy Section Wrapper mit Intersection Observer
const LazyLoadSection = memo(({
  children,
  fallbackHeight = '400px'
}: {
  children: React.ReactNode;
  fallbackHeight?: string;
}) => {
  const { ref, isIntersecting } = useIntersectionObserver();

  return (
    <div ref={ref} style={{ minHeight: isIntersecting ? 'auto' : fallbackHeight }}>
      {isIntersecting ? (
        <Suspense fallback={<SectionSkeleton />}>
          {children}
        </Suspense>
      ) : (
        <SectionSkeleton />
      )}
    </div>
  );
});
LazyLoadSection.displayName = 'LazyLoadSection';

export default function LandingPage() {
  const router = useRouter();

  // CTA Handler - direkt zur Sign-Up (Onboarding startet nach Auth)
  const handleCTAClick = useCallback((e?: React.MouseEvent) => {
    e?.preventDefault();
    router.push('/sign-up');
  }, [router]);

  return (
    <>
      <StructuredData />
      <SkipLinks />

      <div className="min-h-screen bg-background text-foreground">
        {/* Subtle Background Pattern */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full bg-primary/5 blur-3xl" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-emerald-500/5 blur-3xl" />
        </div>

        {/* Navigation */}
        <nav id="navigation" aria-label="Hauptnavigation">
          <LandingNavigation />
        </nav>

        {/* Main Content */}
        <main id="main-content">
          {/* ABOVE THE FOLD */}
          <HeroSection onCTAClick={handleCTAClick} />
          <SocialProofBar />

          {/* BELOW THE FOLD - Lazy Loaded */}
          <LazyLoadSection fallbackHeight="600px">
            <StepsSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="300px">
            <PainPointsSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="400px">
            <FeaturesSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="700px">
            <ComparisonSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="500px">
            <PricingSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="400px">
            <TestimonialsSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="500px">
            <FAQSection />
          </LazyLoadSection>

          <LazyLoadSection fallbackHeight="300px">
            <CTASection />
          </LazyLoadSection>
        </main>

        {/* Footer */}
        <LazyLoadSection fallbackHeight="300px">
          <FooterSection />
        </LazyLoadSection>
      </div>
    </>
  );
}

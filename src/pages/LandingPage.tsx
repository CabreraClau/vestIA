import { HeroSection } from '@/features/landing/components/HeroSection';
import { ProblemSection } from '@/features/landing/components/ProblemSection';
import { HowItWorksSection } from '@/features/landing/components/HowItWorksSection';
import { BenefitsSection } from '@/features/landing/components/BenefitsSection';
import { LandingCTA } from '@/features/landing/components/LandingCTA';

export function LandingPage() {
  return (
    <main>
      <HeroSection />
      <ProblemSection />
      <HowItWorksSection />
      <BenefitsSection />
      <LandingCTA />
    </main>
  );
}

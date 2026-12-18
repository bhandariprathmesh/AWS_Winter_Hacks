import AboutSection from '../components/home/AboutSection';
import CropsSection from '../components/home/CropsSection';
import FeatureHighlightBar from '../components/home/FeatureHighlightBar';
import HeroSection from '../components/home/HeroSection';
import PromoBanner from '../components/home/PromoBanner';
import TemperatureTrendSection from '../components/home/TemperatureTrendSection';
import TrustedByStrip from '../components/home/TrustedByStrip';

export default function LandingPage() {
  return (
    <div className="bg-cream-100 pb-14 text-agri-900">
      <HeroSection />
      <TrustedByStrip />
      <AboutSection />
      <FeatureHighlightBar />
      <TemperatureTrendSection />
      <CropsSection />
      <PromoBanner />
    </div>
  );
}

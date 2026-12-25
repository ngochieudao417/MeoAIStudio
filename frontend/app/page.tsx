import HomeScenes from '@/components/home/HomeScenes';
import Process from '@/components/home/Process';
import Features from '@/components/home/Features';
import FinalCta from '@/components/home/FinalCta';
import SiteFooter from '@/components/SiteFooter/SiteFooter';
import './page.css';

export default function HomePage() {
  return (
    <>
      <HomeScenes />
      <div className="after">
        <Process />
        <Features />
        <FinalCta />
        <SiteFooter />
      </div>
    </>
  );
}

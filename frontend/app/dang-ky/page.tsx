import GlowBackground from '@/components/GlowBackground/GlowBackground';
import Navbar from '@/components/Navbar/Navbar';
import AuthView from '@/components/auth/AuthView';

export default function DangKyPage() {
  return (
    <>
      <GlowBackground scrolling={false} />
      <Navbar ctaOn />
      <AuthView mode="register" />
    </>
  );
}

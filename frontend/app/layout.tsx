import type { Metadata } from 'next';
import { Inter_Tight } from 'next/font/google';
import './globals.css';
import './dark.css';

const interTight = Inter_Tight({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-inter-tight',
});

export const metadata: Metadata = {
  title: 'ClipSyncAI – Biến video viral thành video của bạn',
  description:
    'Dán một liên kết, ClipSyncAI tự làm sạch, dịch, lồng tiếng và dựng video sẵn sàng đăng. Chạy ngay trên máy bạn.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={interTight.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('clipsyncai_theme');var t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

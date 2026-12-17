import type { Metadata } from 'next';
import {
  IBM_Plex_Mono,
  Plus_Jakarta_Sans,
  Public_Sans,
} from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Material Cutlist Optimizer',
  description:
    'Kalkulator optimasi pola potong material lembaran 2D Guillotine Bin-Packing berbasis browser dengan presisi milimeter, kerf, dan edge trim.',
  openGraph: {
    title: 'Material Cutlist Optimizer',
    description:
      'Kalkulator optimasi pola potong material lembaran 2D Guillotine Bin-Packing berbasis browser dengan presisi milimeter, kerf, dan edge trim.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Material Cutlist Optimizer',
    description:
      'Kalkulator optimasi pola potong material lembaran 2D Guillotine Bin-Packing berbasis browser dengan presisi milimeter, kerf, dan edge trim.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${publicSans.variable} ${ibmPlexMono.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Weather Report - Real-Time Weather & Air Quality Telemetry',
  description: 'High-craft real-time weather and air quality monitoring application powered by Open-Meteo with dynamic atmospheric visuals and interactive telemetry.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-[#0f172a] text-slate-100 font-sans min-h-screen selection:bg-sky-500 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}

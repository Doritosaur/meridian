import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const jetbrainsMono = localFont({
    src: [
        { path: '../assets/fonts/JetBrainsMono-Regular.ttf', weight: '400' },
        { path: '../assets/fonts/JetBrainsMono-Medium.ttf', weight: '500' },
        { path: '../assets/fonts/JetBrainsMono-Bold.ttf', weight: '700' },
    ],
    variable: '--font-jetbrains-mono',
    display: 'swap',
});

export const metadata: Metadata = {
    title: 'Meridian',
    description: 'Real-time prediction-market monitor and signal terminal',
    icons: { icon: '/logo.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={`dark ${jetbrainsMono.variable}`}>
            <body>{children}</body>
        </html>
    );
}

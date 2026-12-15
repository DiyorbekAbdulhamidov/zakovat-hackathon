import './globals.css';

export const metadata = {
  title: 'CaseCraft — 3D sud zali',
  description: "Yuridik talabalar uchun sud majlisi trenajyori: to'qima o'quv ishi, brauzerdagi 3D zal."
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#121110' };

export default function RootLayout({ children }) {
  return (
    <html lang="uz">
      <body>{children}</body>
    </html>
  );
}

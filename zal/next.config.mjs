/** @type {import("next").NextConfig} */
// COOP/COEP: sahifa "cross-origin isolated" bo'ladi — brauzerdagi ovoz modeli bir nechta oqimda (tezroq) ishlaydi.
// Barcha resurslar o'z domenimizdan yuklanadi, shuning uchun require-corp hech narsani to'smaydi.
const isolate = [
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' }
];
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() { return [{ source: '/:path*', headers: isolate }]; }
};
export default nextConfig;

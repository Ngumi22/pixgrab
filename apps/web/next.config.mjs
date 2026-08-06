/** @type {import('next').NextConfig} */
const nextConfig = {
  // No native packages to externalize anymore — sharp and archiver
  // live in apps/scraper (Railway), not in this Next.js app (Vercel).
};

export default nextConfig;

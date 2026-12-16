import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // output: "export",
  trailingSlash: true,
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: true },
      { source: "/careers", destination: "/", permanent: true },
      { source: "/careers/:path*", destination: "/", permanent: true },
      { source: "/Express", destination: "/best-tea-franchise-india/", permanent: true },
      { source: "/stores", destination: "/locations/", permanent: true },
      { source: "/blog", destination: "/post/", permanent: true },
      { source: "/blog/:path*", destination: "/post/:path*/", permanent: true },
      { source: "/ourcentres", destination: "/locations/", permanent: true },
      { source: "/ourcentres/stores", destination: "/locations/", permanent: true },
      { source: "/ourcentres/:path*", destination: "/locations/:path*/", permanent: true },
      { source: "/franchise-opportunities", destination: "/franchise/", permanent: true },
      { source: "/franchise-opportunities/:slug", destination: "/franchise/:slug/", permanent: true },
      { source: "/franchise/Banglore", destination: "/franchise/Bengaluru/", permanent: true },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cafe-blueprint-magic.lovable.app",
        pathname: "/assets/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;

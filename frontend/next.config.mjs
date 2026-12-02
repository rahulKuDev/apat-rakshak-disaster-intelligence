const isMobile = process.env.BUILD_TARGET === "mobile";

/** @type {import('next').NextConfig} */
const nextConfig = isMobile
  ? { output: "export", images: { unoptimized: true }, trailingSlash: true } // static bundle for Capacitor (no rewrites)
  : {
      // Production mode - no standalone output to avoid symlink issues on Windows
      // Docker will run with the full node_modules copied
      images: { unoptimized: true },
      async rewrites() {
        return [
          {
            source: "/backend-api/:path*",
            destination: `${process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000"}/api/v1/:path*`,
          },
        ];
      },
    };

export default nextConfig;

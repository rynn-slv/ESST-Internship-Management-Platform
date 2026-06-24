import type { NextConfig } from "next";
import WebpackObfuscator from "webpack-obfuscator";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  compress: true,
  
  poweredByHeader: false,

  productionBrowserSourceMaps: false,
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns", "sonner", "lucide-react"],
  },

  
  serverExternalPackages: ["pdfkit"],
  webpack(config, { dev, isServer }) {
    if (process.env.OBFUSCATE === "true" && !dev && !isServer) {
      config.plugins.push(
        new WebpackObfuscator(
          {
            compact: true,
            // --- control flow ---
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 0.75,
            // --- dead-code noise ---
            deadCodeInjection: true,
            deadCodeInjectionThreshold: 0.3,
            // --- string protection (encode + wrap + shuffle the string table) ---
            stringArray: true,
            stringArrayThreshold: 1,
            stringArrayEncoding: ["base64"],
            stringArrayRotate: true,
            stringArrayShuffle: true,
            stringArrayIndexShift: true,
            stringArrayWrappersCount: 2,
            stringArrayWrappersChainedCalls: true,
            stringArrayWrappersType: "function",
            stringArrayWrappersParametersMaxCount: 4,
            splitStrings: true,
            splitStringsChunkLength: 5,
            // --- numeric / structural noise ---
            numbersToExpressions: true,
            simplify: true,
            identifierNamesGenerator: "hexadecimal",
            // --- intentionally OFF: these break React/Next/Tailwind runtime ---
            renameGlobals: false,
            transformObjectKeys: false,
            selfDefending: false,
            debugProtection: false,
            disableConsoleOutput: false,
            unicodeEscapeSequence: false,
          },
          ["**/webpack-*.js", "**/framework-*.js", "**/main-*.js", "**/polyfills-*.js", "**/*.hot-update.js"]
        )
      );
    }
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },

  
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

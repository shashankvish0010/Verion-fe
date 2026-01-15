/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost'],
  },
  webpack: (config, { isServer }) => {
    // Fallbacks for client-side builds (needed for PDF.js and @react-pdf-viewer)
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        stream: false,
        util: false,
        canvas: false,
      };
    }

    // Exclude @react-pdf-viewer packages from server-side bundle
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push('@react-pdf-viewer/core');
      config.externals.push('@react-pdf-viewer/default-layout');
      config.externals.push('@react-pdf-viewer/search');
      config.externals.push('@react-pdf-viewer/highlight');
    }

    return config;
  },
}

module.exports = nextConfig 
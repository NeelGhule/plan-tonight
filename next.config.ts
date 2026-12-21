import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating dev badge so it doesn't appear in the demo recording.
  devIndicators: false,
  serverExternalPackages: ["@modelcontextprotocol/sdk"],
};

export default nextConfig;

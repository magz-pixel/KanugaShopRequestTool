import path from "path";
import { fileURLToPath } from "url";
import type { NextConfig } from "next";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Prefer this app as the tracing root when another lockfile exists higher in the tree.
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;

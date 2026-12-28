import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 部署到 GitHub Pages：全部頁面預先產生為靜態檔案，輸出到 out/
  output: "export",
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

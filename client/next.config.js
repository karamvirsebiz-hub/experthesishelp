const isDevelopment = process.env.NODE_ENV === "development";
const apiProxyUrl = (process.env.API_PROXY_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

module.exports = {
  distDir: isDevelopment ? ".next-dev" : ".next",
  async rewrites() {
    return [
      {
        source: "/gateway/:path*",
        destination: `${apiProxyUrl}/:path*`,
      },
    ];
  },
};

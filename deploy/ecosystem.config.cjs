const path = require("node:path");

const root = path.resolve(__dirname, "..");
const frontendEnv = {
  NODE_ENV: "production",
  API_PROXY_URL: "http://127.0.0.1:5000",
  NEXT_PUBLIC_API_URL: "/gateway",
};

module.exports = {
  apps: [
    {
      name: "scholaredge-api",
      cwd: path.join(root, "server"),
      script: "src/server.js",
      env_production: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        PORT: "5000",
      },
    },
    {
      name: "scholaredge-client",
      cwd: path.join(root, "client"),
      script: "node_modules/next/dist/bin/next",
      args: "start --hostname 127.0.0.1 --port 3000",
      env_production: {
        ...frontendEnv,
        ADMIN_APP_URL: "https://expertthesishelpadmin.com",
      },
    },
    {
      name: "scholaredge-admin",
      cwd: path.join(root, "admin"),
      script: "node_modules/next/dist/bin/next",
      args: "start --hostname 127.0.0.1 --port 3001",
      env_production: frontendEnv,
    },
  ],
};

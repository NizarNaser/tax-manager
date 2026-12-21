import { defineConfig } from "vitest/config";

// Integration tests use a dedicated MySQL database (see README, "Tests").
// Defaults match the docker command in the README.
const env = {
  DB_HOST: process.env.TEST_DB_HOST || "127.0.0.1",
  DB_PORT: process.env.TEST_DB_PORT || "3399",
  DB_NAME: process.env.TEST_DB_NAME || "tax_manager_test",
  DB_USER: process.env.TEST_DB_USER || "root",
  DB_PASSWORD: process.env.TEST_DB_PASSWORD ?? "testroot",
  NEXTAUTH_SECRET: "test-secret",
  NEXTAUTH_URL: "http://localhost:3000",
  UPLOADS_DIR: "/tmp/taxmanager-test-uploads",
};

export default defineConfig({
  test: {
    environment: "node",
    env,
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});

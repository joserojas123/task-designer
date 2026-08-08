/** @type {import('next').NextConfig} */
const nextConfig = {
  // @task-designer/shared is a TS-source workspace package; let Next compile it.
  transpilePackages: ["@task-designer/shared"],
};

export default nextConfig;

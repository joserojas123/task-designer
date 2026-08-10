/** @type {import('next').NextConfig} */
const nextConfig = {
  // @task-designer/shared is a TS-source workspace package; let Next compile it.
  transpilePackages: ["@task-designer/shared"],
  // Static export so Electron can load the built app straight from disk (file://),
  // no Node server bundled inside the desktop app.
  output: "export",
};

export default nextConfig;

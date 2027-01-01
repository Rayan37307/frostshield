/** @type {import('next').NextConfig} */
// Static files only: FrostShield has no server, so nothing can collect patient data.
const nextConfig = { output: 'export', trailingSlash: true };
export default nextConfig;

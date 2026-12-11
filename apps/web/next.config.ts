import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  transpilePackages: ["@dineflow/shared"],
  reactStrictMode: true,
  // Browser requests stay first-party on Render; the API remains the authorization authority.
  async rewrites(){
    const upstream=new URL(process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000");
    if(!["http:","https:"].includes(upstream.protocol)||upstream.username||upstream.password)throw new Error("Invalid API origin");
    return [{source:"/api/:path*",destination:upstream.origin+"/api/:path*"}];
  }
};
export default nextConfig;

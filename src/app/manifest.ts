import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "LOEME Tools", short_name: "LOEME Tools", description: "Free cost calculators and customer-ready quote tools from LOEME.", start_url: "/", display: "standalone", background_color: "#f7f9f7", theme_color: "#16a34a", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}

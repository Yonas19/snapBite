import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GoodAgain",
    short_name: "GoodAgain",
    description: "Discover fresh, discounted surplus food and groceries near you.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffbf4",
    theme_color: "#16794c",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}

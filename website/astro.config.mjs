// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import remarkSmartypants from "remark-smartypants";

export default defineConfig({
  site: "https://www.llmsunplugged.org",
  integrations: [mdx(), svelte(), sitemap()],
  markdown: {
    remarkPlugins: [remarkSmartypants],
  },
  vite: {
    css: {
      transformer: "lightningcss",
    },
  },
  fonts: [
    {
      name: "Public Sans",
      cssVariable: "--font-public-sans",
      provider: fontProviders.google(),
    },
  ],
});

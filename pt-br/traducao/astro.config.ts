import {defineConfig} from "astro/config";
import svelte from "@astrojs/svelte";
import universityTheme from "astro-theme-university";
export default defineConfig({
 site:"https://llms-unplugged-brasil.onrender.com",trailingSlash:"always",compressHTML:true,
 integrations:[svelte(),universityTheme({name:"LLMs Unplugged",brandCss:"/src/styles/anu.css",fonts:false,checkA11y:false})]
});

import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isProd = mode === "production";

  return {
    build: {
      target: "es2020",
      manifest: true,
      minify: isProd ? "terser" : false,
      sourcemap: false,
      assetsInlineLimit: 0,
      rollupOptions: {
        output: {
          entryFileNames: "assets/[name].[hash].js",
          chunkFileNames: "assets/[name].[hash].js",
          assetFileNames: "assets/[name].[hash].[ext]",
          manualChunks: {
            vendor: ["react", "react-dom"],
            ui: ["@mui/material", "@emotion/react"],
            utils: ["lodash", "date-fns"]
          }
        }
      }
    },
    server: {
      strictPort: true
    }
  };
});

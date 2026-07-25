import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        // Semantic dark-theme tokens (mapped to CSS variables in globals.css)
        app: "var(--bg)",
        surface: "var(--surface)",
        panel: "var(--surface-2)",
        panel2: "var(--surface-3)",
        line: "var(--border)",
        line2: "var(--border-strong)",
        ink: "var(--text)",
        muted: "var(--text-muted)",
        faint: "var(--text-faint)",
        accent: {
          DEFAULT: "var(--accent)",
          strong: "var(--accent-strong)",
          contrast: "var(--accent-contrast)",
        },
        danger: "var(--danger)",
        warn: "var(--warn)",
      },
      borderRadius: {
        xl: "14px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.35), 0 4px 16px rgba(0,0,0,0.20)",
        pop: "0 8px 30px rgba(0,0,0,0.45)",
      },
    },
  },
  plugins: [],
};

export default config;

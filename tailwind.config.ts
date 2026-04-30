import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          300: "#fdba74",
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
          800: "#9a3412",
          900: "#7c2d12",
        },
      },
      keyframes: {
        pulseRing: {
          "0%": { boxShadow: "0 0 0 0 rgba(249, 115, 22, 0.6)" },
          "100%": { boxShadow: "0 0 0 16px rgba(249, 115, 22, 0)" },
        },
      },
      animation: {
        "pulse-ring": "pulseRing 1.5s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

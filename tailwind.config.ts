import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        osmos: {
          navy: "#00246A",
          navy2: "#0C3585",
          noche: "#001B52",
          teal: "#0093A5",
          tealdark: "#005A66",
          yellow: "#D3D200",
          ink: "#1B2A4A",
          muted: "#4A5A7E",
          line: "#DDE3EE",
          soft: "#EDF0F5",
          bg: "#F3F5F9",
          hover: "#E6EEF9",
        },
      },
      boxShadow: {
        tarjeta: "0 1px 2px rgba(0,36,106,0.05), 0 1px 8px rgba(0,36,106,0.03)",
        flotante: "0 12px 40px rgba(0,27,82,0.22)",
      },
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        display: ["Michroma", "Barlow", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;

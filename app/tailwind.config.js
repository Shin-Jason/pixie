/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#fdfbf6",
          100: "#faf6ec",
          200: "#f3ecdc",
          300: "#e8dec6",
        },
        ink: {
          900: "#1a2421",
          800: "#2d3a36",
          700: "#475450",
          500: "#7a857f",
          400: "#a3aca7",
        },
        moss: {
          50: "#eaf2ec",
          100: "#cfe0d2",
          200: "#9cc1a3",
          400: "#4a7a59",
          500: "#345f44",
          600: "#284c36",
          700: "#1f3b2a",
          800: "#162a1f",
        },
        clay: {
          50: "#fdf3ee",
          100: "#fbe4d8",
          300: "#f0a98c",
          500: "#e26b48",
          600: "#c95630",
          700: "#a14523",
        },
        sand: {
          200: "#ece4d3",
          300: "#dcd1b8",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        sans: ['"Inter"', "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(26, 36, 33, 0.04), 0 4px 16px rgba(26, 36, 33, 0.06)",
        card: "0 1px 0 rgba(26, 36, 33, 0.04), 0 8px 28px -12px rgba(26, 36, 33, 0.18)",
        nav: "0 8px 32px -8px rgba(26, 36, 33, 0.18), 0 2px 8px rgba(26, 36, 33, 0.06)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
    },
  },
  plugins: [],
};

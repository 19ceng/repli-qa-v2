/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Space Grotesk", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: {
          950: "#07080c",
          900: "#0c0e14",
          850: "#11141c",
          800: "#171b26",
          700: "#232838",
          600: "#353c52",
          400: "#7c86a2",
          300: "#a9b1c7",
          100: "#e8ecf6",
        },
        lime: { 400: "#c4ff4d", 500: "#a8f03a" },
        zap: { 400: "#5ee7ff" },
        hot: { 400: "#ff5fa2" },
      },
      keyframes: {
        blink: { "0%,49%": { opacity: "1" }, "50%,100%": { opacity: "0" } },
        scan: { "0%": { transform: "translateY(-100%)" }, "100%": { transform: "translateY(100%)" } },
        flow: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(400%)" } },
        rise: {
          "0%": { transform: "translateY(14px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        pop: {
          "0%": { transform: "scale(.96)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        blink: "blink 1s steps(1) infinite",
        scan: "scan 1.6s linear infinite",
        rise: "rise .7s cubic-bezier(.2,.8,.2,1) both",
        pop: "pop .35s cubic-bezier(.2,.9,.3,1.2) both",
      },
    },
  },
  plugins: [],
};

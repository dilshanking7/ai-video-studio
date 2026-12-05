/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./remotion/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#09090B",
        ash: "#111114",
        glass: "rgba(255,255,255,0.04)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 60px -15px rgba(245,158,11,0.35)",
        "glow-lg": "0 0 120px -20px rgba(245,158,11,0.25)",
      },
      keyframes: {
        "float-slow": { "0%,100%": { transform: "translateY(0) scale(1)" }, "50%": { transform: "translateY(-14px) scale(1.04)" } },
        "pulse-glow": { "0%,100%": { opacity: "0.45", transform: "scale(1)" }, "50%": { opacity: "0.9", transform: "scale(1.06)" } },
        "slide-up": { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        "float-slow": "float-slow 9s ease-in-out infinite",
        "pulse-glow": "pulse-glow 6s ease-in-out infinite",
        "slide-up": "slide-up 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};
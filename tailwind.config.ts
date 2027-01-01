import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#17231f", muted: "#738078", line: "#e7ebe7", canvas: "#f5f7f4", forest: "#174d3b", lime: "#c8ed77" }, boxShadow: { panel: "0 12px 34px rgba(25,45,35,.055)" } } },
  plugins: []
};
export default config;
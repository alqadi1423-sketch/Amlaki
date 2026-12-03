const { themeColors } = require("./theme.config");
const plugin = require("tailwindcss/plugin");

const tailwindColors = Object.fromEntries(
  Object.entries(themeColors).map(([name, swatch]) => [
    name,
    {
      DEFAULT: `var(--color-${name})`,
      light: swatch.light,
      dark: swatch.dark,
    },
  ]),
);

/** Design tokens used by components/ui (react-native-reusables). */
const amlakiTokens = {
  background: "#F5F6F2",
  foreground: "#182F2C",
  card: { DEFAULT: "#FFFFFF", foreground: "#182F2C" },
  popover: { DEFAULT: "#FFFFFF", foreground: "#182F2C" },
  primary: { DEFAULT: "#123F3C", foreground: "#FFFFFF" },
  secondary: { DEFAULT: "#EBF1E8", foreground: "#123F3C" },
  muted: { DEFAULT: "#F0F2EE", foreground: "#7A8580" },
  accent: { DEFAULT: "#EAF5E8", foreground: "#123F3C" },
  destructive: { DEFAULT: "#B42318", foreground: "#FFFFFF" },
  warning: { DEFAULT: "#FFF5DF", foreground: "#9A6925" },
  danger: { DEFAULT: "#FAEEEA", foreground: "#BB5E4A" },
  mint: "#BDE6C4",
  border: "#E6EAE4",
  input: "#E6EAE4",
  ring: "#123F3C",
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  // Scan all component and app files for Tailwind classes
  content: ["./app/**/*.{js,ts,tsx}", "./components/**/*.{js,ts,tsx}", "./lib/**/*.{js,ts,tsx}", "./hooks/**/*.{js,ts,tsx}"],

  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // Template tokens, overridden by the react-native-reusables tokens in
      // Amlaki's palette (light only, like the rest of the app).
      colors: {
        ...tailwindColors,
        ...amlakiTokens,
      },
      fontFamily: {
        cairo: ["Cairo"],
        "cairo-semibold": ["CairoSemiBold"],
        "cairo-bold": ["CairoBold"],
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      addVariant("light", ':root:not([data-theme="dark"]) &');
      addVariant("dark", ':root[data-theme="dark"] &');
    }),
  ],
};

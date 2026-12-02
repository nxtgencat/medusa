const path = require("path")

/**
 * Tailwind 3 config for the Srishti Artlier storefront.
 *
 * The palette and shape tokens mirror `src/styles/tokens.css`, which is the
 * single source of truth for the CSS variables. Tailwind names exist so markup
 * can use `bg-kumkum-500` instead of arbitrary values.
 */
module.exports = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx}",
    "./src/pages/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
    "./src/modules/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        landing: "var(--color-landing)",
        pearl: "var(--color-pearl)",
        sandal: {
          50: "var(--color-sandal-50)",
          100: "var(--color-sandal-100)",
          200: "var(--color-sandal-200)",
          300: "var(--color-sandal-300)",
        },
        clay: {
          600: "var(--color-clay-600)",
          800: "var(--color-clay-800)",
        },
        kumkum: {
          500: "var(--color-kumkum-500)",
          700: "var(--color-kumkum-700)",
        },
        saffron: { 500: "var(--color-saffron-500)" },
        ember: { 400: "var(--color-ember-400)" },
        gold: {
          300: "var(--color-gold-300)",
          500: "var(--color-gold-500)",
          700: "var(--color-gold-700)",
        },
        tulsi: { 700: "var(--color-tulsi-700)" },
        velvet: {
          base: "var(--color-velvet-base)",
          vein: "var(--color-velvet-vein)",
          shadow: "var(--color-velvet-shadow)",
          deep: "var(--color-velvet-deep)",
          lift: "var(--color-velvet-lift)",
          glow: "var(--color-velvet-glow)",
          ink: "var(--color-velvet-ink)",
        },
        hairline: {
          light: "var(--color-hairline-light)",
          dark: "var(--color-hairline-dark)",
        },
        /* Legacy aliases the starter markup uses; on light, "bone" is dark text. */
        bone: {
          DEFAULT: "var(--color-clay-800)",
          muted: "var(--color-clay-600)",
        },
        ink: {
          950: "var(--color-landing)",
          900: "var(--color-sandal-50)",
          800: "var(--color-landing)",
          700: "var(--color-sandal-100)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        deva: ["var(--font-deva)", "serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        none: "0px",
        soft: "2px",
        base: "4px",
        rounded: "8px",
        large: "16px",
        circle: "9999px",
        card: "16px",
        inner: "8px",
        ctl: "10px",
        pill: "999px",
      },
      boxShadow: {
        lit: "var(--shadow-lit)",
        "lit-hover": "var(--shadow-lit-hover)",
        sandal: "var(--shadow-sandal)",
        deep: "var(--shadow-deep)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.2, 0, 0, 1)",
        sanctum: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      maxWidth: {
        "8xl": "100rem",
        page: "87.5rem",
      },
      screens: {
        "2xsmall": "320px",
        xsmall: "512px",
        small: "1024px",
        medium: "1280px",
        large: "1440px",
        xlarge: "1680px",
        "2xlarge": "1920px",
      },
      keyframes: {
        ring: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "accordion-slide-up": {
          "0%": {
            height: "var(--radix-accordion-content-height)",
            opacity: "1",
          },
          "100%": { height: "0", opacity: "0" },
        },
        "accordion-slide-down": {
          "0%": { "min-height": "0", "max-height": "0", opacity: "0" },
          "100%": {
            "min-height": "var(--radix-accordion-content-height)",
            "max-height": "none",
            opacity: "1",
          },
        },
        enter: {
          "0%": { transform: "scale(0.9)", opacity: 0 },
          "100%": { transform: "scale(1)", opacity: 1 },
        },
        leave: {
          "0%": { transform: "scale(1)", opacity: 1 },
          "100%": { transform: "scale(0.9)", opacity: 0 },
        },
      },
      animation: {
        ring: "ring 2.2s cubic-bezier(0.5, 0, 0.5, 1) infinite",
        "accordion-open":
          "accordion-slide-down 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards",
        "accordion-close":
          "accordion-slide-up 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards",
        enter: "enter 200ms ease-out",
        leave: "leave 150ms ease-in forwards",
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#2D595D',          // Exact deep spruce / teal from user image
          tealDark: '#1E3E41',      // Deep forest teal for borders and contrasts
          tealLight: '#3D7479',     // Lighter teal accent
          tealSurface: '#254A4E',   // Card surface teal
          tealMuted: '#204347',     // Dark muted teal
          sand: '#F3EDE6',          // Exact warm linen / sand from user image
          sandLight: '#FAF6F0',     // Light cream card surface
          sandMuted: '#E5DDD3',     // Muted sand border / divider
          sandDark: '#C9BDB0',      // Deep sand for subtle borders
        },
        clinical: {
          dark: '#1E3E41',
          surface: '#2D595D',
          border: '#3D7479',
          subtle: '#64748b',
          text: '#F3EDE6',
          muted: '#94a3b8',
        },
        risk: {
          low: '#10b981',       // emerald-500
          lowBg: '#064e3b',     // emerald-900/40
          medium: '#f59e0b',    // amber-500
          mediumBg: '#78350f',  // amber-900/40
          high: '#ef4444',      // rose-500
          highBg: '#7f1d1d',    // rose-900/40
        }
      },
    },
  },
  plugins: [],
}

"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * Light by default; the sun/moon button beside Fit switches to dark, and the
 * choice is remembered on that device. The device's own setting is not used.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  )
}

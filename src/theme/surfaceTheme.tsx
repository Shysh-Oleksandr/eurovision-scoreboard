'use client';
import React, { createContext, useContext } from 'react';

/**
 * The `data-theme` an open modal draws itself in, when it isn't the app's
 * theme (the theme editor wears the theme being edited, `custom-preview`).
 * Menus, selects, tooltips and modals opened from inside are portaled to
 * `<body>`, outside the element with the attribute, so CSS alone would give
 * them the app's theme. Context follows the React tree through portals:
 * `Modal` provides its theme and they put it on their own box.
 */
const SurfaceThemeContext = createContext<string | undefined>(undefined);

export const SurfaceThemeProvider: React.FC<{
  dataTheme: string | undefined;
  children: React.ReactNode;
}> = ({ dataTheme, children }) => (
  <SurfaceThemeContext.Provider value={dataTheme}>
    {children}
  </SurfaceThemeContext.Provider>
);

/** For the `data-theme` of a portaled box; undefined is the app's theme. */
export const useSurfaceTheme = (): string | undefined =>
  useContext(SurfaceThemeContext);

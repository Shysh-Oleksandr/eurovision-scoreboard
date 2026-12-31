import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Color Picker Lab',
  robots: { index: false, follow: false },
};

/**
 * Dev-only: the colour picker alone, with real values from saved themes. The
 * import sits in a branch that is constant-false in production builds, so it
 * is compiled out there and the route 404s.
 */
export default async function ColorPickerLabPage() {
  if (process.env.NODE_ENV === 'development') {
    const { default: ColorPickerLab } = await import(
      '@/components/common/colorPicker/ColorPickerLab'
    );

    return <ColorPickerLab />;
  }

  notFound();
}

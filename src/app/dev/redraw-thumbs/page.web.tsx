import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Redraw thumbnails',
  robots: { index: false, follow: false },
};

/**
 * Dev-only: draws a design as its thumbnail for `yarn graphics:redraw-thumbs`
 * (docs/graphics-studio.md §9). The import sits in a branch that is
 * constant-false in production builds, so the route 404s there.
 */
export default async function RedrawThumbsPage() {
  if (process.env.NODE_ENV === 'development') {
    const { default: RedrawThumbs } = await import(
      '@/components/dev/redraw-thumbs/RedrawThumbs'
    );

    return <RedrawThumbs />;
  }

  notFound();
}

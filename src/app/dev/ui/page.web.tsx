import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'UI parts',
  robots: { index: false, follow: false },
};

/**
 * Dev-only: every shared part in every state, in any theme (DESIGN.md). Look
 * here before making a control or a dialog. The import sits in a branch that
 * is constant-false in production builds, so it is compiled out there and
 * the route 404s.
 */
export default async function UiPartsPage() {
  if (process.env.NODE_ENV === 'development') {
    const { default: UiParts } = await import('@/components/dev/ui/UiParts');

    return <UiParts />;
  }

  notFound();
}

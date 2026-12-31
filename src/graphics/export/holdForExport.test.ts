import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import { holdForExport } from './exportNode';

describe('holdForExport', () => {
  it('stays on when the preview redraws, and leaves its new scale alone', () => {
    const node = document.createElement('div');

    node.style.transform = 'scale(0.4)';
    const release = holdForExport(node, 680, 1420);

    // React writes the new scale halfway through the capture.
    node.style.transform = 'scale(0.6)';
    expect(node.hasAttribute('data-exporting')).toBe(true);
    expect(node.style.getPropertyValue('--export-w')).toBe('680px');
    expect(node.style.getPropertyValue('--export-h')).toBe('1420px');

    release();
    expect(node.hasAttribute('data-exporting')).toBe(false);
    expect(node.getAttribute('style')).not.toContain('--export');
    expect(node.style.transform).toBe('scale(0.6)');
  });

  it('has its rule, over the preview’s inline styles', () => {
    const css = fs.readFileSync('src/styles.css', 'utf8');
    const rule = /\[data-exporting\] \{([^}]*)\}/.exec(css)?.[1];

    expect(rule).toContain('width: var(--export-w) !important');
    expect(rule).toContain('height: var(--export-h) !important');
    expect(rule).toContain('transform: none !important');
  });
});

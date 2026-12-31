import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import en from '../../../../messages/en.json';

import CustomSelect from './CustomSelect';

vi.mock('@/hooks/useTouchDevice', () => ({ useTouchDevice: () => false }));

const options = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    value: `v${i}`,
    label: `${String.fromCharCode(65 + i)} name`,
  }));

const open = (count: number) => {
  const onChange = vi.fn();

  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CustomSelect
        label="Country"
        options={options(count)}
        value="v1"
        onChange={onChange}
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole('combobox', { name: 'Country B name' }));

  return onChange;
};
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key });

describe('CustomSelect', () => {
  afterEach(cleanup);

  it('picks with the arrows and Enter, and gives the focus back', () => {
    const onChange = open(4);

    expect(screen.getByRole('listbox')).toBe(document.activeElement);
    expect(screen.getByRole('option', { selected: true }).textContent).toBe(
      'B name',
    );
    press('ArrowDown');
    press('Enter');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('v2');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement?.getAttribute('role')).toBe('combobox');
  });

  it('jumps to a letter in a short list', () => {
    const onChange = open(4);

    press('d');
    press('Enter');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('v3');
  });

  it('searches a long list, and Enter takes the first match', () => {
    const onChange = open(12);

    fireEvent.change(document.activeElement!, { target: { value: 'k n' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    press('Enter');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('v10');
  });

  it('keeps Esc to itself', () => {
    const outside = vi.fn();

    open(4);
    document.addEventListener('keydown', outside);
    press('Escape');
    document.removeEventListener('keydown', outside);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(outside).not.toHaveBeenCalled();
  });
});

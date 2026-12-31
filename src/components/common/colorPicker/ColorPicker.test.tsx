import { NextIntlClientProvider } from 'next-intl';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import en from '../../../../messages/en.json';

import ColorPicker, { ColorPickerProps } from './ColorPicker';
import FIXTURE from './storedColors.fixture.json';
import { valueToHex } from './value';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

const changed = vi.fn();
const ended = vi.fn();

/** As the editor does it: what the picker gives comes back as its value. */
const Host = ({ value: first, ...props }: Partial<ColorPickerProps>) => {
  const [value, setValue] = useState(first);

  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ColorPicker
        allowGradient
        allowAlpha
        {...props}
        value={value}
        onChange={(next) => {
          changed(next);
          setValue(next);
        }}
        onChangeEnd={() => ended(changed.mock.lastCall?.[0])}
      />
      <button type="button" onClick={() => setValue(first)}>
        Undo
      </button>
    </NextIntlClientProvider>
  );
};
const open = (value: string | undefined, props?: Partial<ColorPickerProps>) =>
  render(<Host value={value} {...props} />);

const slider = (name: string) => screen.getByRole('slider', { name });
const button = (name: string) => screen.getByRole('button', { name });
const type = (name: string) => screen.getByRole('radio', { name });
const hexField = () =>
  document.querySelector<HTMLInputElement>('.dp-cp-hex input')!;
const last = () => changed.mock.lastCall?.[0];
const leave = (field: HTMLElement) => fireEvent.blur(field);
const write = (field: HTMLElement, text: string) =>
  fireEvent.change(field, { target: { value: text } });

/** jsdom lays nothing out: every element is 100 by 100 from the corner. */
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  changed.mockReset();
  ended.mockReset();
});

const pointer = (
  kind: 'pointerDown' | 'pointerMove' | 'pointerUp',
  element: Element,
  x: number,
  y = 0,
) => {
  const event = new MouseEvent(kind.toLowerCase(), {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  });

  Object.assign(event, { pointerId: 1, isPrimary: true });
  fireEvent(element, event);
};

describe('opening a value', () => {
  it('changes nothing by itself, whatever is saved', () => {
    for (const value of [...FIXTURE.gradients, ...FIXTURE.solids]) {
      const { unmount } = open(value);

      act(() => {
        hexField().focus();
        hexField().blur();
      });
      unmount();
    }
    expect(changed).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();
  }, 30_000);

  it('shows the default for a value it cannot read, and leaves it alone', () => {
    open('linear-gradient(nonsense)', { defaultValue: 'hsl(120, 100%, 50%)' });
    expect(hexField().value).toBe('#00FF00');
    leave(hexField());
    expect(changed).not.toHaveBeenCalled();

    fireEvent.keyDown(slider('Hue'), { key: 'Home' });
    expect(last()).toBe('0 100% 50%');
  });

  it('needs no value and no default', () => {
    open(undefined);
    expect(hexField().value).toBe('#000000');
  });
});

describe('the hex field', () => {
  it.each([
    ['#0033A0', '220.88 100% 31.37%'],
    ['0033a0', '220.88 100% 31.37%'],
    ['rgb(0, 51, 160)', '220.88 100% 31.37%'],
    ['hsl(221, 100%, 31%)', '221 100% 31%'],
    ['#0033a080', '220.88 100% 31.37% 0.50'],
  ])('takes %s', (text, stored) => {
    open('0 0% 100%');
    write(hexField(), text);
    leave(hexField());

    expect(last()).toBe(stored);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(hexField().value).toBe(valueToHex(stored));
  });

  it('reads a typed hex back exactly', () => {
    open('0 0% 100%');
    expect(screen.getByLabelText('Hex')).toBe(hexField());
    write(hexField(), '#0033A0');
    fireEvent.keyDown(hexField(), { key: 'Enter' });

    expect(hexField().value).toBe('#0033A0');
  });

  it('waits with a short hex: it may be the start of a long one', () => {
    open('0 0% 100%');
    write(hexField(), '#03a');
    expect(changed).not.toHaveBeenCalled();
    leave(hexField());
    expect(hexField().value).toBe('#0033AA');
  });

  it('goes back after a wrong text', () => {
    open('120 100% 50%');
    write(hexField(), 'green?');
    expect(hexField().value).toBe('green?');
    leave(hexField());

    expect(hexField().value).toBe('#00FF00');
    expect(changed).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();
  });

  it('takes a pasted colour in place of the old one', () => {
    open('120 100% 50%');
    fireEvent.paste(hexField(), {
      clipboardData: { getData: () => ' rgb(0, 51, 160) ' },
    });

    expect(hexField().value).toBe('#0033A0');
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('keeps the opacity unless the text says it', () => {
    open('120 100% 50% 0.4');
    write(hexField(), '#0033A0');
    expect(last()).toBe('220.88 100% 31.37% 0.40');
    write(hexField(), 'rgba(0, 51, 160, 1)');
    act(() => vi.advanceTimersByTime(50));
    expect(last()).toBe('220.88 100% 31.37%');
  });

  it('gives an opaque colour where opacity is not allowed', () => {
    open('120 100% 50% 0.4', { allowAlpha: false });
    write(hexField(), '#0033a080');
    expect(last()).toBe('220.88 100% 31.37%');
    expect(screen.queryByRole('slider', { name: 'Opacity' })).toBeNull();
  });
});

describe('the keyboard', () => {
  it('moves the area both ways, the sliders and their ends', () => {
    open('0 100% 50%');
    fireEvent.keyDown(slider('Saturation'), {
      key: 'ArrowDown',
      shiftKey: true,
    });
    expect(valueToHex(last())).toBe('#E60000');
    fireEvent.keyDown(slider('Saturation'), { key: 'Home' });
    act(() => vi.advanceTimersByTime(50));
    expect(valueToHex(last())).toBe('#E6E6E6');
    fireEvent.keyDown(slider('Opacity'), { key: 'ArrowLeft' });
    act(() => vi.advanceTimersByTime(50));
    expect(last()).toBe('0 0% 90.20% 0.99');
  });

  it('makes one change of a run of arrows', () => {
    open('0 100% 50%');
    for (let i = 0; i < 5; i += 1) {
      fireEvent.keyDown(slider('Hue'), { key: 'ArrowRight' });
      act(() => vi.advanceTimersByTime(100));
    }
    expect(ended).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(600));

    expect(ended).toHaveBeenCalledTimes(1);
    expect(slider('Hue')).toHaveValue('5');
  });

  it('keeps the hue through grey and black', () => {
    open('210 100% 50%');
    fireEvent.keyDown(slider('Saturation'), { key: 'Home' });
    expect(hexField().value).toBe('#FFFFFF');
    fireEvent.change(slider('Brightness'), { target: { value: 0 } });
    expect(hexField().value).toBe('#000000');
    expect(slider('Hue')).toHaveValue('210');
    fireEvent.change(slider('Brightness'), { target: { value: 100 } });
    fireEvent.keyDown(slider('Saturation'), { key: 'End' });
    expect(hexField().value).toBe('#0080FF');
  });

  it('turns the hue of grey without a change of colour', () => {
    open('0 0% 50%');
    fireEvent.keyDown(slider('Hue'), { key: 'ArrowRight', shiftKey: true });
    expect(slider('Hue')).toHaveValue('10');
    expect(changed).not.toHaveBeenCalled();
  });

  it('goes from one type to the next', () => {
    open('0 100% 50%');
    act(() => type('Solid').focus());
    fireEvent.keyDown(type('Solid'), { key: 'ArrowRight' });
    expect(type('Linear')).toBeChecked();
    expect(type('Linear')).toHaveFocus();
  });
});

describe('dragging', () => {
  it('shows every move, tells of it every 40 ms and ends once', () => {
    open('0 100% 50%');

    const area = screen.getByRole('group', { name: 'Color area' });

    pointer('pointerDown', area, 100, 0);
    expect(changed).not.toHaveBeenCalled();
    pointer('pointerMove', area, 100, 20);
    pointer('pointerMove', area, 100, 40);
    pointer('pointerMove', area, 100, 60);
    expect(hexField().value).toBe('#660000');
    expect(changed).toHaveBeenCalledTimes(1);
    pointer('pointerUp', area, 100, 60);

    expect(changed).toHaveBeenCalledTimes(2);
    expect(ended).toHaveBeenCalledTimes(1);
    // The last colour is there before the change is called finished.
    expect(ended).toHaveBeenCalledWith('0 100% 20%');
    pointer('pointerMove', area, 0, 0);
    expect(hexField().value).toBe('#660000');
  });

  it('loses nothing when it closes in the middle', () => {
    const { unmount } = open('0 100% 50%');
    const area = screen.getByRole('group', { name: 'Color area' });

    pointer('pointerDown', area, 100, 20);
    pointer('pointerMove', area, 100, 60);
    unmount();

    expect(ended).toHaveBeenCalledWith('0 100% 20%');
  });
});

describe('a gradient', () => {
  const THREE =
    'linear-gradient(90deg, rgba(2,0,36,1) 0%, RGBA(9, 9, 121, 1) 35%, rgba(0,212,255,1) 100%)';

  it('edits the picked stop only', () => {
    open(THREE);
    expect(hexField().value).toBe('#020024');
    act(() => slider('Stop 2').focus());
    expect(hexField().value).toBe('#090979');
    write(hexField(), '#0033A0');

    expect(last()).toBe(
      THREE.replace('RGBA(9, 9, 121, 1)', 'rgba(0, 51, 160, 1)'),
    );
  });

  it('moves a stop with the arrows, past the next one too', () => {
    open(THREE);
    act(() => slider('Stop 1').focus());
    fireEvent.keyDown(slider('Stop 1'), { key: 'ArrowRight' });
    expect(last()).toBe(THREE.replace(' 0%', ' 1%'));
    for (let i = 0; i < 4; i += 1) {
      fireEvent.keyDown(document.activeElement!, {
        key: 'ArrowRight',
        shiftKey: true,
      });
    }
    act(() => vi.advanceTimersByTime(600));

    expect(slider('Stop 2')).toHaveFocus();
    expect(last()).toBe(
      'linear-gradient(90deg, RGBA(9, 9, 121, 1) 35%, rgba(2,0,36,1) 41%, rgba(0,212,255,1) 100%)',
    );
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('drags the nearest stop, and a press alone only picks it', () => {
    open(THREE);

    const handle = slider('Stop 2').parentElement!;

    pointer('pointerDown', handle, 36);
    pointer('pointerUp', handle, 36);
    expect(hexField().value).toBe('#090979');
    expect(changed).not.toHaveBeenCalled();

    pointer('pointerDown', handle, 36);
    pointer('pointerMove', handle, 56);
    pointer('pointerUp', handle, 56);
    expect(last()).toBe(THREE.replace('35%', '55%'));
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('adds a stop on the bar and halfway, removes them down to two', () => {
    open(THREE);

    const bar = screen.getByRole('group', { name: 'Gradient stops' });

    fireEvent.click(bar.firstElementChild!, { clientX: 70 });
    expect(last()).toMatch(/35%, rgba\(4, 118, 193, 1\) 70%, rgba\(0,212/);
    fireEvent.click(button('Remove stop'));
    expect(last()).toBe(THREE);
    fireEvent.click(button('Add stop'));
    expect(last()).toMatch(/ 68%/);
    act(() => slider('Stop 3').focus());
    fireEvent.keyDown(slider('Stop 3'), { key: 'Delete' });
    fireEvent.keyDown(document.activeElement!, { key: 'Delete' });
    expect(last()).toBe(THREE.replace(' RGBA(9, 9, 121, 1) 35%,', ''));
    expect(screen.queryByRole('button', { name: 'Remove stop' })).toBeNull();

    changed.mockClear();
    fireEvent.keyDown(slider('Stop 1'), { key: 'Delete' });
    expect(changed).not.toHaveBeenCalled();
  });

  it('takes an angle as a number, by the arrows and by 45°', () => {
    open(THREE);

    const angle = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Angle',
    });

    write(angle, '200');
    leave(angle);
    expect(last()).toBe(THREE.replace('90deg', '200deg'));
    fireEvent.keyDown(angle, { key: 'ArrowDown', shiftKey: true });
    fireEvent.click(button('Turn 45°'));
    expect(last()).toBe(THREE.replace('90deg', '235deg'));
    write(angle, 'up');
    leave(angle);
    expect(angle.value).toBe('235°');
  });

  it('comes back after a look at Solid and Radial', () => {
    open(THREE);
    fireEvent.click(type('Radial'));
    expect(last()).toBe(
      THREE.replace('linear', 'radial').replace('90deg', 'circle'),
    );
    expect(screen.queryByRole('textbox', { name: 'Angle' })).toBeNull();
    fireEvent.click(type('Solid'));
    expect(last()).toBe('243.33 100% 7.06%');
    fireEvent.click(type('Linear'));
    expect(last()).toBe(THREE);
  });

  it('starts from the solid colour', () => {
    open('0 100% 50%');
    fireEvent.click(type('Linear'));
    expect(last()).toBe(
      'linear-gradient(90deg, rgba(255, 0, 0, 1) 0%, rgba(140, 0, 0, 1) 100%)',
    );
  });
});

describe('swatches', () => {
  const swatches = [
    'hsl(221, 100%, 31%)',
    '0 0% 100% 0.5',
    'linear-gradient(90deg, #f00 0%, #00f 100%)',
    'nonsense',
    '221 100% 31%',
  ];

  it('gives a colour as themes store it and marks the one in use', () => {
    open('0 0% 0%', { swatches, swatchesLabel: 'Colors in this theme' });

    expect(
      screen.getByRole('group', { name: 'Colors in this theme' }),
    ).toBeInTheDocument();
    fireEvent.click(button('#00329E'));
    expect(last()).toBe('221 100% 31%');
    expect(button('#00329E')).toHaveAttribute('aria-pressed', 'true');
    expect(ended).toHaveBeenCalledTimes(1);
    fireEvent.click(button('#FFFFFF, 50%'));
    expect(last()).toBe('0 0% 100% 0.50');
  });

  it('puts a solid into the picked stop and a gradient in place of all', () => {
    open('radial-gradient(circle, #fff 0%, #000 100%)', { swatches });
    fireEvent.click(button('#00329E'));
    expect(last()).toBe(
      'radial-gradient(circle, rgba(0, 50, 158, 1) 0%, #000 100%)',
    );
    fireEvent.click(button('Gradient, #FF0000, #0000FF'));
    expect(last()).toBe(swatches[2]);
  });

  it('offers only what the field can have', () => {
    open('0 0% 0%', { swatches, allowGradient: false, allowAlpha: false });
    expect(screen.queryByRole('button', { name: /Gradient/ })).toBeNull();
    fireEvent.click(button('#FFFFFF'));
    expect(last()).toBe('0 0% 100%');
  });
});

describe('from outside', () => {
  it('takes an undo over', () => {
    open('120 100% 50%');
    fireEvent.keyDown(slider('Hue'), { key: 'Home' });
    act(() => vi.advanceTimersByTime(600));
    fireEvent.click(button('Undo'));
    expect(hexField().value).toBe('#00FF00');
  });

  it('has the eyedropper only where the browser does', async () => {
    const { unmount } = open('0 0% 0%');

    expect(
      screen.queryByRole('button', { name: 'Pick a color from the screen' }),
    ).toBeNull();
    unmount();

    vi.stubGlobal(
      'EyeDropper',
      class {
        open = () => Promise.resolve({ sRGBHex: '#0033a0' });
      },
    );
    open('0 0% 0%');
    await act(async () =>
      fireEvent.click(button('Pick a color from the screen')),
    );
    expect(hexField().value).toBe('#0033A0');
    expect(ended).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

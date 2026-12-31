import { useEffect, useRef } from 'react';

import { IS_NATIVE_APP } from '@/native/platform';
import { isEditableElement } from '@/shortcuts/guard';
import { isApplePlatform } from '@/shortcuts/platform';

interface EditorKeys {
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
}

/**
 * Something opened over the editor (a dialog, a menu, the sound picker):
 * they're portaled to `<body>` after it.
 */
const isCovered = (editor: Element) => {
  let layer = editor.closest('body > *')?.nextElementSibling;

  for (; layer; layer = layer.nextElementSibling) {
    if (
      layer.matches('.fixed.inset-0, [role="menu"], [role="dialog"]') &&
      getComputedStyle(layer).pointerEvents !== 'none' &&
      layer.getClientRects().length > 0
    ) {
      return true;
    }
  }

  return false;
};

/**
 * ⌘Z, ⇧⌘Z (Ctrl+Y on Windows) and ⌘S on the website. While the editor is on
 * top they are its own: the simulation's Undo and Start under it use the same
 * keys. In a text field ⌘Z stays the browser's.
 */
export function useEditorKeys(selector: string, keys: EditorKeys) {
  const keysRef = useRef(keys);

  keysRef.current = keys;

  useEffect(() => {
    if (IS_NATIVE_APP) return undefined;

    const onKeyDown = (e: KeyboardEvent) => {
      const isApple = isApplePlatform();
      const hasMod = isApple ? e.metaKey && !e.ctrlKey : e.ctrlKey;

      if (!hasMod || e.altKey || e.isComposing) return;

      const key = e.key.toLowerCase();
      const isRedo =
        (key === 'z' && e.shiftKey) || (!isApple && key === 'y' && !e.shiftKey);
      const isUndo = key === 'z' && !e.shiftKey;
      const isSave = key === 's' && !e.shiftKey;

      if (!isRedo && !isUndo && !isSave) return;

      const editor = document.querySelector(selector);

      if (!editor || isCovered(editor)) return;

      // Not the simulation's, whatever happens next.
      e.stopPropagation();

      const { target } = e;

      if (!isSave && target instanceof Element && isEditableElement(target)) {
        return;
      }

      e.preventDefault();
      if (e.repeat && isSave) return;
      if (isSave) keysRef.current.onSave();
      else if (isRedo) keysRef.current.onRedo();
      else keysRef.current.onUndo();
    };

    // Capture: before the simulation's own listener on the window.
    window.addEventListener('keydown', onKeyDown, true);

    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [selector]);
}

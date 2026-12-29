import { useEffect, useRef, useState, type RefObject } from 'react';
import { Keyboard, Platform, TextInput, type ViewInstance } from 'react-native';

/** Kept free below the box being typed in: its error text, or the button that belongs to it. */
const BELOW = 72;
/** Kept free above it: its label. */
const ABOVE = 32;
/** A page that opens while the keyboard is already up has to be in place first. */
const OPENING_MS = 400;

/**
 * How much of `area` (a page or a sheet, down to the bottom of the screen) is behind the keyboard, in dp.
 * Android draws the keyboard over the app and does not make the page smaller, so the page has to do that
 * itself: give it this much padding at the bottom. Stays 0 when the keyboard belongs to another page or sheet.
 */
export function useKeyboardRoom(area: RefObject<ViewInstance | null>, active = true): number {
  const [room, setRoom] = useState(0);

  useEffect(() => {
    if (!active) return;
    const fit = (keyboardTop: number) => {
      const view = area.current;
      const input = TextInput.State.currentlyFocusedInput();
      if (!view || (input && !view.contains(input))) return;
      // Measured, so it is also right below the "No internet" bar, and on phones that do make the page smaller.
      view.measureInWindow((_x, y, _width, height) => setRoom(Math.max(0, Math.round(y + height - keyboardTop))));
    };
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => fit(e.endCoordinates.screenY)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setRoom(0)),
    ];
    const timer = setTimeout(() => {
      const open = Keyboard.isVisible() ? Keyboard.metrics() : undefined;
      if (open) fit(open.screenY);
    }, OPENING_MS);
    return () => {
      subs.forEach((s) => s.remove());
      clearTimeout(timer);
      setRoom(0);
    };
  }, [area, active]);

  return room;
}

/** Once the page has made room for the keyboard: scrolls the box being typed in into view. */
export function useShowTypedBox(room: number, visible: RefObject<ViewInstance | null>, scrollBy: (distance: number) => void) {
  const scroll = useRef(scrollBy);
  useEffect(() => {
    scroll.current = scrollBy;
  });

  useEffect(() => {
    if (!room) return;
    // After the smaller page is really on the screen.
    const timer = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const view = visible.current;
      if (!input || !view?.contains(input)) return;
      view.measureInWindow((_x, top, _width, height) => {
        input.measureInWindow((_ix, y, _iwidth, inputHeight) => {
          const tooLow = y + inputHeight + BELOW - (top + height);
          const spaceAbove = y - ABOVE - top;
          // Never so far that the start of the box is gone.
          if (tooLow > 0 && spaceAbove > 0) scroll.current(Math.min(tooLow, spaceAbove));
          else if (spaceAbove < 0 && inputHeight < height) scroll.current(spaceAbove);
        });
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [room, visible]);
}

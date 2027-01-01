import React, { createContext, forwardRef, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import {
  Keyboard, Platform, ScrollView, TextInput,
  type ScrollViewProps, type TextInputProps,
} from "react-native";

type Focus = { enter: (input: TextInput) => void; leave: (input: TextInput) => void };
const FocusContext = createContext<Focus | null>(null);

function assignRef<T>(ref: React.ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Keep the focused control in the visible viewport after keyboard resize/focus changes. */
export const KeyboardScrollView = forwardRef<ScrollView, ScrollViewProps>(function KeyboardScrollView(
  { children, onLayout, onScroll, scrollEventThrottle = 16, automaticallyAdjustKeyboardInsets = Platform.OS === "ios", keyboardShouldPersistTaps = "handled", ...props },
  forwardedRef,
) {
  const scroll = useRef<ScrollView | null>(null);
  const focused = useRef<TextInput | null>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bind = useCallback((value: ScrollView | null) => {
    scroll.current = value;
    assignRef(forwardedRef, value);
  }, [forwardedRef]);

  const reveal = useCallback(() => {
    const host = scroll.current, input = focused.current;
    if (!host || !input || Platform.OS === "web") return;
    host.measureInWindow((_x, top, _w, height) => {
      if (!height || focused.current !== input) return;
      input.measureInWindow((_ix, y, _iw, inputHeight) => {
        if (!inputHeight || focused.current !== input || scroll.current !== host) return;
        const margin = 18;
        const bottom = Math.min(top + height, keyboardTop.current ?? Infinity);
        if (bottom <= top + margin * 2) return;
        const available = bottom - top - margin * 2;
        const delta = inputHeight > available
          ? (y < top + margin || y > bottom - margin ? y - top - margin : 0)
          : y + inputHeight > bottom - margin
            ? y + inputHeight - bottom + margin
            : y < top + margin ? y - top - margin : 0;
        if (Math.abs(delta) > 2)
          host.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
      });
    });
  }, []);
  const schedule = useCallback((delay = 100) => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = setTimeout(reveal, delay);
  }, [reveal]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", e => {
      keyboardTop.current = e.endCoordinates.screenY;
      schedule(60);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTop.current = undefined;
      if (timer.current !== undefined) clearTimeout(timer.current);
    });
    return () => {
      show.remove();
      hide.remove();
      if (timer.current !== undefined) clearTimeout(timer.current);
    };
  }, [schedule]);
  const focus = useMemo<Focus>(() => ({
    enter: input => {
      if (Platform.OS === "web") return;
      focused.current = input;
      keyboardTop.current = Keyboard.metrics?.()?.screenY;
      // Also handles platforms where adjustResize does not emit a keyboard event.
      schedule(280);
    },
    leave: input => {
      if (focused.current === input) focused.current = null;
    },
  }), [schedule]);

  return <FocusContext.Provider value={focus}>
    <ScrollView {...props} ref={bind}
      automaticallyAdjustKeyboardInsets={automaticallyAdjustKeyboardInsets}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      scrollEventThrottle={scrollEventThrottle}
      onScroll={e => { offset.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }}
      onLayout={e => { if (focused.current) schedule(80); onLayout?.(e); }}>
      {children}
    </ScrollView>
  </FocusContext.Provider>;
});

export const KeyboardTextInput = forwardRef<TextInput, TextInputProps>(function KeyboardTextInput(
  { onFocus, onBlur, ...props }, forwardedRef,
) {
  const context = useContext(FocusContext);
  const input = useRef<TextInput | null>(null);
  const bind = useCallback((value: TextInput | null) => {
    if (!value && input.current) context?.leave(input.current);
    input.current = value;
    assignRef(forwardedRef, value);
  }, [forwardedRef, context]);
  return <TextInput {...props} ref={bind}
    onFocus={e => { if (input.current) context?.enter(input.current); onFocus?.(e); }}
    onBlur={e => { if (input.current) context?.leave(input.current); onBlur?.(e); }} />;
});

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '../theme';

const FormContext = createContext(null);

// Scrollable form that keeps the focused field above the keyboard on iOS and Android.
export default function KeyboardForm({ children, footer, contentStyle, hideFooterOnKeyboard = false }) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef(null);
  const scrollRef = useRef(null);
  const viewportRef = useRef(null);
  const focused = useRef(null);
  const offset = useRef(0);
  const [inset, setInset] = useState(0);
  const [open, setOpen] = useState(false);

  const reveal = useCallback(() => {
    const field = focused.current;
    const scroll = scrollRef.current;
    if (!field || !scroll) return;
    viewportRef.current?.measureInWindow?.((_x, top, _w, height) => {
      field.measureInWindow?.((_fx, fieldTop, _fw, fieldHeight) => {
        const margin = 16;
        const bottomLimit = top + height - margin;
        const fieldBottom = fieldTop + fieldHeight;
        if (fieldBottom > bottomLimit) {
          scroll.scrollTo({ y: offset.current + (fieldBottom - bottomLimit), animated: true });
        } else if (fieldTop < top + margin) {
          scroll.scrollTo({ y: Math.max(0, offset.current - (top + margin - fieldTop)), animated: true });
        }
      });
    });
  }, []);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => {
      const kbTop = e.endCoordinates?.screenY;
      const kbHeight = e.endCoordinates?.height || 0;
      setOpen(true);
      rootRef.current?.measureInWindow((_x, y, _w, h) => {
        const overlap = kbTop != null ? Math.max(0, y + h - kbTop) : kbHeight;
        // On edge-to-edge Android the reported height can exclude the navigation bar.
        const extra = Platform.OS === 'android' && overlap > 0 ? Math.max(overlap, kbHeight + insets.bottom) : overlap;
        setInset(Math.min(extra, kbHeight + insets.bottom));
      });
    });
    const hide = Keyboard.addListener(hideEvt, () => {
      setOpen(false);
      setInset(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [insets.bottom]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(reveal, Platform.OS === 'ios' ? 280 : 120);
    return () => clearTimeout(t);
  }, [open, inset, reveal]);

  const focusField = useCallback((node) => {
    focused.current = node;
    setTimeout(reveal, 80);
  }, [reveal]);

  const showFooter = footer && !(hideFooterOnKeyboard && open);

  return (
    <FormContext.Provider value={focusField}>
      <View ref={rootRef} collapsable={false} style={{ flex: 1 }}>
        <View style={{ flex: 1, marginBottom: inset }}>
          <View ref={viewportRef} collapsable={false} style={{ flex: 1 }}>
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
            contentContainerStyle={[
              { padding: layout.screenPadding, gap: spacing.lg, flexGrow: 1, paddingBottom: showFooter || open ? spacing.xxl : insets.bottom + spacing.xxl },
              contentStyle,
            ]}
          >
            {children}
          </ScrollView>
          </View>
          {showFooter ? (
            <View
              style={{
                paddingHorizontal: spacing.lg,
                paddingTop: spacing.md,
                paddingBottom: open ? spacing.md : Math.max(insets.bottom, spacing.md),
                backgroundColor: colors.surface,
                borderTopWidth: 1,
                borderTopColor: colors.borderSoft,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </FormContext.Provider>
  );
}

export function useFormField() {
  const focusField = useContext(FormContext);
  const ref = useRef(null);
  const onFocus = useCallback(() => focusField?.(ref.current), [focusField]);
  return { ref, onFocus };
}

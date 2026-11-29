import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface KeyboardAvoidingChatWrapperProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onKeyboardOpen?: () => void;
}

/**
 * WhatsApp-style keyboard avoidance container for iOS, Android (both adjustResize
 * and Android 15+ edge-to-edge overlay), and Web.
 * Ensures the chat composer always floats cleanly above both the system navigation
 * bar when idle and the soft keyboard + toolbar when open.
 */
export const KeyboardAvoidingChatWrapper: React.FC<KeyboardAvoidingChatWrapperProps> = ({
  children,
  style,
  onKeyboardOpen,
}) => {
  const insets = useSafeAreaInsets();
  const idlePad = Math.max(insets.bottom, 8);
  const baseHeightRef = useRef<number>(0);
  const currentHeightRef = useRef<number>(0);
  const keyboardVisibleRef = useRef<boolean>(false);
  const [bottomPad, setBottomPad] = useState<number>(idlePad);
  const onOpenRef = useRef(onKeyboardOpen);
  onOpenRef.current = onKeyboardOpen;

  useEffect(() => {
    if (!keyboardVisibleRef.current) {
      setBottomPad(idlePad);
    }
  }, [idlePad]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const timers: ReturnType<typeof setTimeout>[] = [];

    const clearTimers = () => {
      while (timers.length) {
        const t = timers.pop();
        if (t) clearTimeout(t);
      }
    };

    const showSub = Keyboard.addListener(showEvent, (e) => {
      clearTimers();
      keyboardVisibleRef.current = true;
      const kbHeight = e?.endCoordinates?.height || 0;
      const screenY = e?.endCoordinates?.screenY || 0;

      if (Platform.OS === 'ios') {
        setBottomPad(Math.max(idlePad, kbHeight + 6));
        timers.push(setTimeout(() => onOpenRef.current?.(), 90));
        return;
      }

      const applyAndroidOffset = () => {
        const base = baseHeightRef.current;
        const current = currentHeightRef.current;
        const osShrink = base > 0 && current > 0 ? Math.max(0, base - current) : 0;
        const winH = Dimensions.get('window').height;
        const screenH = Dimensions.get('screen').height;

        if (osShrink >= 60) {
          // OS resized the window; only compensate if residual keyboard height remains
          const residual = Math.max(0, kbHeight - osShrink);
          setBottomPad(residual > 12 ? residual + 10 : Math.max(8, insets.bottom > 0 ? 8 : 10));
        } else {
          // Android edge-to-edge overlay: account for IME height + navigation bar inset
          const byScreenY = screenY > 0 ? Math.max(0, Math.max(winH, screenH) - screenY) : 0;
          const byHeightPlusInset = kbHeight + insets.bottom;
          setBottomPad(Math.max(idlePad, byHeightPlusInset, byScreenY) + 10);
        }
      };

      applyAndroidOffset();
      timers.push(setTimeout(applyAndroidOffset, 60));
      timers.push(setTimeout(() => {
        applyAndroidOffset();
        onOpenRef.current?.();
      }, 180));
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      clearTimers();
      keyboardVisibleRef.current = false;
      setBottomPad(idlePad);
    });

    return () => {
      clearTimers();
      showSub.remove();
      hideSub.remove();
    };
  }, [idlePad, insets.bottom]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const h = event.nativeEvent.layout.height;
    currentHeightRef.current = h;
    if (!keyboardVisibleRef.current && h > baseHeightRef.current) {
      baseHeightRef.current = h;
    }
  };

  return (
    <View
      onLayout={handleLayout}
      style={[styles.container, style, { paddingBottom: bottomPad }]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

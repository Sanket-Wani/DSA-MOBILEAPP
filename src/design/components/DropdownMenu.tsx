import { useEffect, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { theme } from '../theme';

export type DropdownMenuProps = {
  visible: boolean;
  /** The field the menu opens from. */
  anchorRef: RefObject<ComponentRef<typeof View> | null>;
  onClose: () => void;
  children: ReactNode;
  /** Tallest the menu may be before it scrolls (the caller puts a ScrollView inside). */
  maxHeight?: number;
};

type Rect = { x: number; y: number; width: number; height: number };

const GAP = 4;
const MARGIN = 8;
// Used until the anchor has been measured (and where measuring is unavailable, e.g. in tests).
const FALLBACK: Rect = { x: 16, y: 160, width: 300, height: 44 };

/**
 * A dropdown menu that opens directly under (or, when there is no room, above) its field and
 * closes when you tap anywhere else. Built on a transparent `Modal` so it floats over everything
 * and is always touchable; the field's window position is measured when it opens.
 */
export function DropdownMenu({
  visible,
  anchorRef,
  onClose,
  children,
  maxHeight = 260,
}: DropdownMenuProps) {
  const [rect, setRect] = useState<Rect>(FALLBACK);
  const { height: windowHeight } = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0) setRect({ x, y, width, height });
    });
  }, [visible, anchorRef]);

  const below = windowHeight - (rect.y + rect.height) - GAP - MARGIN;
  const above = rect.y - GAP - MARGIN;
  const placeAbove = below < Math.min(maxHeight, 180) && above > below;
  const room = Math.max(120, placeAbove ? above : below);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <View
        style={[
          styles.menu,
          {
            left: rect.x,
            width: rect.width,
            maxHeight: Math.min(maxHeight, room),
          },
          placeAbove
            ? { bottom: windowHeight - rect.y + GAP }
            : { top: rect.y + rect.height + GAP },
        ]}
      >
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
    overflow: 'hidden',
    boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08)',
    elevation: 10,
  },
});

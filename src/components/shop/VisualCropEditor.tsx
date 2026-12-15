import React, { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Text, View, useWindowDimensions } from 'react-native';
import { AuraButton } from '../ui/auraStylePrimitives';
import { useAppTheme } from '../../hooks/useAppTheme';
import type { CropRect, PreparedVisualImage } from '../../lib/visualSearch';

export default function VisualCropEditor({ image, onApply, onCancel }: { image: PreparedVisualImage; onApply: (crop: CropRect) => void; onCancel: () => void }) {
  const { colors } = useAppTheme();
  const window = useWindowDimensions();
  const width = Math.min(window.width - 36, 330, 320 * image.width / image.height);
  const height = width * image.height / image.width;
  const [rect, setRect] = useState({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const start = useRef({ x: 0, y: 0 });
  const responder = useMemo(() => {
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    return PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: event => { start.current = { x: clamp(event.nativeEvent.locationX / width), y: clamp(event.nativeEvent.locationY / height) }; },
      onPanResponderMove: (_, gesture) => {
        const x = clamp(start.current.x + gesture.dx / width), y = clamp(start.current.y + gesture.dy / height);
        setRect({ x: Math.min(start.current.x, x), y: Math.min(start.current.y, y), w: Math.abs(x - start.current.x), h: Math.abs(y - start.current.y) });
      } });
  }, [width, height]);
  const valid = rect.w * image.width >= 32 && rect.h * image.height >= 32;
  return <View style={{ gap: 14 }}>
    <Text style={{ color: colors.textSecondary }}>Drag a box around one garment. Keep faces, other items, and personal details outside the box.</Text>
    <View style={{ width, height, alignSelf: 'center' }} {...responder.panHandlers} accessibilityLabel="Draw a crop around one garment">
      <Image source={{ uri: image.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      <View pointerEvents="none" style={{ position: 'absolute', left: rect.x * width, top: rect.y * height, width: rect.w * width, height: rect.h * height, borderWidth: 2, borderColor: colors.ctaCream, backgroundColor: 'rgba(255,255,255,0.08)' }} />
    </View>
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      <AuraButton label="Whole photo" variant="tertiary" size="compact" onPress={() => setRect({ x: 0, y: 0, w: 1, h: 1 })} />
      <AuraButton label="Upper garment" variant="tertiary" size="compact" onPress={() => setRect({ x: 0.05, y: 0.05, w: 0.9, h: 0.45 })} />
      <AuraButton label="Lower garment" variant="tertiary" size="compact" onPress={() => setRect({ x: 0.15, y: 0.5, w: 0.7, h: 0.48 })} />
    </View>
    <AuraButton label="Use crop" disabled={!valid} onPress={() => onApply({ originX: Math.floor(rect.x * image.width), originY: Math.floor(rect.y * image.height), width: Math.floor(rect.w * image.width), height: Math.floor(rect.h * image.height) })} />
    <AuraButton label="Cancel crop" variant="tertiary" onPress={onCancel} />
  </View>;
}

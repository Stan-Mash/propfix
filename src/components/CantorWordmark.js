import React from 'react';
import { View, Text } from 'react-native';

const EMERALD = '#0D6E4F';
const GOLD    = '#D4A017';

export default function CantorWordmark({
  light   = false,
  compact = false,
  width,
}) {
  const color          = light ? '#FFFFFF' : EMERALD;
  const resolvedWidth  = width || (compact ? 160 : 220);
  const fontSize       = compact
    ? Math.round(resolvedWidth * 0.185)
    : Math.round(resolvedWidth * 0.175);
  const accentWidth    = Math.round(resolvedWidth * 0.28);

  return (
    <View style={{ width: resolvedWidth }}>
      <Text
        style={{
          fontSize,
          fontWeight: '900',
          color,
          letterSpacing: Math.round(fontSize * 0.07),
          lineHeight: fontSize * 1.15,
        }}
        numberOfLines={1}
      >
        CANTOR
      </Text>
      <View
        style={{
          height: 2,
          width: accentWidth,
          backgroundColor: GOLD,
          borderRadius: 1,
          marginTop: 3,
        }}
      />
    </View>
  );
}

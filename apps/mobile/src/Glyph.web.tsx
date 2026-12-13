import React from 'react';
import { Text } from 'react-native';
import codes from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';
export function Glyph({ name, size = 22, color }: { name: string; size?: number; color: string }) {
  return (
    <Text accessible={false} style={{ fontFamily: 'Ionicons', fontSize: size, color }}>
      {String.fromCodePoint(codes[name as keyof typeof codes] || 8226)}
    </Text>
  );
}

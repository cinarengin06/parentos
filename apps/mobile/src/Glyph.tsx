import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
export function Glyph({ name, size = 22, color }: { name: string; size?: number; color: string }) {
  return (
    <Ionicons
      accessible={false}
      name={name as keyof typeof Ionicons.glyphMap}
      size={size}
      color={color}
    />
  );
}

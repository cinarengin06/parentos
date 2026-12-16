import React, { type ReactNode } from 'react';
import {

  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  type TextInputProps,
} from 'react-native';
import tokens from './design-tokens.json';
import { Glyph } from './Glyph';
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 },
  radius = { control: 14, card: 20, pill: 40 };
const colors = tokens.colors;
export const light = {
  bg:colors.background, surface:colors.surface, ink:colors.primary, green:colors.primary,
  muted:'#52647A', sage:colors.muted, border:'#E7DBD0', accent:colors.accent,
  gold:'#91421F', sand:'#FFE6CF', danger:'#A12827', hero:colors.primary,
  white:'#FFFFFF', inverse:'#FFF4E6', secondary:colors.peach, sunshine:colors.sunshine
};
export const dark = light;
export const useColors = () => light;
export const glyphs: Record<string, string> = {
  Sınav: 'school-outline',
  Ödev: 'clipboard-outline',
  Etkinlik: 'calendar-outline',
  İzin: 'document-text-outline',
  'İzin ve onay': 'document-text-outline',
  Ödeme: 'wallet-outline',
  Toplantı: 'people-outline',
  Malzeme: 'bag-outline',
  Proje: 'layers-outline',
  Hatırlatma: 'alarm-outline',
};
const scale = { title: 26, section: 19, body: 16, small: 14, tiny: 12 };
export function T({
  children,
  kind = 'body',
  color,
  bold = false,
}: {
  children: ReactNode;
  kind?: keyof typeof scale;
  color?: string;
  bold?: boolean;
}) {
  const c = useColors(),
    heading = kind === 'section' || kind === 'title';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={{
        fontSize: scale[kind],
        lineHeight: Math.round(scale[kind] * 1.35),
        color: color || c.ink,
        fontFamily: heading ? 'Nunito' : bold ? 'InterBold' : 'Inter',
        letterSpacing: heading ? -0.45 : 0,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Box({ children, tone = 'surface' }: { children: ReactNode; tone?: keyof typeof light }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c[tone], gap: 10, padding: space.lg, borderRadius: radius.card, borderWidth:1, borderColor:tone==='surface'?c.border:'transparent' }}>
      {children}
    </View>
  );
}
export function Line({ children, wrap = false }: { children: ReactNode; wrap?: boolean }) {
  return (
    <View
      style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: wrap ? 'wrap' : 'nowrap' }}
    >
      {children}
    </View>
  );
}
export function Btn({
  label,
  on,
  icon,
  primary,
  disabled,
  selected,
  compact = false,
}: {
  label: string;
  on: () => void;
  icon?: string;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  compact?: boolean;
}) {
  const c = useColors(),

    color = selected && !primary ? c.white : c.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => ({
        backgroundColor: primary ? c.accent : selected ? c.hero : compact ? 'transparent' : c.sage,
        opacity: disabled ? 0.5 : pressed ? 0.72 : 1,
        borderRadius: tokens.radius.button,
        minHeight: 48,
        paddingVertical: 9,
        paddingHorizontal: compact ? 6 : 13,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
        maxWidth: '100%',
      })}
    >
      {icon && <Glyph name={icon} color={color} size={20} />}
      <T kind={compact ? 'small' : 'body'} bold color={color}>
        {label}
      </T>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <T kind="small" bold>
        {label}
      </T>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{
          backgroundColor: c.surface,
          borderColor: c.border,
          borderWidth: 1,
          borderRadius: 14,
          padding: 13,
          minHeight: props.multiline ? 108 : 48,
          textAlignVertical: props.multiline ? 'top' : 'center',
          color: c.ink,
          fontSize: 16, fontFamily:'Inter',
        }}
      />
    </View>
  );
}
export function State({
  busy = false,
  error = false,
  text,
}: {
  busy?: boolean;
  error?: boolean;
  text: string;
}) {
  const c = useColors();
  return (
    <View
      accessibilityRole={error ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={{ padding: 14, backgroundColor: error ? c.sand : c.sage, borderRadius: 14, gap: 8 }}
    >
      {busy && <ActivityIndicator color={c.green} />}
      <T color={error ? c.danger : c.green}>{text}</T>
    </View>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible animationType="slide" transparent onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' }}>
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: c.bg,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            padding: 20,
            paddingBottom: 38,
            maxHeight: '85%',
            gap: 12,
          }}
        >
          <Line>
            <View style={{ flex: 1 }}>
              <T kind="section">{title}</T>
            </View>
            <Btn compact label="Kapat" on={close} />
          </Line>
          <ScrollView contentContainerStyle={{ gap: 10 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

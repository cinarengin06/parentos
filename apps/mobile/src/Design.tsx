import React, { type ReactNode } from 'react';
import {
  useColorScheme,
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  type TextInputProps,
} from 'react-native';
import { Glyph } from './Glyph';
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 },
  radius = { control: 14, card: 20, pill: 40 };
export const light = {
  bg: '#F6F5EF',
  surface: '#FFFFFF',
  ink: '#25312D',
  green: '#284D46',
  muted: '#586860',
  sage: '#DEEBE1',
  border: '#D8E2D9',
  accent: '#E9B875',
  gold: '#865313',
  sand: '#FFF0D8',
  danger: '#973723',
  hero: '#204E41',
  white: '#FFFFFF',
  inverse: '#E0EEE5',
  secondary: '#A8C4B5',
};
export const dark = {
  ...light,
  bg: '#111D1A',
  surface: '#1C2B26',
  ink: '#F5F6F0',
  green: '#AFDCC4',
  muted: '#B7C9BF',
  sage: '#2A463C',
  border: '#40544B',
  gold: '#F7C783',
  sand: '#49371E',
  danger: '#FFB8A5',
  hero: '#234E42',
};
export const useColors = () => (useColorScheme() === 'dark' ? dark : light);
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
        fontWeight: heading ? '800' : bold ? '600' : '400',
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
    <View style={{ backgroundColor: c[tone], gap: 10, padding: space.lg, borderRadius: radius.card }}>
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
    active = primary || selected,
    color = active ? c.white : c.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => ({
        backgroundColor: active ? c.hero : compact ? 'transparent' : c.sage,
        opacity: disabled ? 0.5 : pressed ? 0.72 : 1,
        borderRadius: radius.control,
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
          fontSize: 16,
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

import { KeyboardScrollView, KeyboardTextInput } from "./KeyboardForm";
import { OperationProgress, reportedPercent } from "./OperationProgress";
import {names,palettes,symbols,tint} from './palettes';
import React, { type ReactNode } from 'react';
import {

  View,
  Text,
  Pressable,
  Modal, KeyboardAvoidingView,
  StatusBar, Platform, useColorScheme,
  type TextInputProps,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import tokens from './design-tokens.json';
import { Glyph } from './Glyph';
import {useEdgeBack} from './useEdgeBack';
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 },
  radius = { control: tokens.radius.button, card: tokens.radius.card, pill: 40 };
const colors = tokens.colors;
export const light = {
  night:false, ocean:'#385F83', lemon:'#FFE6A9', active:'#B63830', dayTile:'#FFF4E6', peachPanel:'#FFDBBD', onAccent:'#0F2B4C', holiday:'#FFE2DB', bg:colors.background, surface:colors.surface, ink:colors.primary, green:colors.primary,
  muted:'#52647A', sage:colors.muted, border:'#E3E6EB', accent:colors.accent,
  gold:'#91421F', sand:'#FFE6CF', danger:'#A12827', hero:'#385F83',
  white:'#FFFFFF', inverse:'#FFF4E6', secondary:colors.peach, sunshine:colors.sunshine
};
export const dark:typeof light = {
  ...light, night:true, ocean:'#315679', lemon:'#445678', active:'#FF978C', dayTile:'#304E6C', peachPanel:'#416387', bg:'#1C354F', surface:'#284663', ink:'#FFF6E9', green:'#FFF6E9',
  muted:'#B9C9DC', sage:'#365878', border:'#496A89', gold:'#FFC291', sand:'#3B5274',
  danger:'#FFABA2', hero:'#315784', holiday:'#572F3A',
};
export type Mode='Sistem'|'Açık'|'Koyu';
const Theme=React.createContext({colors:light,palette:0,setPalette:(_index:number)=>{},mode:'Açık' as Mode,setMode:(_mode:Mode)=>{}});
export const useTheme=()=>React.useContext(Theme);
export const useColors=()=>useTheme().colors;
export function OnboardingTheme({children}:{children:ReactNode}){
  const theme=useTheme();
  const colors={...theme.colors,night:false,bg:'#F6F5EF',surface:'#FFFFFF',ink:'#25312D',
    green:'#284D46',hero:'#284D46',accent:'#284D46',onAccent:'#FFFFFF',active:'#284D46',
    sage:'#E4ECE4',border:'#D8E1D8',muted:'#53645D',secondary:'#E9B875'};
  return <Theme.Provider value={{...theme,colors}}>{children}</Theme.Provider>;
}
export function ThemeProvider({children}:{children:ReactNode}){
  const system=useColorScheme();
  const [mode,change]=React.useState<Mode>('Açık');
  const [palette,pick]=React.useState(0);
  const key='parentos-theme',paletteKey='plano.palette';
  async function read(k:string){
    return Platform.OS==='web'?globalThis.localStorage?.getItem(k):SecureStore.getItemAsync(k);
  }
  async function write(k:string,v:string){
    if(Platform.OS==='web')globalThis.localStorage?.setItem(k,v);
    else await SecureStore.setItemAsync(k,v);
  }
  React.useEffect(()=>{
    read(key).then(m=>{if(m==='Sistem'||m==='Koyu'||m==='Açık')change(m)}).catch(()=>{});
    read(paletteKey).then(v=>{if(v&&palettes[Number(v)])pick(Number(v))}).catch(()=>{});
  },[]);
  function setMode(m:Mode){
    change(m);
    void write(key,m).catch(()=>{});
  }
  function setPalette(index:number){
    pick(index);
    void write(paletteKey,String(index)).catch(()=>{});
  }
  const night=mode==='Koyu'||(mode==='Sistem'&&system==='dark');
  const colors=React.useMemo(()=>{
    const base=night?dark:light;
    if(!palette)return base;
    const {cover,ink,accent}=palettes[palette];
    const action=night?tint(accent,cover,0.68):accent;
    return {...base,accent:action,active:action,onAccent:night?ink:'#FFFFFF',
      ink:night?cover:ink,green:night?cover:ink,hero:night?tint(ink,accent,0.42):ink,
      bg:night?tint('#0C1423',ink,0.48):tint('#FFFFFF',cover,0.43),
      surface:night?tint('#172538',ink,0.54):'#FFFFFF',
      border:night?tint(ink,cover,0.22):tint(cover,ink,0.12),
      sage:night?tint(ink,cover,0.15):cover,sand:night?tint(ink,accent,0.4):tint(cover,accent,0.09)};
  },[night,palette]);
  return <Theme.Provider value={{colors,mode,setMode,palette,setPalette}}>
    <StatusBar barStyle={colors.night?'light-content':'dark-content'}/>{children}
  </Theme.Provider>;
}
export function PalettePicker(){
 const {palette,setPalette,colors:c}=useTheme();
 return <View style={{gap:10}}>
   <T kind="section">Uygulama teması</T>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
     {palettes.map((p,i)=><Pressable accessibilityRole="button" accessibilityState={{selected:i===palette}}
       key={names[i]} onPress={()=>setPalette(i)} style={{flexBasis:'46%',flexGrow:1,gap:6,padding:12,
         borderRadius:16,backgroundColor:p.cover,borderWidth:2,borderColor:palette===i?p.accent:'transparent'}}>
       <Line><Glyph name={symbols[i]} color={p.accent}/><View style={{flex:1}}/>
         {palette===i&&<Glyph name="checkmark-circle" color={p.accent}/>}</Line>
       <T kind="small" bold color={p.ink}>{names[i]}</T>
     </Pressable>)}
   </View>
   <T kind="tiny" color={c.muted}>Tema seçimin bu cihazda saklanır.</T>
 </View>;
}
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
const scale = { title: 25, section: 19, body: 16, small: 14, tiny: 12 };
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
        fontFamily: heading ? tokens.fonts.heading : bold ? 'InterBold' : 'Inter',
        letterSpacing: heading ? -0.45 : 0,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Box({ children, tone = 'surface' }: { children: ReactNode; tone?: Exclude<keyof typeof light, 'night'> }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c[tone], gap: 10, padding: space.lg, borderRadius: radius.card, shadowColor:c.ink, shadowOpacity:c.night?0:0.05, shadowRadius:7, shadowOffset:{width:0,height:4}, elevation:c.night?0:1 }}>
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
const actions:Record<string,{text:string;icon?:string;only?:boolean}>={
 'Kamera':{text:'Kamera',icon:'camera-outline'},
 'Galeri':{text:'Galeri',icon:'images-outline'},
 'Yaz':{text:'Yaz',icon:'create-outline'},
 'Geri':{text:'Geri',icon:'arrow-back',only:true},
 'Kapat':{text:'Kapat',icon:'close',only:true},
 'Planı yenile':{text:'Yenile',icon:'refresh',only:true},
 'Dosya seç':{text:'Dosya',icon:'document-outline'},
 'PDF / Dosya':{text:'Dosya',icon:'document-outline'},
 'Yeniden dene':{text:'Tekrar dene',icon:'refresh'},
 'Duyuruyu analiz et':{text:'Analiz et',icon:'sparkles-outline'},
 'Onayla ve takvime kaydet':{text:'Takvime kaydet',icon:'checkmark'},
 'Onayla ve plana ekle':{text:'Plana ekle',icon:'checkmark'},
 'Okul ve ders programı':{text:'Okul takvimi',icon:'school-outline'},
 'Gelişim günlüğü ve öğretmen görüşmesi':{text:'Gelişim',icon:'trending-up-outline'},
 'Haftalık özet ve gelecek hafta':{text:'Haftalık özet',icon:'calendar-outline'},
 'Haftalık çalışma planı öner':{text:'Çalışma planı',icon:'book-outline'},
 'İkinci ebeveyni davet et':{text:'Ebeveyn davet et',icon:'person-add-outline'},
 'Avatar ve renk seç':{text:'Avatar',icon:'color-palette-outline'},
 'Bildirimlere izin ver':{text:'Bildirimleri aç',icon:'notifications-outline'},
 'Davet kodu oluştur':{text:'Davet oluştur',icon:'person-add-outline'},
 'Resmî kaynağı aç':{text:'Kaynağa git',icon:'open-outline'},
 'Hatırlatma hazırla':{text:'Hatırlat',icon:'alarm-outline'},
 'İkinci bir görev oluştur':{text:'Görev ekle',icon:'add'},
 'Düzenlemeyi bitir':{text:'Bitti',icon:'checkmark'},
 'Düzenle':{text:'Düzenle',icon:'create-outline',only:true},
};
export function Segmented({values,value,onChange,compact=false}:{compact?:boolean;values:string[];value:string;onChange:(v:string)=>void}){
 const c=useColors();
 return <View style={{flexDirection:'row',padding:compact?3:4,borderRadius:compact?12:16,backgroundColor:compact&&!c.night?'#F0EEF0':c.sage}}>
   {values.map(v=><Pressable key={v} accessibilityRole="tab" accessibilityState={{selected:v===value}}
     onPress={()=>onChange(v)} style={{flex:1,minHeight:compact?38:48,paddingHorizontal:4,borderRadius:compact?10:12,shadowColor:c.ink,shadowOpacity:compact&&v===value?0.12:0,shadowRadius:3,shadowOffset:{width:0,height:1},alignItems:'center',justifyContent:'center',backgroundColor:v===value?c.surface:'transparent'}}>
     <T kind="small" bold={v===value}>{v}</T>
   </Pressable>)}
 </View>;
}
export function ChoiceGrid({items,value,onChange}:{items:{label:string;icon:string;color?:string}[];value:string;onChange:(v:string)=>void}){
 const c=useColors();
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
 {items.map(item=><Pressable key={item.label} accessibilityRole="button" accessibilityState={{selected:item.label===value}}
   onPress={()=>onChange(item.label)} style={({pressed})=>({flexBasis:'47%',flexGrow:1,paddingHorizontal:12,paddingVertical:10,gap:7,minHeight:58,
     flexDirection:'row',alignItems:'center',borderRadius:radius.control,backgroundColor:item.label===value?c.sand:c.surface,borderWidth:item.label===value?1.5:1,borderColor:item.label===value?c.accent:c.border,opacity:pressed?0.7:1})}>
   <View style={{padding:6,borderRadius:11,backgroundColor:c.surface}}><Glyph name={item.icon} color={item.color||c.ink} size={19}/></View><T kind="small" bold>{item.label}</T>
 </Pressable>)}
 </View>;
}
export function Btn({
  label,
  on,
  icon,
  iconColor,
  primary,
  disabled,
  selected,
  compact = false,
}: {
  label: string;
  on: () => void;
  icon?: string;
  iconColor?:string;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  compact?: boolean;
}) {
  const action=actions[label], shown=action?.text||label, symbol=icon||action?.icon;
  const only=action?.only&&!!symbol;
  const inputMethod=['Kamera','Galeri','Dosya seç','PDF / Dosya','Yaz','Dosya','Dosyalar','Yazarak'].includes(label);
  const c = useColors(),
    color = primary ? c.onAccent : selected ? c.white : compact ? c.active : c.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => ({
        backgroundColor: primary ? c.accent : selected ? c.hero : inputMethod ? c.surface : 'transparent',
        opacity: disabled ? 0.5 : pressed ? 0.72 : 1,
        borderRadius: radius.control,
        borderWidth:!inputMethod&&(!primary&&!selected&&!compact&&!only)?1:0, borderColor:c.border,
        minHeight: inputMethod?62:48,
        paddingVertical: 9,
        paddingHorizontal: only ? 12 : compact ? 8 : 12,
        minWidth:only?48:undefined,
        flexDirection: inputMethod?'column':'row',
        flexGrow:inputMethod?1:undefined,flexBasis:inputMethod?'18%':undefined,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
        maxWidth: '100%',
      })}
    >
      {symbol && <Glyph name={symbol} color={iconColor||color} size={20} />}
      <>{!only&&<T kind="small" bold color={color}>{shown}</T>}</>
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
      <KeyboardTextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{
          backgroundColor: c.surface,
          borderColor: c.border,
          borderWidth: 1,
          borderRadius: radius.control,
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
export function Progress({label, large = false, stage, stages}: {label: string; large?: boolean; stage?: number; stages?: readonly string[]}) {
  const c = useColors();
  return <OperationProgress label={label} status="İşlem sürüyor"
    accent={c.accent} ink={c.ink} muted={c.muted} surface={c.surface} track={c.sage}
    progress={reportedPercent(label)} large={large} stage={stage} stages={stages} />;
}
export function State({busy = false, error = false, text}: {busy?: boolean; error?: boolean; text: string}) {
  const c = useColors();
  if (busy && !error) return <Progress label={text} />;
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
    style={{ padding: 14, backgroundColor: error ? c.sand : c.sage, borderRadius: radius.control, gap: 8 }}>
    <T color={error ? c.danger : c.green}>{text}</T>
  </View>;
}
export const DemoLogin=React.createContext<(()=>void)|undefined>(undefined);
export function DemoFooter(){
  const login=React.useContext(DemoLogin);
  return login?<View style={{paddingHorizontal:12,paddingVertical:4}}>
    <Btn primary label="Sen de Hemen Akıllı Planlamaya Başla" on={login}/>
  </View>:null;
}
export function Sheet({
  scrollEnabled=true,
  title,
  close,
  children,
}: {
  title: string;
  scrollEnabled?:boolean;
  close: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  const edgeBack = useEdgeBack(close);
  return (
    <Modal visible animationType="slide" transparent onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' }}>
        <View
          {...edgeBack}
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
          <KeyboardScrollView scrollEnabled={scrollEnabled} automaticallyAdjustKeyboardInsets={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>{children}</KeyboardScrollView>
          <DemoFooter/>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

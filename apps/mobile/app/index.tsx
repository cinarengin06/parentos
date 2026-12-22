import {DemoLogin} from '../src/Design';
import {useLaunchReady} from '../src/Brand';
import { useColors } from '../src/Design';
import { Welcome } from '../src/Welcome';
import * as SecureStore from 'expo-secure-store';
import { clearReminders } from '../src/reminders';
import { Planner, demoStore } from '../src/Planner';
import { FamilyPlanner } from '../src/FamilyPlanner';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../src/supabase';
import { familyInput, validEmail, validToken } from '../../../packages/contracts/onboarding';

const EMAIL_LOGIN_ENABLED = false;

type Family = {
  id: string;
  name: string;
  children: { id: string; display_name: string; grade_level: number }[];
};
function Action({
  label,
  onPress,
  disabled,
  quiet = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  const c = useColors(),
    s = styles(c);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, quiet && s.quiet, (pressed || disabled) && s.dim]}
    >
      <Text style={[s.cta, quiet && s.link]}>{label}</Text>
    </Pressable>
  );
}
function useRequest() {
  const c = useColors(),
    s = styles(c);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(task: () => Promise<void>, message: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch {
      setError(message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    setError,
    feedback: (
      <>
        {busy && <ActivityIndicator color={c.ink} />}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
      </>
    ),
  };
}
function Login() {
  useLaunchReady(true);
  const c = useColors(),
    s = styles(c);
  const [demo, setDemo] = useState(false);
  const [intro, setIntro] = useState(()=>{
    try {return Platform.OS==='web' ? !globalThis.localStorage?.getItem('intro.v2') : !SecureStore.getItem('intro.v2');}
    catch {return true;}
  });
  function finish(){
    setIntro(false);
    try {if(Platform.OS==='web')globalThis.localStorage?.setItem('intro.v2','done');else SecureStore.setItem('intro.v2','done');}catch{}
  }
  const [store,resetStore] = useState(demoStore);
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState('');
  const [seconds, tick] = useState(0);
  const { busy, run, setError, feedback } = useRequest();
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => tick(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const send = () =>
    run(async () => {
      const address = email.trim();
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: 'parentos://auth/confirm' },
      });
      if (error) throw error;
      setSent(address);
      setCode('');
      tick(60);
    }, 'E-posta gönderilemedi. Adresi ve bağlantını kontrol edip biraz sonra tekrar dene.');
  const verify = () =>
    run(async () => {
      const { error, data } = await supabase.auth.verifyOtp({ email: sent, token: code, type: 'email' });
      if (error || !data.session) throw error;
    }, 'Kod doğrulanamadı. Bağlantını kontrol et ve en son gelen kodu kullan.');
  function startLogin(){
    finish();
    setDemo(false);
    resetStore(demoStore());
  }
  if (demo) return <DemoLogin.Provider value={startLogin}><Planner demo familyName="Yıldız" store={store} exit={startLogin} /></DemoLogin.Provider>;
  if (!EMAIL_LOGIN_ENABLED) return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Text style={s.brand}>Plan<Text style={{color:c.accent}}>imo</Text></Text>
      <Text style={s.title}>Giriş geçici olarak kapalı</Text>
      <Text style={s.body}>E-posta ile giriş Planimo’da şimdilik kullanılamıyor.</Text>
      <Action quiet disabled={busy} label="Örnek kullanım senaryoları" onPress={() => setDemo(true)} />
    </ScrollView>
  );
  if (intro && !sent) return <Welcome finish={finish} demo={()=>setDemo(true)}/>;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Text style={s.brand}>Plan<Text style={{color:c.accent}}>imo</Text></Text>
      <Text style={s.title}>{sent ? 'E-postanı kontrol et' : 'Planimo’ya hoş geldin'}</Text>
      <Text style={s.body}>
        {sent
          ? sent +
            ' adresine gelen son 6 haneli kodu gir.'
          : 'Giriş yapmak veya yeni hesap oluşturmak için e-posta adresini doğrula.'}
      </Text>
      {sent ? (
        <>
          <Text style={s.label}>Doğrulama kodu</Text>
          <TextInput
            accessibilityLabel="Doğrulama kodu"
            autoComplete="one-time-code"
            keyboardType="number-pad"
            editable={!busy}
            style={s.input}
            maxLength={6}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
          />
          {feedback}
          <Action label="Giriş yap" disabled={busy || !validToken(code)} onPress={verify} />
          <Action
            quiet
            label={seconds ? 'Yeniden göndermek için ' + seconds + ' sn bekle' : 'Tekrar gönder'}
            disabled={busy || seconds > 0}
            onPress={send}
          />
          <Action
            quiet
            label="E-postayı değiştir"
            disabled={busy}
            onPress={() => {
              setSent('');
              setCode('');
              setError('');
            }}
          />
        </>
      ) : (
        <>
          <Text style={s.label}>E-posta adresin</Text>
          <TextInput
            accessibilityLabel="E-posta adresin"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="veli@ornek.com"
            placeholderTextColor="#738481"
            style={s.input}
            editable={!busy}
            value={email}
            onChangeText={setEmail}
          />
          {feedback}
          <Action label="Kod gönder" onPress={send} disabled={busy || !validEmail(email)} />
        </>
      )}
      <Action quiet label="Gizlilik politikası" onPress={()=>void Linking.openURL('https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/privacy/').catch(()=>setError('Gizlilik sayfası açılamadı. lunaacademy2026@gmail.com adresinden ulaşabilirsin.'))}/>
      <Action quiet label="Destek" onPress={()=>void Linking.openURL('https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/support/').catch(()=>setError('Destek sayfası açılamadı. lunaacademy2026@gmail.com adresinden ulaşabilirsin.'))}/>
      {!sent && <Action quiet disabled={busy} label="Örnek kullanım senaryoları"  onPress={() => setDemo(true)} />}
    </ScrollView>
  );
}
function Household({ owner }: { owner: string }) {
  const [inviteCode,setInviteCode]=useState('');
  const [setup,setSetup]=useState(false);
  const c = useColors(),
    s = styles(c);
  const [first, setFirst] = useState(false);
  const [families, setFamilies] = useState<Family[] | null>(null);
  const [attempt, retry] = useState(0),
    [failed, setFailed] = useState(false);
  const [name, setName] = useState('Ailem'),
    [child, setChild] = useState(''),
    [grade, setGrade] = useState(0);
  const { busy, run, feedback } = useRequest();
  const input = familyInput(name, child, grade);
  function reload() {
    setFailed(false);
    setFamilies(null);
    retry((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let live = true;
    void supabase
      .from('families')
      .select('id,name,children(id,display_name,grade_level)')
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        clearTimeout(timeout);
        if (!live) return;
        if (error || !data) setFailed(true);
        else setFamilies(data);
      });
    return () => {
      live = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);
  const create = () =>
    run(async () => {
      if (!input) return;
      const { error } = await supabase.rpc('create_family_with_child', input);
      if (error && !error.message.includes('ALREADY_MEMBER')) throw error;
      setChild('');
      setGrade(0);
      setFirst(true);
      reload();
    }, 'Profil kaydedilemedi. Bağlantını kontrol edip tekrar dene.');
  const exit = () =>
    run(async () => {
      await clearReminders().catch(() => undefined);
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    }, 'Çıkış yapılamadı. Lütfen tekrar dene.');
  useLaunchReady(failed||!!families&&!families.length);
  if(!families&&!failed)return null;
  if(!families&&failed)return <View style={s.content}><Text style={s.title}>Planimo</Text><Text style={s.body}>Aile bilgilerine ulaşılamadı.</Text><Action label="Tekrar dene" onPress={reload}/></View>;
  if (families?.length) {
    const f = families[0];
    return (
      <>
        {feedback}
        <FamilyPlanner
          owner={owner}
          family={f.id}
          familyName={f.name}
          profiles={f.children}
          first={false}
          exit={exit}
          reload={() => {
            setFirst(false);
            reload();
          }}
        />
      </>
    );
  }
  if(families?.length===0&&!setup)return <ScrollView contentContainerStyle={[s.content,{gap:22}]}>
    <Text style={s.title}>Hoş geldin</Text>
    <Text style={s.body}>İlk okul kaydını ekleyerek başlayabilirsin.</Text>
    <View style={s.card}>
      <Text style={s.person}>Bugünün planı</Text>
      <Text style={s.body}>Henüz bir kayıt yok. Eklediğin işler burada görünecek.</Text>
    </View>
    <Action label="＋ İlk kaydını ekle" onPress={()=>setSetup(true)}/>
    <Text style={s.body}>Ders programı, akademik takvim, okul duyurusu veya sınav konuları ekleyebilirsin. Önce kaydın hangi çocuğa ait olduğunu belirleyeceğiz.</Text>
    <Action quiet label="Davet koduyla aileye katıl" onPress={()=>setSetup(true)}/>
  </ScrollView>;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Action quiet label="Ana sayfaya dön" onPress={()=>setSetup(false)}/>
      <Text style={s.title}>Bir aileye katıl</Text>
      <TextInput style={s.input} accessibilityLabel="Ebeveyn davet kodu" placeholder="Davet kodu" value={inviteCode} onChangeText={setInviteCode} autoCapitalize="none"/>
      <Action label="Davetle katıl" disabled={busy||!inviteCode.trim()} onPress={()=>run(async()=>{
        const {error}=await supabase.rpc('accept_parent_invite',{p_token:inviteCode.trim()});
        if(error)throw error;
        reload();
      },'Davet kabul edilemedi. Kodu, süreyi ve giriş yaptığın e-posta adresini kontrol et.')}/>

      {failed ? (
        <>
          <Text style={s.body}>Aile bilgilerine ulaşamadık.</Text>
          <Action label="Tekrar dene" onPress={reload} />
        </>
      ) : !families ? (
        <ActivityIndicator accessibilityLabel="Profil yükleniyor" />
      ) : (
        <>
          <Text style={s.title}>Aileni tanıyalım</Text>
          <Text style={s.body}>Çocuğun için bir takma ad yeterli. Soyadı ve okul bilgisi gerekmez.</Text>
          <Text style={s.label}>Aile adı</Text>
          <TextInput
            accessibilityLabel="Aile adı"
            value={name}
            maxLength={100}
            editable={!busy}
            onChangeText={setName}
            style={s.input}
          />
          <Text style={s.label}>Çocuğun takma adı</Text>
          <TextInput
            accessibilityLabel="Çocuğun takma adı"
            value={child}
            maxLength={80}
            editable={!busy}
            onChangeText={setChild}
            style={s.input}
          />
          <Text style={s.label}>Kaçıncı sınıfta?</Text>
          {[1, 5].map((start) => (
            <View style={s.row} key={start}>
              {[0, 1, 2, 3].map((i) => {
                const n = start + i;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={n + '. sınıf'}
                    accessibilityState={{ selected: n === grade }}
                    disabled={busy}
                    onPress={() => setGrade(n)}
                    style={[s.choice, n === grade && s.selected]}
                  >
                    <Text style={n === grade ? [s.cta,{color:c.white}] : s.label}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Action label="Profili oluştur" disabled={!input || busy} onPress={create} />
        </>
      )}
      {feedback}
      <Action quiet label="Çıkış yap" disabled={busy} onPress={exit} />
    </ScrollView>
  );
}
export default function Home() {
  const c = useColors(),
    s = styles(c);
  const [uid, setUid] = useState<string | null>();
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => setUid(session?.user.id ?? null));
    return () => subscription.unsubscribe();
  }, []);
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {uid === undefined ? (
          null
        ) : uid ? (
          <Household owner={uid} key={uid} />
        ) : (
          <Login />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = (c: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: c.bg },
    content: { padding: 24, gap: 14, width: '100%', maxWidth: 520, alignSelf: 'center' },
    brand: { fontFamily: 'Nunito', fontSize: 23, color: c.green, marginBottom: 24 },
    accent: { color: c.gold },
    title: { fontSize: 32, fontFamily: 'Nunito', letterSpacing: -1, color: c.ink },
    body: { fontSize: 17, lineHeight: 25, color: c.muted },
    label: { fontSize: 16, fontFamily: 'InterBold', color: c.ink },
    input: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      color: c.ink,
      borderRadius: 14,
      padding: 16,
      fontSize: 18,
    },
    button: { backgroundColor: c.accent, padding: 16, borderRadius: 16, alignItems: 'center' },
    quiet: { backgroundColor: 'transparent' },
    cta: { color: c.onAccent, fontFamily:'InterBold', fontSize: 17 },
    link: { color: c.ink },
    dim: { opacity: 0.55 },
    row: { flexDirection: 'row', gap: 10 },
    choice: {
      flex: 1,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: c.sage,
    },
    selected: { backgroundColor: c.hero },
    group: { gap: 14 },
    card: { padding: 22, borderRadius: 22, gap: 6, backgroundColor: c.sage },
    person: { fontSize: 23, fontFamily: 'Nunito', color: c.ink },
    error: { color: c.danger, fontSize: 16 },
  });

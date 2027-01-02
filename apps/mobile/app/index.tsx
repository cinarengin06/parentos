import {TermsModal} from '../src/Legal';
import {Wordmark} from '../src/Wordmark';
import { KeyboardScrollView, KeyboardTextInput } from "../src/KeyboardForm";
import {DemoLogin} from '../src/Design';
import {useLaunchReady} from '../src/Brand';
import { Progress, useColors } from '../src/Design';
import { Welcome } from '../src/Welcome';
import * as SecureStore from 'expo-secure-store';
import { clearReminders } from '../src/reminders';
import { Planner, demoStore } from '../src/Planner';
import { FamilyPlanner } from '../src/FamilyPlanner';
import { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../src/supabase';
import { validEmail, validToken } from '../../../packages/contracts/onboarding';

const EMAIL_LOGIN_ENABLED = true;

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
        {busy && <Progress label="İşlem yapılıyor…" />}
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
  const [method,setMethod]=useState<''|'email'|'family'>('');
  const [familyCode,setFamilyCode]=useState('');
  const [legalAccepted,setLegalAccepted]=useState(false);
  const [termsOpen,setTermsOpen]=useState(false);
  const [store,resetStore] = useState(demoStore);
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState('');
  const [reviewPassword,setReviewPassword]=useState('');
  const reviewLogin=!sent&&email.trim().toLowerCase()==='lunaacademy2026+plano-review@gmail.com';
  const [seconds, tick] = useState(0);
  const { busy, run, setError, feedback } = useRequest();
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => tick(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const send = () => {
    if (!legalAccepted || (reviewLogin && !reviewPassword)) return;
    void run(async () => {
      const address = email.trim();
      if(reviewLogin){
        const {data,error}=await supabase.auth.signInWithPassword({email:address.toLowerCase(),password:reviewPassword});
        if(error||!data.session)throw Error('SIGN_IN_FAILED');
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: 'parentos://auth/confirm' },
      });
      if (error) throw error;
      setSent(address);
      setCode('');
      tick(60);
    }, reviewLogin?'Giriş yapılamadı. E-posta ve parolayı kontrol edin.':'E-posta gönderilemedi. Adresi ve bağlantını kontrol edip biraz sonra tekrar dene.');
  };
  const verify = () => {
    if (!legalAccepted) return;
    void run(async () => {
      const { error, data } = await supabase.auth.verifyOtp({ email: sent, token: code, type: 'email' });
      if (error || !data.session) throw error;
    }, 'Kod doğrulanamadı. Bağlantını kontrol et ve en son gelen kodu kullan.');
  };
  function chooseMethod(next: 'email' | 'family' | '') {
    setMethod(next);
    setSent('');
    setCode('');
    setFamilyCode('');
    setReviewPassword('');
    setError('');
  }
  const legalConsent = (
    <>
      <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
        <Pressable accessibilityRole="checkbox"
          accessibilityLabel="Kullanım Koşullarını kabul ediyorum, Gizlilik Politikasını okudum"
          accessibilityState={{checked:legalAccepted,disabled:busy}}
          disabled={busy} onPress={()=>setLegalAccepted(v=>!v)}
          style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
          <View style={{width:20,height:20,borderWidth:1.5,borderColor:c.accent,borderRadius:5,
            backgroundColor:legalAccepted?c.accent:'transparent',alignItems:'center',justifyContent:'center'}}>
            {legalAccepted&&<Text style={{color:c.onAccent,fontSize:15,fontWeight:'600'}}>✓</Text>}
          </View>
        </Pressable>
        <Text style={[s.body,{flex:1,fontSize:13,lineHeight:20}]}>
          <Text accessibilityRole="link" style={{color:c.ink,textDecorationLine:'underline'}} onPress={()=>setTermsOpen(true)}>Kullanım Koşulları</Text>’nı kabul ediyorum, <Text accessibilityRole="link" style={{color:c.ink,textDecorationLine:'underline'}} onPress={()=>void Linking.openURL('https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/privacy/').catch(()=>setError('Gizlilik sayfası açılamadı.'))}>Gizlilik Politikası</Text>’nı okudum.
        </Text>
      </View>
      <TermsModal open={termsOpen} close={()=>setTermsOpen(false)}/>
    </>
  );
  function startLogin(){
    chooseMethod('');
    setDemo(false);
    resetStore(demoStore());
  }
  if (demo) return <DemoLogin.Provider value={startLogin}><Planner demo familyName="Yıldız" store={store} exit={startLogin} /></DemoLogin.Provider>;
  if (!EMAIL_LOGIN_ENABLED) return (
    <KeyboardScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Action quiet label="Geri" onPress={()=>{setMethod('');setSent('');setError('')}}/>
      <Text style={s.brand}><Wordmark/></Text>
      <Text style={s.title}>Giriş geçici olarak kapalı</Text>
      <Text style={s.body}>E-posta ile giriş <Wordmark/>’da şimdilik kullanılamıyor.</Text>
      <Action quiet disabled={busy} label="Örnek kullanım senaryoları" onPress={() => setDemo(true)} />
    </KeyboardScrollView>
  );
  if (!method) return <Welcome email={()=>chooseMethod('email')} family={()=>chooseMethod('family')} demo={()=>setDemo(true)}/>;
  if(method==='family')return <KeyboardScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Action quiet label="Geri" disabled={busy} onPress={()=>chooseMethod('')}/>
    <Text style={s.brand}><Wordmark/></Text>
    <Text style={s.title}>Aile kodu ile giriş</Text>
    <Text style={s.body}>Ailenizin paylaştığı 6 haneli kodu girin.</Text>
    <KeyboardTextInput accessibilityLabel="Aile kodu" keyboardType="number-pad" maxLength={6}
      placeholder="000000" placeholderTextColor={c.muted} autoComplete="off"
      value={familyCode} onChangeText={v=>setFamilyCode(v.replace(/\D/g,'').slice(0,6))} editable={!busy} style={s.input}/>
    {legalConsent}
    {feedback}
    <Action label="Aileye katıl" disabled={busy||!legalAccepted||familyCode.length!==6} onPress={()=>{if(!legalAccepted)return;void run(async()=>{
      const {data,error}=await supabase.functions.invoke('family-login',{body:{pin:familyCode}});
      if(error||!data?.access_token||!data?.refresh_token)throw error||Error('INVALID_CODE');
      const session=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
      if(session.error)throw session.error;
    },'Kod kullanılamadı. Kodu ve geçerlilik süresini kontrol edin.')}}/>
    <Action quiet label="E-posta ile giriş yap" disabled={busy} onPress={()=>chooseMethod('email')}/>
  </KeyboardScrollView>;
  return (
    <KeyboardScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Action quiet label="Geri" disabled={busy} onPress={()=>chooseMethod('')}/>
      <Text style={s.brand}><Wordmark/></Text>
      <Text style={s.title}>{sent ? 'E-postanı kontrol et' : <><Wordmark/>’ya hoş geldin</>}</Text>
      <Action label="Aile kodun var mı? Aile koduyla giriş" disabled={busy} onPress={()=>chooseMethod('family')}/>
      <Text style={s.body}>
        {sent
          ? sent +
            ' adresine gelen son 6 haneli kodu gir.'
          : 'Giriş yapmak veya yeni hesap oluşturmak için e-posta adresini doğrula.'}
      </Text>
      {sent ? (
        <>
          <Text style={s.label}>Doğrulama kodu</Text>
          <KeyboardTextInput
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
          <Action label="Giriş yap" disabled={busy || !legalAccepted || !validToken(code)} onPress={verify} />
          <Action
            quiet
            label={seconds ? 'Yeniden göndermek için ' + seconds + ' sn bekle' : 'Tekrar gönder'}
            disabled={busy || !legalAccepted || seconds > 0}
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
          <KeyboardTextInput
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
            onChangeText={v=>{setEmail(v);setReviewPassword('')}}
          />
          {reviewLogin&&<>
            <Text style={s.label}>Parola</Text>
            <KeyboardTextInput accessibilityLabel="Parola" style={s.input} editable={!busy}
              value={reviewPassword} onChangeText={setReviewPassword} secureTextEntry
              autoCapitalize="none" autoCorrect={false} textContentType="password" autoComplete="current-password"/>
          </>}
          {legalConsent}
          {feedback}
          <Action label={reviewLogin?"Giriş yap":"Kod gönder"} onPress={send} disabled={busy || !legalAccepted || !validEmail(email) || (reviewLogin&&!reviewPassword)} />
        </>
      )}
      <Action quiet label="Gizlilik politikası" onPress={()=>void Linking.openURL('https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/privacy/').catch(()=>setError('Gizlilik sayfası açılamadı. lunaacademy2026@gmail.com adresinden ulaşabilirsin.'))}/>
      <Action quiet label="Destek" onPress={()=>void Linking.openURL('https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/support/').catch(()=>setError('Destek sayfası açılamadı. lunaacademy2026@gmail.com adresinden ulaşabilirsin.'))}/>
      {!sent && <Action quiet disabled={busy} label="Örnek kullanım senaryoları"  onPress={() => setDemo(true)} />}
    </KeyboardScrollView>
  );
}
function Household({ owner }: { owner: string }) {
  const base = useColors();
  const [first, setFirst] = useState(false);
  const [relationship,setRelationship]=useState('');
  const [memberships,setMemberships]=useState<
    {family_id:string;relationship:string|null}[]
  >([]);

  const [onboarding,setOnboarding]=useState<number|null>(null);
  const [families, setFamilies] = useState<Family[] | null>(null);
  const [attempt, retry] = useState(0),
    [failed, setFailed] = useState(false);
  const [name, setName] = useState('Ailem'),
    [child, setChild] = useState(''),
    [grade, setGrade] = useState(0),
    [school,setSchool]=useState(''),[age,setAge]=useState('');
  const c = families?.length ? base : {...base,bg:'#F6F5EF',surface:'#FFFFFF',ink:'#25312D',green:'#284D46',hero:'#284D46',sage:'#E4ECE4',muted:'#53645D',border:'#D8E1D8'};
  const s=styles(c);
  const en=(Intl.DateTimeFormat().resolvedOptions().locale||'tr').toLowerCase().startsWith('en');
  const { busy, run, feedback } = useRequest();
  const input = name.trim().length>0 && name.trim().length<=100 && child.trim().length>0 && child.trim().length<=80 &&
    (!age || (/^\d{1,2}$/.test(age)&&Number(age)<=18));
  function reload() {
    setFailed(false);
    setFamilies(null);
    retry((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let live = true;
    void Promise.all([
      supabase.from('families').select('id,name,children(id,display_name,grade_level)').abortSignal(controller.signal),
      supabase.from('profiles').select('onboarding_step').eq('user_id',owner).abortSignal(controller.signal).maybeSingle(),
      supabase.from('family_members')
        .select('family_id,relationship')
        .eq('user_id',owner)
        .eq('status','active')
        .abortSignal(controller.signal),
    ]).then(([familyResult,profileResult,memberResult])=>{
      clearTimeout(timeout);
      if(!live)return;
      if(memberResult.error||familyResult.error||!familyResult.data||(profileResult.error&&profileResult.error.code!=='42703'))setFailed(true);
      else{
        setFamilies((familyResult.data as Family[]).map((f:Family)=>({...f,children:(f.children||[]).map((c:Family['children'][number])=>({...c,grade_level:c.grade_level??0}))})));
        setOnboarding(profileResult.data?.onboarding_step??null);
        setMemberships(memberResult.data||[]);
      }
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
      const { error } = await supabase.rpc('create_family_with_profile', {
        p_name:name.trim(),p_child:child.trim(),p_grade:grade||null,p_school:school.trim()||null,p_age:age?Number(age):null,
      });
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
  useLaunchReady(failed||!!families&&(
    !families.length||
    !memberships.find(m=>m.family_id===families[0]?.id)?.relationship
  ));
  if(!families&&!failed)return null;
  if(!families&&failed)return <View style={s.content}><Text style={s.title}><Wordmark/></Text><Text style={s.body}>Aile bilgilerine ulaşılamadı.</Text><Action label="Tekrar dene" onPress={reload}/></View>;
  if (families?.length) {
    const f = families[0];
    const membership=memberships.find(m=>m.family_id===f.id);

    if(!membership?.relationship)return (
      <KeyboardScrollView contentContainerStyle={s.content}>
        <Text style={s.brand}><Wordmark/></Text>
        <Text style={s.title}>Ailedeki rolün nedir?</Text>
        <Text style={s.body}>Aile üyelerine gönderilen bildirimlerde seni doğru tanıtalım.</Text>
        {['Babayım','Anneyim','Çocuğum'].map(role=>
          <Pressable key={role}
            accessibilityRole="button"
            accessibilityState={{selected:relationship===role}}
            disabled={busy}
            onPress={()=>setRelationship(role)}
            style={[s.choice,relationship===role&&s.selected]}>
            <Text style={relationship===role?[s.cta,{color:c.white}]:s.label}>
              {role}
            </Text>
          </Pressable>
        )}
        {feedback}
        <Action label="Devam et" disabled={busy||!relationship}
          onPress={()=>run(async()=>{
            const {error}=await supabase.rpc('set_my_family_relationship',{
              p_family:f.id,p_relationship:relationship
            });
            if(error)throw error;
            reload();
          },'Aile ilişkin kaydedilemedi. Tekrar dene.')}/>
        <Text style={s.body}>Bu seçim aile içindeki yetkilerini değiştirmez.</Text>
        <Action quiet label="Çıkış yap" disabled={busy} onPress={exit}/>
      </KeyboardScrollView>
    );
    return (
      <>
        {feedback}
        <FamilyPlanner
          owner={owner}
          family={f.id}
          familyName={f.name}
          profiles={f.children}
          first={first}
          onboardingStep={onboarding}
          onOnboardingStep={async step=>{
            const {error}=await supabase.rpc('advance_onboarding',{p_step:step});
            if(error)throw error;
            setOnboarding(step);
          }}
          exit={exit}
          reload={() => {
            setFirst(false);
            reload();
          }}
        />
      </>
    );
  }
  return (
    <KeyboardScrollView style={{backgroundColor:'#F6F5EF'}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      {failed ? (
        <>
          <Text style={s.body}>Aile bilgilerine ulaşamadık.</Text>
          <Action label="Tekrar dene" onPress={reload} />
        </>
      ) : !families ? (
        <Progress label="Profil yükleniyor…" large />
      ) : (
        <>
          <Text style={s.title}>{en?"Let’s meet your family":"Aileni tanıyalım"}</Text>
          <Text style={s.body}>{en?"What should we call your family? Add your child’s details.":"Ailenizi ne diye kaydedelim? Çocuğunuzun bilgilerini ekleyin."}</Text>
          <Text style={s.label}>{en?"Family name":"Aile adı"}</Text>
          <KeyboardTextInput
            accessibilityLabel="Aile adı"
            value={name}
            maxLength={100}
            editable={!busy}
            onChangeText={setName}
            style={s.input}
          />
          <Text style={s.label}>{en?"Child’s full name":"Çocuğun adı soyadı"}</Text>
          <KeyboardTextInput
            accessibilityLabel="Çocuğun adı soyadı"
            value={child}
            maxLength={80}
            editable={!busy}
            onChangeText={setChild}
            style={s.input}
          />
          <Text style={s.label}>{en?"School · optional":"Okulu · isteğe bağlı"}</Text>
          <KeyboardTextInput accessibilityLabel="Okulu" value={school} onChangeText={setSchool} editable={!busy} maxLength={160} style={s.input}/>
          <Text style={s.label}>{en?"Age · optional":"Yaşı · isteğe bağlı"}</Text>
          <KeyboardTextInput accessibilityLabel="Yaşı" value={age} onChangeText={v=>setAge(v.replace(/\D/g,'').slice(0,2))} keyboardType="number-pad" editable={!busy} style={s.input}/>
          <Text style={s.label}>{en?"Grade · optional":"Sınıfı · isteğe bağlı"}</Text>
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
                    onPress={() => setGrade(grade===n?0:n)}
                    style={[s.choice, n === grade && s.selected]}
                  >
                    <Text style={n === grade ? [s.cta,{color:c.white}] : s.label}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable accessibilityRole="button" disabled={!input||busy} onPress={create} style={{backgroundColor:'#284D46',padding:16,borderRadius:26,alignItems:'center',opacity:!input||busy?0.5:1}}>
            <Text style={{color:'#FFFFFF',fontSize:17,fontWeight:'700'}}>{en?'Save profile':'Kaydet'}</Text>
          </Pressable>
        </>
      )}
      {feedback}
      <Action quiet label="Çıkış yap" disabled={busy} onPress={exit} />
    </KeyboardScrollView>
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
        {uid === undefined ? (
          null
        ) : uid ? (
          <Household owner={uid} key={uid} />
        ) : (
          <Login />
        )}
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

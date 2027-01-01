import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
import {requireOptionalNativeModule} from 'expo';
import * as Picker from 'expo-image-picker';
import {File,Paths} from 'expo-file-system';
import {supabase} from './supabase';

type Photos=Record<string,string>;
export function usePortraits(family:string|undefined,visible:boolean){
  const [photos,setPhotos]=useState<Photos>({});
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  useEffect(()=>{setPhotos({});setError('');},[family]);
  useEffect(()=>{
    if(!family||!visible)return;
    let current=true;
    async function load(){
      const {data,error}=await supabase.from('child_portraits').select('child_id,jpeg').eq('family_id',family);
      if(!current)return;
      if(error){setError('Profil fotoğrafları yüklenemedi.');return;}
      setPhotos(Object.fromEntries(data.map(p=>[p.child_id,p.jpeg])));
      setError('');
    }
    void load().catch(()=>{if(current)setError('Profil fotoğrafları yüklenemedi.');});
    const sub=AppState.addEventListener('change',s=>{if(s==='active')refresh(v=>v+1);});
    return ()=>{current=false;sub.remove();};
  },[family,visible,revision]);

  async function change(child:string,remove=false){
    if(!family||!child||pending)return;
    setPending(true);
    setError('');
    try{
      if(remove){
        await supabase.from('child_portraits').delete().eq('family_id',family).eq('child_id',child).throwOnError();
      }else{
        const reader=requireOptionalNativeModule<{portrait:(uri:string)=>Promise<string>}>('NoticeReader');
        if(!reader?.portrait){setError('Fotoğraf eklemek için uygulamayı güncelle.');return;}
        const picked=await Picker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.9});
        if(picked.canceled)return;
        const uri=picked.assets[0].uri;
        let jpeg:string;
        try{ jpeg=await reader.portrait(uri); }
        finally{
          if(uri.startsWith(Paths.cache.uri.replace(/\/$/,'')+'/')){
            try{const file=new File(uri);if(file.exists)file.delete();}catch{}
          }
        }
        await supabase.from('child_portraits').upsert({family_id:family,child_id:child,jpeg},{onConflict:'child_id'}).throwOnError();
      }
      refresh(v=>v+1);
    }catch{setError(remove?'Fotoğraf kaldırılamadı.':'Fotoğraf kaydedilemedi. Tekrar dene.');}
    finally{setPending(false);}
  }
  return {photos,pending,error,change};
}

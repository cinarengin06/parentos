import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { File, Directory, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as Sharing from 'expo-sharing';
import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { bytesToHex, hexToBytes, utf8ToBytes, bytesToUtf8, concatBytes } from '@noble/ciphers/utils';
import { Btn, Box, Sheet, State, T } from './Design';
import type { Original } from './readNotice';

const directory = (owner: string) => new Directory(Paths.document, 'notices-' + owner);
async function keyFor(owner: string, create = false) {
  const name = 'notice-key-' + owner;
  const stored = await SecureStore.getItemAsync(name);
  if (stored) return hexToBytes(stored);
  if (!create) throw Error('NO_KEY');
  const key = await Crypto.getRandomBytesAsync(32);
  await SecureStore.setItemAsync(name, bytesToHex(key), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}
export async function retain(owner: string, original: Original) {
  const dir = directory(owner);
  if (!dir.exists) dir.create({ idempotent: true });
  const key = await keyFor(owner, true);
  const content = original.uri ? await new File(original.uri).bytes() : utf8ToBytes(original.text);
  const ext = original.pdf ? 'pdf' : !original.uri ? 'txt' : content[0] === 137 ? 'png' : 'jpg';
  const id = bytesToHex(
    new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(content))),
  );
  const file = new File(dir, id + '.' + ext + '.enc');
  if (file.exists) return;
  const nonce = await Crypto.getRandomBytesAsync(24);
  const encrypted = xchacha20poly1305(key, nonce, utf8ToBytes(file.name)).encrypt(content);
  file.write(concatBytes(nonce, encrypted));
}
export function Archive({ owner }: { owner: string }) {
  const [files, setFiles] = useState<File[]>([]),
    [text, setText] = useState(''),
    [preview, setPreview] = useState<File>(),
    [error, setError] = useState('');
  function list() {
    const dir = directory(owner);
    setFiles(
      dir.exists
        ? dir
            .list()
            .filter((f): f is File => f instanceof File && f.name.endsWith('.enc'))
            .sort((a, b) => (b.modificationTime || 0) - (a.modificationTime || 0))
        : [],
    );
  }
  useEffect(() => {
    list();
  }, [owner]);
  useEffect(
    () => () => {
      if (preview?.exists) preview.delete();
    },
    [preview],
  );
  async function open(file: File) {
    setError('');
    try {
      const bytes = await file.bytes(),
        ext = file.name.split('.')[1];
      const plain = xchacha20poly1305(
        await keyFor(owner),
        bytes.slice(0, 24),
        utf8ToBytes(file.name),
      ).decrypt(bytes.slice(24));
      if (ext === 'txt') {
        setText(bytesToUtf8(plain));
        return;
      }
      const copy = new File(Paths.cache, Crypto.randomUUID() + '.' + ext);
      copy.write(plain);
      if (ext === 'pdf') {
        try {
          await Sharing.shareAsync(copy.uri, { dialogTitle: 'PDF görüntüle veya paylaş' });
        } finally {
          if (copy.exists) copy.delete();
        }
      } else setPreview(copy);
    } catch {
      setError('Belge açılamadı.');
    }
  }
  return (
    <Box>
      <T kind="section">Cihazda tutulan belgeler</T>
      {!files.length && <T>Henüz belge saklamadın.</T>}
      {!!error && <State text={error} error />}
      {files.map((file, i) => (
        <View key={file.name} style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <Pressable style={{flex:1,minHeight:48,justifyContent:'center'}} accessibilityRole="button"
            accessibilityHint="Belgeyi açar" onPress={()=>void open(file)}>
            <T>{i+1}. {(file.name.split('.')[1]||'Belge').toUpperCase()}</T>
            <T kind="small">{file.modificationTime ? new Date(file.modificationTime).toLocaleString('tr-TR') : ''}</T>
          </Pressable>
          <Btn
            compact
            label="Sil"
            on={() =>
              Alert.alert('Bu belge kalıcı olarak silinsin mi?', 'Plandaki kayıtlar korunur.', [
                { text: 'Vazgeç', style: 'cancel' },
                {
                  text: 'Sil',
                  style: 'destructive',
                  onPress: () => {
                    try { file.delete(); list(); setError(''); } catch { setError('Belge silinemedi.'); }
                  },
                },
              ])
            }
          />
        </View>
      ))}
      {text || preview ? (
        <Sheet
          title="Orijinal"
          close={() => {
            setPreview(undefined);
            setText('');
          }}
        >
          {preview ? (
            <Image
              source={{ uri: preview.uri }}
              style={{ height: 420 }}
              resizeMode="contain"
              accessibilityLabel="Arşivdeki duyuru"
            />
          ) : (
            <T>{text}</T>
          )}
        </Sheet>
      ) : null}
    </Box>
  );
}

import type { Book } from './school';
export async function loadBook(owner:string):Promise<Book|undefined>{
  const file=new File(Paths.document,'school-'+owner+'.enc');
  if(!file.exists)return;
  const data=await file.bytes();
  const plain=xchacha20poly1305(await keyFor('school-'+owner),data.slice(0,24),utf8ToBytes(file.name)).decrypt(data.slice(24));
  return JSON.parse(bytesToUtf8(plain));
}
export async function saveBook(owner:string,book:Book){
  const file=new File(Paths.document,'school-'+owner+'.enc');
  const nonce=await Crypto.getRandomBytesAsync(24);
  const cipher=xchacha20poly1305(await keyFor('school-'+owner,true),nonce,utf8ToBytes(file.name));
  file.write(concatBytes(nonce,cipher.encrypt(utf8ToBytes(JSON.stringify(book)))));
}

export async function deleteLocalAccount(owner:string){
  const dir=directory(owner);
  if(dir.exists)dir.delete();
  const book=new File(Paths.document,'school-'+owner+'.enc');
  if(book.exists)book.delete();
  await SecureStore.deleteItemAsync('notice-key-'+owner);
  await SecureStore.deleteItemAsync('notice-key-school-'+owner);
}

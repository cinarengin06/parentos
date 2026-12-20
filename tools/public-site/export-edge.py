from pathlib import Path
from html.parser import HTMLParser
import json
class Plain(HTMLParser):
 def __init__(self):
  super().__init__();self.active=False;self.skip=False;self.lines=[]
 def handle_starttag(self,t,a):
  if t=='main':self.active=True
  if t in ['h1','h2','p','li','div','ol','ul','br'] and self.active:self.lines.append('\n')
 def handle_data(self,text):
  if self.active:self.lines.append(text)
 def handle_endtag(self,t):
  if t=='main':self.active=False
  if self.active and t in ['h1','h2','p','li']:self.lines.append('\n')
root=Path(__file__).resolve().parents[2]
pages={}
for slug in ['privacy','support','delete-account']:
 p=Plain();p.feed((Path(__file__).parent/'dist'/slug/'index.html').read_text())
 pages[slug]='Planimo · '+{'privacy':'Gizlilik politikası','support':'Destek','delete-account':'Hesap silme'}[slug]+'\n\n'+'\n'.join(line.strip() for line in ''.join(p.lines).splitlines() if line.strip())+'\n\nYayıncı ve veri sorumlusu Murat Engin\nİletişim lunaacademy2026@gmail.com\n'
pages['privacy']+='\nHizmet sağlayıcı politikaları\nhttps://supabase.com/privacy\nhttps://ai.google.dev/gemini-api/terms\nhttps://policies.google.com/privacy\nhttps://open-meteo.com/en/terms\n'
out=root/'supabase/functions/public-info/index.ts'
out.write_text('const pages:Record<string,string>='+json.dumps(pages,ensure_ascii=False)+';\n'+"""
Deno.serve(req=>{
 if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const url=new URL(req.url),last=url.pathname.split('/').filter(Boolean).pop()||'privacy';
 const page=url.searchParams.get('page')||(last==='public-info'?'privacy':last);
 const text=pages[page];
 if(!text)return new Response('Planimo • Sayfa bulunamadı',{status:404});
 return new Response(req.method==='HEAD'?null:text,{headers:{
  'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600',
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'
 }});
});
""")

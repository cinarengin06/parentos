from html.parser import HTMLParser
from pathlib import Path
import json
class Sections(HTMLParser):
 def __init__(self):
  super().__init__();self.main=False;self.in_tag=False;self.parts=[];self.current=''
 def handle_starttag(self,tag,attrs):
  if tag=='main':self.main=True
  if self.main and tag in ['h1','h2','p','li']:
   self.in_tag=True;self.current='';self.tag=tag
 def handle_data(self,data):
  if self.main and self.in_tag:self.current+=data
 def handle_endtag(self,tag):
  if tag=='main':self.main=False
  if self.in_tag and tag==getattr(self,'tag',''):
   text=self.current.strip()
   if text:self.parts.append({'heading':tag in ['h1','h2'],'text':text})
   self.in_tag=False
p=Sections();p.feed((Path(__file__).parent/'dist/privacy/index.html').read_text())
target=Path(__file__).resolve().parents[2]/'apps/mobile/src/privacy-policy.json'
target.write_text(json.dumps(p.parts,ensure_ascii=False,indent=2)+'\n')

"""Offline Dribl MHTML reader. Requires beautifulsoup4."""
import base64
import email
from email import policy
from datetime import datetime
from urllib.parse import urlparse, parse_qs
import re
from bs4 import BeautifulSoup

def read_archive(path):
    with open(path,'rb') as f:
        msg=email.message_from_binary_file(f,policy=policy.default)
    part=next(p for p in msg.walk() if p.get_content_type()=='text/html')
    return BeautifulSoup(part.get_content(),'html.parser'), str(msg.get('Snapshot-Content-Location',''))

def txt(node):
    return ' '.join(node.get_text(' ',strip=True).split())

def fixtures(soup):
    out={}
    for card in soup.select('[id^="fixture-"]'):
        teams=card.select('span.text-level-1.tw-font-medium')
        if len(teams)!=2: raise ValueError('Unexpected team structure')
        date=card.select_one('div.text-level-1')
        kickoff=card.select_one('.text-level-3.pt-2')
        score=next((re.fullmatch(r'(\d+)\s*-\s*(\d+)',v.strip()) for v in card.stripped_strings if re.fullmatch(r'\d+\s*-\s*\d+',v.strip())),None)
        round_=next((v for v in card.stripped_strings if re.fullmatch(r'Round \d+',v.strip())),None)
        venue=card.select_one('.text-level-3-anchor')
        key=card['id'][8:]
        item=dict(fixture_id=key,home=txt(teams[0]),away=txt(teams[1]),date=datetime.strptime(txt(date),'%a %d %b %Y').date().isoformat(),kickoff=txt(kickoff) if kickoff else None,round=round_,venue=txt(venue) if venue else None,score=[int(x) for x in score.groups()] if score else None)
        if key in out and out[key]!=item: raise ValueError('Conflicting fixture duplicate')
        out[key]=item
    return list(out.values())

def standings(soup):
    out=[]
    for row in soup.select('tr'):
        if not row.select_one('.default-ladder-m'): continue
        cells=[txt(c) for c in row.find_all('td',recursive=False)]
        if len(cells)<12: raise ValueError('Unexpected ladder columns')
        out.append(dict(rank=int(cells[0]),team=cells[1],played=int(cells[2]),wins=int(cells[3]),draws=int(cells[4]),losses=int(cells[5]),goal_difference=int(cells[10]),points=int(cells[11])))
    return out

def event_type(event):
    img=event.select_one('img'); src=img.get('src','') if img else ''
    if re.search(r'/ball-black\.[\w]+\.svg$',urlparse(src).path): return 'goal'
    if src.startswith('data:image/svg+xml;base64,'):
        try: svg=base64.b64decode(src.split(',',1)[1]).decode()
        except (ValueError,UnicodeError): return 'unknown'
        if '#f2c453' in svg.lower() and '<rect' in svg: return 'yellow_card'
    return 'unknown'

def player_events(soup,member_id):
    out=[]; seen=set()
    for a in soup.select('a.match-link[href]'):
        if parse_qs(urlparse(a['href']).query).get('m')!=[member_id]: continue
        row=a.parent.parent
        if id(row) in seen: continue
        seen.add(id(row))
        for e in row.select('.goal'):
            out.append(dict(type=event_type(e),minute=txt(e)))
    return out

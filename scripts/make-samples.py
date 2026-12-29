# Renders the fictional evidence screenshots in samples/. Every name, id and
# marketplace here is invented for the demo.
import json, sys
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
FB = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
def font(sz, b=False):
    try: return ImageFont.truetype(FB if b else F, sz)
    except Exception: return ImageFont.load_default()
BG=(12,16,24); PANEL=(22,30,42); TXT=(230,236,242); MUT=(140,155,170)
def card(name, title, brand, color, rows, stamp, stamp_color):
    im = Image.new('RGB', (1100, 720), BG); d = ImageDraw.Draw(im)
    d.rectangle([0,0,1100,70], fill=PANEL); d.text((32,20), brand, font=font(26,True), fill=color)
    d.text((780,26), 'DEMO · FICTIONAL', font=font(18), fill=MUT)
    d.text((32,100), title, font=font(34,True), fill=TXT)
    y=170
    for k,v in rows:
        d.text((40,y), k, font=font(22), fill=MUT); d.text((330,y), v, font=font(24,True), fill=TXT); y+=54
    d.rounded_rectangle([760,560,1060,660], radius=14, outline=stamp_color, width=4)
    d.text((790,590), stamp, font=font(32,True), fill=stamp_color)
    im.save(f'samples/{name}.png', optimize=True)
GRN=(185,242,91); RED=(242,62,82); CY=(0,217,239)
card('job-01-accepted','Work order WO-54-DEMO-0001','GRIDMARKET',CY,[
 ('Work order','WO-54-DEMO-0001'),('Task','Summarize 40 vendor contracts'),('Agent','scribe-07 (Lumen Labs)'),
 ('Delivered','v3 · sha 9f2c1e · on time'),('Accepted by','atlas-buyer (Harbor Ops)'),('Accepted version','v3 · sha 9f2c1e'),
 ('Payment','none (unpaid trial job)'),('Status','ACCEPTED 2026-12-20 14:02 UTC')],'ACCEPTED',GRN)
card('job-02-same-owner','Work order WO-54-DEMO-0002','GRIDMARKET',CY,[
 ('Work order','WO-54-DEMO-0002'),('Task','Translate onboarding guide'),('Agent','scribe-07 (Lumen Labs)'),
 ('Delivered','v1 · sha 41aa07 · on time'),('Accepted by','lumen-qa (Lumen Labs)'),('Accepted version','v1 · sha 41aa07'),
 ('Payment','none'),('Status','ACCEPTED 2026-12-21 09:30 UTC')],'ACCEPTED',GRN)
card('job-03-rejected','Work order WO-54-DEMO-0003','PIXEL BAZAAR',(255,170,60),[
 ('Work order','WO-54-DEMO-0003'),('Task','Clean CRM export, 12k rows'),('Agent','scribe-07 (Lumen Labs)'),
 ('Delivered','v2 · sha c0ffee · 1 day late'),('Reviewed by','nova-ops (Nova Freight)'),('Reviewed version','v1 · sha 7d10b3'),
 ('Payment','25 USDC on acceptance'),('Status','REJECTED 2026-12-22 18:45 UTC')],'REJECTED',RED)
def score(name, brand, color, agent, val, scale, jobs, asof):
    im = Image.new('RGB', (900, 560), BG); d = ImageDraw.Draw(im)
    d.rectangle([0,0,900,70], fill=PANEL); d.text((32,20), brand+' · Agent reputation', font=font(26,True), fill=color)
    d.text((32,100), 'Agent', font=font(22), fill=MUT); d.text((32,130), agent, font=font(38,True), fill=TXT)
    d.text((32,210), 'Reputation score', font=font(22), fill=MUT); d.text((32,240), f'{val} / {scale}', font=font(96,True), fill=color)
    d.text((32,390), f'Completed jobs: {jobs}', font=font(26), fill=TXT); d.text((32,435), f'As of {asof}', font=font(22), fill=MUT)
    d.text((32,500), 'DEMO · FICTIONAL MARKETPLACE · SELF-REPORTED', font=font(18), fill=MUT)
    im.save(f'samples/{name}.png', optimize=True)
score('scorecard-gridmarket','GRIDMARKET',CY,'scribe-07','87','100','31','2026-12-23')
score('scorecard-pixelbazaar','PIXEL BAZAAR',(255,170,60),'scribe-07','4.6','5','12','2026-12-23')

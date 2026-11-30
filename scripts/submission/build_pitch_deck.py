"""Render the submission PDF from genuine app captures. Run from repository root."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor, Color
from reportlab.lib.utils import ImageReader
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/Kisan_Voice_Pitch_Deck.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
FONT = Path('/System/Library/Fonts/Supplemental')
pdfmetrics.registerFont(TTFont('Sans', str(FONT/'Arial.ttf')))
pdfmetrics.registerFont(TTFont('Bold', str(FONT/'Arial Bold.ttf')))
pdfmetrics.registerFont(TTFont('Serif', str(FONT/'Georgia.ttf')))
W,H = 1280,720
CREAM='#F7F6EE'; GREEN='#175C38'; INK='#203D2C'; MUTED='#536956'; GOLD='#DDA94B'; PALE='#E8EEDF'
c=canvas.Canvas(str(OUT), pagesize=(W,H))
c.setTitle('Kisan Voice — Build for Bharat | Anku Kumar')
c.setAuthor('Anku Kumar')

def rect(x,y,w,h,color):
    c.setFillColor(HexColor(color));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def text(s,x,y,size=24,font='Sans',color=INK):
    c.setFillColor(HexColor(color));c.setFont(font,size);c.drawString(x,H-y-size*.82,s)
def lines(s,x,y,width,size=24,font='Sans',color=INK,leading=None):
    leading=leading or size*1.35
    yy=y
    for para in s.split('\n'):
        line=''
        for word in para.split():
            trial=(line+' '+word).strip()
            if pdfmetrics.stringWidth(trial,font,size)>width and line:
                text(line,x,yy,size,font,color);yy+=leading;line=word
            else: line=trial
        if line: text(line,x,yy,size,font,color);yy+=leading
        yy+=7
    return yy
def base(n,section,dark=False):
    rect(0,0,W,H,GREEN if dark else CREAM)
    text('KISAN VOICE',56,32,17,'Bold',CREAM if dark else GREEN)
    text(section.upper(),1010,34,13,'Bold',CREAM if dark else MUTED)
    rect(56,672,1168,1,'#4F805F' if dark else '#CED7C5')
    text('ANKU KUMAR  /  BUILD FOR BHARAT  /  30 NOV 2026',56,686,12,'Sans',CREAM if dark else MUTED)
    text(f'{n:02d} / 11',1167,686,12,'Sans',CREAM if dark else MUTED)
def title(s,kicker=None):
    if kicker:text(kicker.upper(),56,91,15,'Bold',GREEN)
    lines(s,56,126 if kicker else 98,1160,48,'Serif',leading=55)
def shot(name,x,y,w,h,crop=None):
    im=Image.open(ROOT/'.local/submission/captures'/f'{name}.png').convert('RGB')
    if crop:im=im.crop(crop)
    ratio=min(w/im.width,h/im.height);iw=im.width*ratio;ih=im.height*ratio
    rect(x-1,y-1,w+2,h+2,'#CBD6C5')
    rect(x,y,w,h,'#FFFFFF')
    c.drawImage(ImageReader(im),x+(w-iw)/2,H-y-(h+ih)/2,iw,ih)
def link(label,url,x,y,size=19,color=GREEN):
    text(label,x,y,size,'Bold',color)
    tw=pdfmetrics.stringWidth(label,'Bold',size)
    c.linkURL(url,(x,H-y-size-4,x+tw,H-y+2),relative=0,thickness=0)
def end():c.showPage()

base(1,'Farmer assistance',True)
text('A farmer’s voice.',56,125,65,'Serif',CREAM)
text('A usable next step.',56,207,65,'Serif',CREAM)
lines('Kisan Voice helps farmers prepare for support: understand a possible pathway, check paperwork, review a draft and choose the next action.',58,320,540,26,color=CREAM)
text('Hindi-first assistance prototype',58,519,22,'Bold','#F4D58C')
text('Anku Kumar · Solo entry',58,560,21,color=CREAM)
shot('00-welcome',665,128,560,373)
lines('Current demo: sample input and synthetic documents. All submissions, visits and referrals are simulated.',682,523,520,19,color=CREAM)
end()

base(2,'The problem');title('A form is only part of the work.')
for x,num,h,body in [
    (56,'01','Explain the need','A farmer may describe a need in everyday language, without knowing the scheme or form.'),
    (457,'02','Make the papers usable','A missing record or a name discrepancy can leave the next step unclear.'),
    (858,'03','Prepare for the visit','A checklist, an honest status and a focused question can make assisted follow-up more useful.')]:
    text(num,x,237,52,'Serif',GREEN);rect(x,310,342,3,GOLD);text(h,x,342,26,'Bold');lines(body,x,395,338,25)
lines('Problem hypothesis from the supplied brief. Farmer interviews and baseline measurements are still required.',56,596,1100,18,color=MUTED)
end()

base(3,'The users');title('Three situations. One guided conversation.')
for i,(name,role,need,outcome) in enumerate([
    ('Anita','Owner-cultivator','“I need income support.”','Possible PM-KISAN pathway → reviewed draft → simulated receipt.'),
    ('Ram','Farmer seeking crop credit','“I need help before sowing.”','Name discrepancy → provisional KCC packet → document-assistance visit.'),
    ('Sunita','Oral tenant cultivator','“I cultivate, but have no title.”','Cultivation-evidence or group assistance → human review pathway.')]):
    x=56+i*400;rect(x,223,368,365,PALE)
    text(name,x+25,251,37,'Serif',GREEN);text(role,x+25,308,19,'Bold')
    lines(need,x+25,353,314,23)
    lines(outcome,x+25,427,314,23)
text('All three are fictional scenarios. Farmers and authorised CSC/bank helpers are intended users.',56,618,18,color=MUTED)
end()

base(4,'How it works');title('From a stated need to a reviewed next step.')
steps=[('01','Explain','One question at a time; correct or repeat.'),('02','Screen','Known, unknown or possible mismatch.'),('03','Prepare','Check samples and review the draft.'),('04','Choose','Separate permissions for each action.')]
for i,(num,head,body) in enumerate(steps):
    x=56+i*300;text(num,x,252,42,'Serif',GREEN);rect(x,319,262,3,GOLD);text(head,x,351,28,'Bold');lines(body,x,407,250,25)
rect(56,552,1168,79,GREEN)
lines('Voice design: Hindi prompts, captions, repeat, correction and pause. This delivered recording uses labelled sample input; live speech recognition is not demonstrated.',78,569,1120,21,color=CREAM)
end()

base(5,'Anita’s journey');title('A possible match becomes a reviewable draft.')
shot('08-online-receipt',571,211,654,418,crop=(277,45,1149,603))
lines('01  Screen the supplied facts\n02  Check synthetic records\n03  Review the exact draft\n04  Confirm three separate scopes\n05  Receive one demo receipt',56,231,456,27,leading=36)
lines('A match remains preliminary. No real registration, approval or transfer occurs.',56,532,456,22,color=GREEN)
text('Actual application capture · fictional Anita',587,642,15,color=MUTED)
end()

base(6,'Ram’s journey');title('A discrepancy stays visible. Help continues.')
shot('09-mismatch',56,218,548,370,crop=(285,35,1155,622))
shot('12-offline-receipt',633,218,591,370,crop=(285,0,1155,545))
text('Ram Prasad / Ram Persad',56,609,24,'Bold',GREEN)
text('Provisional packet + simulated assistance visit',633,609,23,'Bold',GREEN)
text('The app does not silently amend evidence. Tenant farmers retain an assistance route.',56,644,18,color=MUTED)
end()

base(7,'Dependencies');title('Local rules control every consequential action.')
columns=[(56,'INTERFACE','Next.js · React · TypeScript\nResponsive conversation UI\nCaptions + typed/sample fallback'),(457,'AUTHORITY','Zod validation + domain state machine\nVersioned demonstration rules\nDrizzle ORM + SQLite persistence'),(858,'OPERATIONS','Azure App Service (Linux)\nGitHub Actions CI/deployment\nNo runtime keys in fixture mode')]
for x,head,body in columns:
    text(head,x,242,17,'Bold',GREEN);rect(x,283,338,3,GOLD);lines(body,x,319,338,24)
rect(56,521,1168,115,PALE)
lines('Sarvam speech, structured interpretation and Document AI require server credentials. They are configured on Azure; the live flow remains under validation. The prepared recording uses sample input. Government, booking and referral adapters are simulators.',78,540,1120,22)
end()

base(8,'Trust and control');title('Permission belongs to the current draft.')
for i,(h,b) in enumerate([
    ('Three independent confirmations','Details → stated sharing/declarations → final send. One affirmation grants only the current scope.'),
    ('Changes invalidate permission','Draft version/hash, context and inactivity expiry are enforced by the backend.'),
    ('Recovery without duplicate actions','Revision and idempotency guards; reconcile an uncertain outcome before attempting another send.'),
    ('Private, synthetic cases','Session isolation, masked data, private resume, deletion and 24-hour retention since activity.')]):
    x=56+(i%2)*600;y=232+(i//2)*193
    text(h,x,y,27,'Bold',GREEN);lines(b,x,y+53,545,23)
text('Scheme rules preserve the supplied 29 Nov 2026 review date; they are not freshly verified official advice.',56,634,17,color=MUTED)
end()

base(9,'Evidence and limits');title('Working software. Measured checks. Clear limits.')
text('73',56,223,100,'Serif',GREEN);text('backend / API / provider tests',56,341,25,'Bold')
text('26',674,223,100,'Serif',GREEN);text('desktop + mobile browser checks',674,341,25,'Bold')
lines('Production build and type checking passed. Linux CI passed. Both hosted synthetic journeys and duplicate-send protection were checked.',56,407,530,26)
lines('Not yet established: live Hindi/dialect speech quality, farmer usability, reduced visits or economic impact. There are no pilot results.',674,407,530,26)
link('Read the acceptance and test report →','https://github.com/ankukumarsingh82-boop/kisan-voice/blob/main/docs/TEST_REPORT.md',56,609,21)
end()

base(10,'Launch plan');title('Validate the next step before widening access.')
for x,num,h,body in [
    (56,'1','Listen and observe','Interview farmers and authorised helpers. Record where a real preparation journey breaks down.'),
    (457,'2','Run a supervised pilot','Test Hindi prompts and dialect speech on real devices. Measure comprehension, corrections and task completion.'),
    (858,'3','Integrate with permission','Review scheme sources with domain experts. Pursue authorised partners and production privacy/security controls.')]:
    text(num,x,232,65,'Serif',GREEN);text(h,x,324,25,'Bold');lines(body,x,376,338,25)
rect(56,566,1168,65,PALE)
text('Pilot measures: completion · correction rate · checklist usefulness · repeat visits · consent comprehension',76,588,20,'Bold')
end()

base(11,'Try the prototype',True)
text('A little help.',56,114,67,'Serif',CREAM);text('A clearer path.',56,197,67,'Serif',CREAM)
lines('A working demonstration of farmer preparation, with consent and uncertainty kept visible.',58,314,640,30,color=CREAM)
link('Open the Azure demo →','https://kisan-voice-anku82.azurewebsites.net',58,448,27,CREAM)
text('kisan-voice-anku82.azurewebsites.net',58,491,20,color=CREAM)
link('Explore the public GitHub repository →','https://github.com/ankukumarsingh82-boop/kisan-voice',58,548,24,CREAM)
text('ankukumarsingh82-boop / kisan-voice',58,588,20,color=CREAM)
q=qr.QrCodeWidget('https://kisan-voice-anku82.azurewebsites.net');bounds=q.getBounds();scale=240/(bounds[2]-bounds[0]);d=Drawing(240,240,transform=[scale,0,0,scale,0,0]);d.add(q)
rect(911,277,264,264,'#FFFFFF');renderPDF.draw(d,c,923,H-289-240)
text('Scan to try · synthetic data only',897,563,18,'Bold',CREAM)
end();c.save();print(OUT)

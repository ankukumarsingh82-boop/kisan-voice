"""Compose recorded app actions, an unchanged voiceover, and aligned captions."""
import json, re, subprocess, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'.local/submission'
OUT=ROOT/'output/submission';OUT.mkdir(parents=True,exist_ok=True)
FF=imageio_ffmpeg.get_ffmpeg_exe()
FONTS=Path('/System/Library/Fonts/Supplemental')
GREEN='#175C38';CREAM='#F7F6EE';GOLD='#F4D58C'
W,H,FPS=1920,1080,25
def run(args):
    result=subprocess.run([FF,'-hide_banner','-loglevel','error','-y',*map(str,args)],capture_output=True,text=True)
    if result.returncode:raise RuntimeError(result.stderr)
def font(size,bold=False):return ImageFont.truetype(str(FONTS/('Arial Bold.ttf' if bold else 'Arial.ttf')),size)
def wrapped(draw,content,x,y,maxw,size=42,fill=CREAM,bold=False,gap=1.22):
    f=font(size,bold)
    for para in content.split('\n'):
        line=''
        for word in para.split():
            trial=(line+' '+word).strip()
            if draw.textlength(trial,font=f)>maxw and line:
                draw.text((x,y),line,font=f,fill=fill);y+=int(size*gap);line=word
            else:line=trial
        if line:draw.text((x,y),line,font=f,fill=fill);y+=int(size*gap)
        y+=10
    return y

# The UI is recorded at its native size. Only its lowermost input line is covered
# by the caption strip; the controls and core workflow remain visible.
frame=Image.new('RGBA',(W,H),GREEN);d=ImageDraw.Draw(frame)
d.rectangle((480,60,1919,947),fill=(0,0,0,0))
d.text((32,15),'KISAN VOICE',font=font(24,True),fill=CREAM)
d.text((710,15),'SAMPLE INPUT  ·  SYNTHETIC DATA  ·  SIMULATED ACTIONS',font=font(24,True),fill=CREAM)
d.text((44,851),'ANKU KUMAR',font=font(22,True),fill=CREAM)
wrapped(d,'Narrated app recording.\nLive speech recognition\nis not demonstrated.',44,887,390,20,fill=CREAM)
frame.save(WORK/'video-frame.png')

# End card is evidence and links, not invented field results.
card=Image.new('RGB',(W,H),GREEN);d=ImageDraw.Draw(card)
d.text((75,60),'KISAN VOICE  /  WORKING PROTOTYPE',font=font(27,True),fill=CREAM)
wrapped(d,'A usable next step.',75,150,1750,78,fill=CREAM)
d.text((78,302),'73',font=font(128),fill=GOLD);d.text((580,302),'26',font=font(128),fill=GOLD)
d.text((78,463),'backend / API / provider tests',font=font(28),fill=CREAM)
d.text((580,463),'browser checks',font=font(28),fill=CREAM)
wrapped(d,'Next: supervised farmer and helper validation; native speech QA; authorised integrations.',78,550,1700,38,fill=CREAM)
d.text((78,710),'TRY THE DEMO',font=font(22,True),fill=GOLD)
d.text((78,752),'kisan-voice-anku82.azurewebsites.net',font=font(38,True),fill=CREAM)
d.text((78,822),'github.com/ankukumarsingh82-boop/kisan-voice',font=font(31),fill=CREAM)
card.save(WORK/'video-outro.png')

data=json.loads((WORK/'narration.json').read_text());words=data['words'];duration=data['duration']
script=(OUT/'demo-transcript.txt').read_text();script=script[script.index('Getting farm support'):]
tokens=re.findall(r"[A-Za-z0-9]+(?:['’][A-Za-z]+)?[.,;:!?]?",script)
assert len(tokens)==len(words)
for token,w in zip(tokens,words):assert token.rstrip('.,;:!?').lower()==w['text'].lower(),(token,w)

# Phrase breaks are derived from the original punctuation and real word times.
cues=[];i=0
while i<len(words):
    j=i
    while j+1<len(words):
        phrase=' '.join(tokens[i:j+1]);count=j-i+1
        if (count>=5 and tokens[j].endswith(('.',',',';',':','!','?'))) or len(phrase)>=68 or count>=12:break
        if len(phrase+' '+tokens[j+1])>83:break
        j+=1
    start=words[i]['start_time'];end=words[j]['end_time']+.12
    if j+1<len(words):end=min(end,words[j+1]['start_time'])
    cues.append({'start':start,'end':end,'text':' '.join(tokens[i:j+1]),'word_start':i,'word_end':j})
    i=j+1
assert sum(c['word_end']-c['word_start']+1 for c in cues)==len(words)
for a,b in zip(cues,cues[1:]):assert a['end']<=b['start']+.001
def srt_time(t):
    ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def ass_time(t):
    cs=round(t*100);return f'{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}'
measure=ImageDraw.Draw(Image.new('RGB',(1,1)))
def subtitle_lines(s):
    if measure.textlength(s,font=font(42))<1720:return s
    ws=s.split();best=min(range(1,len(ws)),key=lambda k:abs(measure.textlength(' '.join(ws[:k]),font=font(42))-measure.textlength(' '.join(ws[k:]),font=font(42))))
    return ' '.join(ws[:best])+'\n'+' '.join(ws[best:])
(OUT/'demo-captions.srt').write_text('\n\n'.join(f"{i+1}\n{srt_time(q['start'])} --> {srt_time(q['end'])}\n{subtitle_lines(q['text'])}" for i,q in enumerate(cues))+'\n')
styles='''[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Arial,42,&H00FFFFFF,&H00FFFFFF,&H00163821,&H00163821,0,0,0,0,100,100,0,0,1,0,0,2,96,96,25,1
Style: Chapter,Arial,51,&H00EEF6F7,&H00EEF6F7,&H00385C17,&H00385C17,-1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
events=[]
for q in cues:
    line=subtitle_lines(q['text']).replace('\n',r'\N')
    events.append(f"Dialogue: 2,{ass_time(q['start'])},{ass_time(q['end'])},Caption,,0,0,0,,{line}")
chapters=[(0,'A clearer\nnext step'),(27.53,'Meet Anita'),(38.81,'A possible\npathway'),(47.83,'Check the\nsamples'),(59.00,'Review\nthe draft'),(63.80,'Three\npermissions'),(78.20,'One demo\nreceipt'),(84.30,'Meet Ram'),(93.30,'A provisional\npacket'),(102.10,'Prepare\nfor a visit'),(109.00,'A tenant\npathway')]
for i,(start,label) in enumerate(chapters):
    end=chapters[i+1][0] if i+1<len(chapters) else 115.1
    label=label.replace('\n',r'\N')
    events.append(f'Dialogue: 1,{ass_time(start)},{ass_time(end)},Chapter,,0,0,0,,{{\\pos(44,240)}}{label}')
(WORK/'demo.ass').write_text(styles+'\n'.join(events)+'\n')
(OUT/'demo-cues.json').write_text(json.dumps({'duration':duration,'words':len(words),'cues':cues,'chapters':[{'start':t,'title':s.replace('\n',' ')} for t,s in chapters]},indent=2))

clips=json.loads((WORK/'recording-clips.json').read_text());parts=[]
boundaries=[0,27.53,84.30,109.00,115.10]
for i,clip in enumerate(clips):
    out=WORK/f'part-{i}.mp4';frames=round(boundaries[i+1]*FPS)-round(boundaries[i]*FPS)
    run(['-ss',clip['trimStart'],'-i',ROOT/clip['path'],'-loop','1','-i',WORK/'video-frame.png',
         '-filter_complex','[0:v]setpts=PTS-STARTPTS,fps=25,pad=1920:1080:480:60:color=0x175c38[b];[b][1:v]overlay=0:0:shortest=1,format=yuv420p[v]',
         '-map','[v]','-frames:v',frames,'-an','-c:v','libx264','-preset','veryfast','-crf','20',out])
    parts.append(out);print(f'Composed {clip["name"]}',flush=True)
final_duration=math.ceil((duration+3)*FPS)/FPS
outro=WORK/'part-outro.mp4'
run(['-loop','1','-i',WORK/'video-outro.png','-t',final_duration-round(115.1*FPS)/FPS,'-r',FPS,'-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',outro]);parts.append(outro)
(WORK/'parts.ffconcat').write_text('ffconcat version 1.0\n'+''.join(f"file '{p.name}'\n" for p in parts))
run(['-f','concat','-safe','0','-i',WORK/'parts.ffconcat','-i',WORK/'narration.wav','-vf',f'ass={WORK}/demo.ass',
     '-af','volume=-2dB,apad=pad_dur=3','-t',final_duration,'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',
     '-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart',OUT/'Kisan_Voice_Demo.mp4'])
manifest={'video':'Kisan_Voice_Demo.mp4','runtime_seconds':final_duration,'resolution':[W,H],'fps':FPS,
 'narration':{'provider':'HeyGen Voice','voice':data['voice'],'voice_id':data['voiceId'],'seconds':duration,'speed':1.0,'gain_db':-2,'listening_review':'not_performed'},
 'source':'Actual local application UI recording, with labelled seeded fictional profiles. Setup is trimmed; recorded actions are 1x.',
 'disclosures':['Sample input; live ASR is not demonstrated','Synthetic document fixture extraction','Simulated submissions and appointments'],
 'captions':'Burned in, with an aligned SRT sidecar. Disable duplicate player captions when watching the burned-in version.',
 'review':'Caption alignment uses returned word timestamps; all 346 words match the approved script. Audible quality was not checked by listening.'}
(OUT/'demo-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(OUT/'Kisan_Voice_Demo.mp4',flush=True)

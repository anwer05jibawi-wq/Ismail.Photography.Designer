"""Lay the voice lines on the beat grid and derive every visual cue -> cues.json, audio/vo.wav"""
import json,os,re,difflib,numpy as np,soundfile as sf,sys
from scipy.signal import resample_poly,butter,sosfiltfilt,fftconvolve
SR=48000; BPM=100; B=60/BPM; D=os.path.dirname(os.path.abspath(__file__))
# file, script words, anchor word index (lands on the grid), grid in beats, min gap before, show subtitle
L=[("c01","عندك برودوي؟ عندك مشروع؟ تخدم E-commerce؟",1,1,.25,0),
("c02","ولا عندك محل أو خدمة حاب تسوّق لها وتزيد مبيعاتك؟",0,.5,.18,1),
("c03","ما تخليش مشروعك يبقى مخفي!",4,1,.30,0),
("c04","اليوم المنافسة كبيرة، واللي يلفت الانتباه هو اللي يقدر يوصل للزبون ويخليه يهتم بالمنتج تاعو",3,1,.32,1),
("c05","أنا هنا باش نعاونك! نصمملك فيديوهات إعلانية احترافية تخطف الأنظار",0,1,.28,1),
("c06","بمونتاج سينمائي، موشن غرافيك، أنيميشن، مؤثرات بصرية وانتقالات احترافية!",2,.5,.10,0),
("c07","والأكثر من هذا! رانا دايرين عرض خاص ليك!",5,1,.30,0),
("c08","ثلاث فيديوهات إعلانية احترافية بثلاث مئة ألف سنتيم فقط!",4,1,.40,0),
("c09","ما تضيعش الفرصة! تواصل معانا الآن واحجز العرض تاعك!",3,.5,.65,0),
("brand","Ismail Photography Designer",0,1,.55,0),
("c10","نخليو مشروعك يبان بطريقة مختلفة!",0,.5,.30,0)]
norm=lambda s:re.sub("[^ء-يa-z]","",s.lower().replace("ّ","").replace("أ","ا").replace("إ","ا").replace("آ","ا").replace("ة","ه"))
def load(n):
    p=f"{D}/vo/{n}.wav"; p=p if os.path.exists(p) else f"{D}/vo/{n}_s1.wav"; x,sr=sf.read(p); x=x if x.ndim==1 else x.mean(1); x=resample_poly(x,SR,sr) if sr!=SR else x
    e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same')); on=np.where(e>e.max()*.03)[0]; a=max(0,on[0]-600); b=min(len(x),on[-1]+4800); x=x[a:b].copy(); x[-2400:]*=np.linspace(1,0,2400); return x*(.115/np.sqrt((x[np.abs(x)>.01]**2).mean()))
def words(x,script,m):
    ws=script.split(); sf.write("/tmp/_w.wav",x,SR); seg,_=m.transcribe("/tmp/_w.wav",language="en" if ws[0][0]<"z" else "ar",word_timestamps=True)
    ch=[];tm=[]
    for s in seg:
        for w in s.words:
            n=norm(w.word); 
            for i,c in enumerate(n): ch.append(c); tm.append(w.start+(w.end-w.start)*i/max(1,len(n)))
    tgt="";st=[]
    for w in ws: st.append(len(tgt)); tgt+=norm(w).replace("ecommerce","ايكوميرس")
    mp={}
    for a,b,n in difflib.SequenceMatcher(None,tgt,"".join(ch),False).get_matching_blocks():
        for i in range(n): mp[a+i]=tm[b+i]
    ks=sorted(mp); T=[float(np.interp(s,ks,[mp[k] for k in ks])) for s in st]
    # snap starts to the end of a pause when one sits just ahead
    e=20*np.log10(np.sqrt(np.convolve(x**2,np.ones(960)/960,'same'))+1e-5); th=e.max()-30; q=e<th; out=[]
    for i,t in enumerate(T):
        hi=(T[i+1] if i+1<len(T) else len(x)/SR); a,b=int(max(0,t-.12)*SR),int(min(hi,t+.9)*SR); r=np.where(q[a:b])[0]; c=t
        if len(r)>SR*.07:
            j=r[0]
            run=a+j
            while run<len(q) and q[run]: run+=1
            if (run/SR)-t<.85: c=run/SR
        out.append(round(max(c,out[-1]+.05 if out else 0),3))
    out[0]=0.0; return ws,out
from faster_whisper import WhisperModel
m=WhisperModel("small",device="cpu",compute_type="int8"); t=0.; mixd=[]; lines=[]; W={}
for n,s,an,gr,gap,sub in L:
    x=load(n); ws,ts=words(x,s,m); a=t+gap; g=gr*B; c=a+ts[an]; k=np.ceil((c-1e-6)/g)*g; a+=k-c
    if n=="brand": logo=a-1.2 if a-1.2>t+.05 else t+.05; logo_a=a
    mixd.append((a,x)); d=len(x)/SR; lines.append(dict(n=n,a=round(a,3),b=round(a+d+.12,3),sub=bool(sub),w=[[w,round(a+q,3)] for w,q in zip(ws,ts)])); t=a+d; print(n,round(a,2),round(t,2),[(w,round(a+q,2)) for w,q in zip(ws,ts)])
w=lambda n,i:next(l for l in lines if l["n"]==n)["w"][i][1]; snap=lambda v,g=.5:round(round(v/(g*B))*g*B,3); end=lambda n:next(l for l in lines if l["n"]==n)["b"]-.12
DUR=round(np.ceil((t+1.7)*30)/30,3); pre=.06
c=dict(w_andak=w("c01",0),produit=w("c01",1),project=w("c01",2)-pre,mashrou=w("c01",3),ecom=w("c01",4)-pre,ecomW=w("c01",5),shop=w("c02",0)-pre,mahal=w("c02",2),khedma=w("c02",3),tsawaq=w("c02",6),sales=w("c02",8)-pre,
hide=w("c03",0)-pre,makhfi=w("c03",4),comp=w("c04",0)-pre,monafasa=w("c04",1),kabira=w("c04",2),attn=w("c04",3),reach=w("c04",9),care=w("c04",11),
ismail=w("c05",0)-pre,nawen=w("c05",3),vids=w("c05",4)-pre,videoW=w("c05",5),proW=w("c05",7),eye=w("c05",8)-pre,andhar=w("c05",9),
t1=w("c06",0)-pre,t2=w("c06",2)-pre,t3=w("c06",4)-pre,t4=w("c06",5)-pre,t5=w("c06",7)-pre,
more=w("c07",0)-pre,offer=w("c07",5),rana=w("c07",3),khas=w("c07",6),lik=w("c07",7),three=w("c08",0)-pre,pro2=w("c08",3),price=w("c08",4),dz=w("c08",6),faqat=w("c08",8),
miss=w("c09",0)-pre,contact=w("c09",3),book=w("c09",6),logo=logo,logoHit=logo_a,tag=w("c10",0),diff=w("c10",3))
q=c["price"]-c["three"]; c.update(n1=c["three"]+.12,n2=c["three"]+.12+q*.27,n3=c["three"]+.12+q*.54); c={k:round(float(v),3) for k,v in c.items()}
subs=[]
CH={"c02":[3,2,3,2],"c04":[3,3,5,2,2],"c05":[4,4,2]}
for l in lines:
    if l["sub"]:
        i=0
        for k in CH[l["n"]]: subs.append(dict(a=l["w"][i][1],w=l["w"][i:i+k])); i+=k
        assert i==len(l["w"]),(l["n"],i,len(l["w"]))
        for x,y in zip(subs,subs[1:]): x["b"]=min(y["a"]-.05,x["w"][-1][1]+1.0)
        subs[-1]["b"]=l["b"]
json.dump(dict(subs=subs,dur=DUR,beat=B,bpm=BPM,c=c,lines=lines),open(f"{D}/../cues.json","w"),ensure_ascii=False,indent=1); print(DUR,c)
o=np.zeros(int(DUR*SR)); 
for a,x in mixd: i=int(a*SR); o[i:i+len(x)]+=x[:len(o)-i]
# voice chain: low cut, presence, compression, short room
sos=butter(2,85/(SR/2),'high',output='sos'); o=sosfiltfilt(sos,o); hi=sosfiltfilt(butter(2,3200/(SR/2),'high',output='sos'),o); lo=sosfiltfilt(butter(2,190/(SR/2),'low',output='sos'),o); o=o+.42*hi+.30*lo
env=np.sqrt(np.convolve(o**2,np.ones(1440)/1440,'same'))+1e-5; thr=.10; o=o*np.where(env>thr,(thr/env)**.6,1)*1.55; r=np.random.default_rng(1); n=int(.5*SR); ir=r.standard_normal((n,2))*np.exp(-np.arange(n)/SR*11)[:,None]; ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); wet=np.stack([fftconvolve(o,ir[:,k])[:len(o)] for k in(0,1)],1); wet=sosfiltfilt(butter(2,[300/(SR/2),6000/(SR/2)],'band',output='sos'),wet,axis=0); st=np.stack([o,o],1)+.11*wet; sf.write(f"{D}/vo.wav",np.tanh(st*1.05),SR,subtype="PCM_24")

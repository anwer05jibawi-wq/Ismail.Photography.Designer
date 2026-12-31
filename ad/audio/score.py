"""Original score + sound design, synthesised from scratch and locked to cues.json -> music.wav, sfx.wav, mix.wav"""
import json,os,subprocess,re,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
D=os.path.dirname(os.path.abspath(__file__)); J=json.load(open(os.environ.get("CUES",f"{D}/../cues.json"))); C=J["c"]; B=J["beat"]; DUR=J["dur"]; SR=48000; N=int(DUR*SR); R=np.random.default_rng(7)
tt=lambda d:np.arange(int(d*SR))/SR
def flt(x,f,k='low',o=2): f=np.clip(np.array(f)/(SR/2),1e-4,.99); return sosfilt(butter(o,f,k,output='sos'),x,axis=0)
class Bus:
    def __init__(s): s.b=np.zeros((N,2))
    def add(s,t,x,g=1.,pan=0.):
        i=int(t*SR); 
        if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
        if i<0: x=x[-i:]; i=0
        n=min(len(x),N-i)
        if n>0: s.b[i:i+n]+=x[:n]*g
def ir(d,k,lo=200,hi=7000):
    n=int(d*SR); x=R.standard_normal((n,2))*np.exp(-np.arange(n)/SR*k)[:,None]; x=flt(x,[lo,hi],'band'); return x/np.sqrt((x**2).sum(0))
HALL=ir(2.8,2.4); 
def verb(x,g): return x+g*np.stack([fftconvolve(x[:,k],HALL[:,k])[:len(x)] for k in(0,1)],1)
def swept(n,f0,f1,q=.5,shape=None):  # noise with moving band via overlap-add FFT
    x=R.standard_normal(n+2048); o=np.zeros(n+4096); w=np.hanning(1024); fr=np.fft.rfftfreq(1024,1/SR)
    for i in range(0,n,256): p=i/n; f=f0*(f1/f0)**p if shape is None else shape(p); X=np.fft.rfft(x[i:i+1024]*w)*np.exp(-(np.log2(np.maximum(fr,1)/f)/q)**2/2); o[i:i+1024]+=np.fft.irfft(X)*w
    return o[:n]/(np.abs(o).max()+1e-9)
# ---- instruments
def kick(): t=tt(.42); return np.tanh(2.2*np.sin(2*np.pi*(46*t+(155/34)*(1-np.exp(-34*t))))*np.exp(-t*8))+.25*R.standard_normal(len(t))*np.exp(-t*400)
def boom(d=2.6,f=34): t=tt(d); return np.tanh(1.8*np.sin(2*np.pi*(f*t+(120/14)*(1-np.exp(-14*t))))*np.exp(-t*1.9))+.5*flt(R.standard_normal(len(t))*np.exp(-t*7),900)
def clap(): t=tt(.35); e=sum(np.where(t>q,np.exp(-(t-q)*90),0) for q in(0,.011,.022))*.5+np.where(t>.03,np.exp(-(t-.03)*17),0); return flt(R.standard_normal(len(t))*e,[900,7500],'band')*1.3
def hat(d=.05): t=tt(.16); return flt(R.standard_normal(len(t))*np.exp(-t/d),7500,'high')
def saw(f,t,det=0): 
    o=np.zeros(len(t)); k=1
    while k*f<9000 and k<40: o+=np.sin(2*np.pi*k*f*(1+det)*t+k*det*900)/k; k+=1
    return o*.6
def pad(fs,d,cut=1100,a=.35,r=.6):
    t=tt(d+r); o=np.zeros((len(t),2))
    for f in fs:
        for i,dt in enumerate((-.004,-.0015,.0018,.0042)): o[:,i%2]+=saw(f,t,dt)
    e=np.minimum(1,t/a)*np.minimum(1,(d+r-t)/r); return flt(o*e[:,None],cut)/len(fs)*.6
def brass(fs,d=.9):
    t=tt(d); o=np.zeros((len(t),2)); 
    for f in fs:
        for i,dt in enumerate((-.003,.003,.0,.006)): o[:,i%2]+=saw(f,t,dt)
    e=np.exp(-t*2.6)*np.minimum(1,t/.012); br=np.exp(-t*5)[:,None]; return np.tanh((flt(o,700)*(1-br)+flt(o,3800)*br)*e[:,None]*1.1/len(fs)**.5)
def pluck(f,d=.5): t=tt(d); return (np.sin(2*np.pi*f*t+2.2*np.exp(-t*16)*np.sin(2*np.pi*f*2.01*t))*np.exp(-t*7)+.3*np.sin(2*np.pi*2*f*t)*np.exp(-t*12))
def bass(f,d): t=tt(d); e=np.minimum(1,t/.006)*np.exp(-t*1.6)*np.minimum(1,(d-t)/.03); return np.tanh(1.6*(np.sin(2*np.pi*f*t)+.35*flt(saw(f,t),380))*e)
def riser(d): x=swept(int(d*SR),250,9000,.8)*np.linspace(0,1,int(d*SR))**2.4; t=tt(d)[:len(x)]; return x+.22*np.sin(2*np.pi*np.cumsum(110*2**(2.6*(t/d)**2))/SR)*(t/d)**2.5
def rev(d): n=int(d*SR); return flt(R.standard_normal(n)*np.linspace(0,1,n)**4,[2500,12000],'band')
# ---- sfx
def whoosh(d=.5,f0=300,f1=3200): n=int(d*SR); x=swept(n,0,0,.75,lambda p:f0+(f1-f0)*np.exp(-((p-.55)/.24)**2)); e=np.exp(-((np.arange(n)/n-.55)/.2)**2); p=np.arange(n)/n; return np.stack([x*e*np.cos(p*np.pi/2),x*e*np.sin(p*np.pi/2)],1)*1.4
def impact(): t=tt(1.6); return .9*boom(1.6,42)+.55*flt(R.standard_normal(len(t))*np.exp(-t*24),[300,5000],'band')
def shutter(): 
    o=np.zeros(int(.2*SR)); 
    for q,g in((0,1),(.058,.75),(.085,.35)): x=R.standard_normal(1400)*np.exp(-np.arange(1400)/150)*g; o[int(q*SR):int(q*SR)+1400]+=flt(x,[1200,9000],'band')
    return o*1.5
def tick(f=2400): t=tt(.06); return np.sin(2*np.pi*f*t)*np.exp(-t*110)+.3*R.standard_normal(len(t))*np.exp(-t*500)
def shimmer(d=1.6): 
    o=np.zeros((int((d+.5)*SR),2))
    for i in range(26): f=1200*2**(R.integers(0,24)*2/12/1.7); q=R.random()*d*.6; t=tt(.45); x=np.sin(2*np.pi*f*t)*np.exp(-t*9)*(.2+.8*R.random())*.22; i0=int(q*SR); p=R.random(); o[i0:i0+len(x),0]+=x*(1-p); o[i0:i0+len(x),1]+=x*p
    return o
def metal(f=420): t=tt(1.4); return sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(3+k*1.3))/k**.6 for k in(1,1.51,2.09,2.77,3.9,5.3))*.33
def glitch(): n=int(.28*SR); x=np.sign(np.sin(2*np.pi*90*tt(.28)))*R.standard_normal(n)*.4; return x*(R.random(n//960+1).repeat(960)[:n]>.45)
def shut(d=.6): n=int(d*SR); o=np.zeros(n+3000); [o.__setitem__(slice(i,i+900),o[i:i+900]+flt(R.standard_normal(900)*np.exp(-np.arange(900)/120),[500,4500],'band')) for i in range(0,n,int(.042*SR))]; return o*.8
nt=lambda m:440*2**((m-69)/12)
mu,dr,fx=Bus(),Bus(),Bus()
# ---- harmony: D minor, 2 bars per chord
CH=[(38,[62,65,69]),(34,[62,65,70]),(41,[60,65,69]),(36,[60,64,67])]
bar=4*B; sec=lambda t:("hook" if t<C["hide"]-.02 else "dark" if t<C["comp"] else "tense" if t<C["attn"]-.02 else "drop" if t<C["more"]-.02 else "rise" if t<C["offer"]-.02 else "tease" if t<C["price"]-.02 else "peak" if t<C["logo"]-.02 else "gap" if t<C["logoHit"]-.02 else "end")
nb=int(DUR/B)+1; K,CL=kick(),clap()
for b in range(nb*4):
    t=b*B/4; 
    if t>DUR-1.2: break
    s=sec(t); q=b%16; root,ch=CH[(b//16)%4]
    if s in("hook","drop","peak"):
        if q in((0,6,10) if s!="hook" else (0,10)): dr.add(t,K,.85)
        if q in(4,12): dr.add(t,CL,.42 if s!="hook" else .3)
        if b%2==0 or (s!="hook" and q in(7,13,15)): dr.add(t,hat(.03 if b%4 else .05),(.13 if b%4 else .17)*(1 if s!="hook" else .7),.25*(-1)**b)
        if q in(0,6,10): mu.add(t,bass(nt(root),B*(1.4 if q==0 else .9)),.46)
        if b%2==0: n=[0,1,2,1,2,0,1,2][(b//2)%8]; mu.add(t,pluck(nt(ch[n]+12*(1 if s!="hook" and q>7 else 0))),.15 if s!="peak" else .19,.5*np.sin(b*1.3))
        if s=="peak" and q in(0,3,6): mu.add(t,brass([nt(root+12),nt(ch[0]),nt(ch[2])],.55),.26)
    if s=="tense" and b%2==0: mu.add(t,tick(1800 if b%4 else 1300),.12,.4*(-1)**(b//2)); 
    if s=="tense" and b%4==0: mu.add(t,bass(nt(26),.35),.42)
    if s=="dark" and q%8 in(0,1.5,): dr.add(t,boom(.8,40),.4); dr.add(t+.2,boom(.7,36),.28)
    if s=="tease" and b%4==0: dr.add(t,boom(.6,48),.34)
    if s=="rise" and b%2==0: mu.add(t,pluck(nt(62+(b//2)%8*2)),.12)
    if b%16==0 and s not in("dark","gap","end"): mu.add(t,pad([nt(root+12)]+[nt(c) for c in ch],bar,1500 if s in("drop","peak") else 800),.30 if s!="hook" else .24)
mu.add(C["hide"],pad([nt(38),nt(39),nt(45)],C["comp"]-C["hide"],420),.45); mu.add(C["more"],pad([nt(50),nt(57),nt(62)],C["price"]-C["more"],1300,1.2),.30)
mu.add(C["logoHit"],pad([nt(38),nt(50),nt(57),nt(62),nt(66),nt(69)],DUR-C["logoHit"]-1.0,1900,.02,1.0),.52); mu.add(C["logoHit"],brass([nt(38),nt(50),nt(62),nt(66),nt(69)],1.6),.50); mu.add(C["logoHit"],bass(nt(26),2.8),.5)
for i,n in enumerate([74,78,81,86,90,93]): mu.add(C["logoHit"]+.15*i+.3,pluck(nt(n),1.1),.13,(-1)**i*.5)
for i,n in enumerate([74,78,81,86]): mu.add(C["diff"]+.12*i,pluck(nt(n),1.2),.11,(-1)**i*.5)
# ---- sound design, one entry per visual event
W=lambda c,g=.5,**k:fx.add(C[c]-.27,whoosh(**k),g)
def IM(c,g=.7,o=0): fx.add(C[c]+o,impact(),g)
IM("produit",.9); fx.add(C["produit"],metal(520),.22); fx.add(C["produit"]-.36,whoosh(.45,200,2400),.5)
W("project"); IM("mashrou",.6); [fx.add(C["project"]+.05+i*.05,tick(700+i*90),.10,.4*(-1)**i) for i in range(9)]
W("ecom",.55,f1=4500); IM("ecomW",.6); [fx.add(C["ecom"]+.45+i*.09,whoosh(.22,900,5000),.16) for i in range(4)]
W("shop"); fx.add(C["shop"]+.12,shut(.6),.20); fx.add(C["mahal"],metal(880),.14); W("sales",.4)
sp=max(.07,(C["hide"]-C["sales"])*.07); [fx.add(C["sales"]+.05+i*sp,pluck(nt([62,65,69,74,77,81][i]),.6),.26) for i in range(6)]; fx.add(C["sales"]+6*sp+.2,shimmer(1),.4)
fx.add(C["hide"],impact(),.55); fx.add(C["hide"],glitch(),.25); fx.add(C["makhfi"],boom(2.2,30),.6); fx.add(C["comp"]-.9,rev(.9),.28)
fx.add(C["comp"],glitch(),.22); fx.add(C["comp"]-.05,whoosh(1.0,200,1500),.45); IM("monafasa",.45); IM("kabira",.5)
fx.add(C["attn"]-1.1,riser(1.1),.30); IM("attn",1.0); fx.add(C["attn"],metal(660),.22); fx.add(C["attn"]+.05,shimmer(),.45); W("attn",.6)
W("reach",.35,f1=5000); [fx.add(C["reach"]+.25+i*.06,pluck(nt(74+[0,3,5,7,10,12,15,17,19][i]),.4),.15,-.6+i*.15) for i in range(9)]; W("care",.4); fx.add(C["care"],shutter(),.4); fx.add(C["care"]+.05,shimmer(1),.35)
fx.add(C["ismail"]-.03,shutter(),.75); IM("ismail",.6); fx.add(C["nawen"],tick(2900),.2); fx.add(C["nawen"]+.09,tick(2900),.2); fx.add(C["vids"]-.6,riser(.6),.30); fx.add(C["vids"]-.02,shutter(),.5)
W("vids",.6); IM("vids",.45); IM("proW",.35); fx.add(C["proW"],shimmer(1),.3); W("eye",.55); fx.add(C["eye"]+.05,shutter(),.55); IM("andhar",.5)
for c in("t1","t2","t3","t4","t5"): W(c,.55,f1=2600+900*int(c[1])); IM(c,.42)
fx.add(C["t1"]+.2,whoosh(.7,500,2500),.3); [fx.add(C["t2"]+.1+i*.055,tick(1500+i*180),.16,.5*(-1)**i) for i in range(8)]; [fx.add(C["t3"]+q,boom(.35,75),.35) for q in(.38,.8)]; fx.add(C["t4"]+.1,swept(int(1.0*SR),6000,900,.9)*np.linspace(1,0,SR)**1.5,.28); fx.add(C["t4"]+.1,shimmer(1),.4)
q=(C["more"]-C["t5"])/3; [fx.add(C["t5"]+i*q-.02,whoosh(.42,400,4200),.45) for i in range(1,3)]
fx.add(C["more"]-.1,shutter(),.4); d=C["offer"]-C["more"]; fx.add(C["more"],riser(d),.42); IM("offer",.95); IM("khas",.95); fx.add(C["khas"],metal(440),.26); fx.add(C["khas"]+.05,shimmer(),.45); IM("lik",.35)
[fx.add(C[n]-.2,whoosh(.32,400,3600),.42) for n in("n1","n2","n3")]; [IM(n,.62) for n in("n1","n2","n3")]; [fx.add(C[n],metal(392*2**(i*3/12)),.2) for i,n in enumerate(("n1","n2","n3"))]
fx.add(C["price"]-.75,riser(.75),.40); fx.add(C["price"],impact(),1.25); fx.add(C["price"],boom(3.2,30),.9); fx.add(C["price"],metal(330),.32); fx.add(C["price"]+.05,shimmer(2.2),.6); fx.add(C["price"],brass([nt(38),nt(50),nt(57),nt(62),nt(65)],1.3),.55); IM("dz",.55); IM("faqat",.5); fx.add(C["faqat"],shutter(),.4)
W("miss",.5); IM("miss",.45); W("contact",.45); fx.add(C["contact"],metal(700),.14); fx.add(C["book"],tick(1500),.45); fx.add(C["book"]+.03,shimmer(1),.45); IM("book",.35)
fx.add(C["logo"]-.2,riser(C["logoHit"]-C["logo"]+.2),.36); fx.add(C["logo"],shimmer(C["logoHit"]-C["logo"]),.4); IM("logoHit",1.15); fx.add(C["logoHit"],boom(3.2,30),.6); fx.add(C["logoHit"],metal(587),.24); fx.add(C["logoHit"]+.05,shimmer(2),.5); [fx.add(C["logoHit"]+.05+i*.09,tick(2200),.12) for i in range(7)]; W("tag",.22); W("diff",.25)
# ---- mix
vo,_=sf.read(f"{D}/vo.wav"); vo=vo[:N] if len(vo)>=N else np.pad(vo,((0,N-len(vo)),(0,0)))
mb=verb(mu.b,.22)+dr.b; fb=verb(fx.b,.16); e=np.sqrt(np.convolve((vo**2).mean(1),np.ones(4800)/4800,'same')); d=1-.52*np.clip(e/.06,0,1); d=np.convolve(d,np.hanning(7200)/np.hanning(7200).sum(),'same')[:,None]
pr=np.ones(N); i=int((C["price"]-.16)*SR); pr[i:int(C["price"]*SR)]=.05  # half-beat of air before the price lands
mb=np.tanh(mb*.85)*d*pr[:,None]; fb=np.tanh(fb*.8)*(.55+.45*d); fo=np.ones(N); k=int(.7*SR); fo[-k:]=np.linspace(1,0,k)**1.5
sf.write(f"{D}/music.wav",mb*.62,SR); sf.write(f"{D}/sfx.wav",fb*.62,SR); mix=(vo*1.0+mb*.55+fb*.50)*fo[:,None]; mix=flt(mix,28,'high'); sf.write(f"{D}/_raw.wav",mix/np.abs(mix).max()*.9,SR,subtype="FLOAT")
f="loudnorm=I=-14:TP=-1.2:LRA=9"; r=subprocess.run(["ffmpeg","-hide_banner","-i",f"{D}/_raw.wav","-af",f+":print_format=json","-f","null","-"],capture_output=True,text=True).stderr; q=json.loads(re.search(r"\{[^{}]+\}",r[r.rfind("{"):]).group()); subprocess.run(["ffmpeg","-v","error","-y","-i",f"{D}/_raw.wav","-af",f"{f}:measured_I={q['input_i']}:measured_TP={q['input_tp']}:measured_LRA={q['input_lra']}:measured_thresh={q['input_thresh']}:offset={q['target_offset']}:linear=true","-ar","48000","-c:a","pcm_s16le",f"{D}/mix.wav"]); os.remove(f"{D}/_raw.wav"); print("ok",DUR)

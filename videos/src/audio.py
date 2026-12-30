# python3 audio.py <film> <dir with film.hits.json>  -> <dir>/film.wav   (all sound synthesised here)
import sys,json,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000;name,D=sys.argv[1:3];J=json.load(open(f'{D}/{name}.hits.json'));DUR,b=J['dur'],60/J['bpm'];N=int(DUR*SR);B=round(DUR/b)
rng=np.random.default_rng(7);T=lambda d:np.arange(int(d*SR))/SR
def flt(x,f,t='low',o=2):return sosfilt(butter(o,f,t,fs=SR,output='sos'),x)
nz=lambda d:rng.normal(size=int(d*SR))
hz=lambda m:440*2**((m-69)/12)
class Bus:
    def __init__(s):s.x=np.zeros((N+SR*4,2))
    def add(s,t,y,g=1,p=0):
        i=int(round(t*SR))
        if i<0:y=y[-i:];i=0
        n=min(len(y),len(s.x)-i)
        if n>0:s.x[i:i+n,0]+=y[:n]*g*np.sqrt((1-p)/2)*1.41;s.x[i:i+n,1]+=y[:n]*g*np.sqrt((1+p)/2)*1.41
def kick(d=.35):t=T(d);return np.sin(2*np.pi*(48*t+4*(1-np.exp(-38*t))))*np.exp(-t*9)+.25*nz(d)*np.exp(-t*300)
def clap():t=T(.25);e=sum(np.exp(-np.maximum(t-k,0)*(180 if k<.02 else 22))*(t>=k) for k in(0,.01,.021));return flt(nz(.25)*e,[900,6000],'band')*.6
def snare():t=T(.22);return flt(nz(.22),1500,'high')*np.exp(-t*20)*.35+np.sin(2*np.pi*190*t)*np.exp(-t*26)*.6
def hat(d=.05):t=T(d+.03);return flt(nz(d+.03),8000,'high')*np.exp(-t/d*3)*.3
def shk():t=T(.09);return flt(nz(.09),[5000,11000],'band')*np.sin(np.pi*np.minimum(t/.09,1))**2*.3
def saw(f,d,n=3,dt=.006):t=T(d);return sum(2*((f*(1+dt*(k-(n-1)/2))*t+rng.random())%1)-1 for k in range(n))/n
def env(x,a=.01,r=.05):
    n=len(x);A,R=int(a*SR),int(r*SR);e=np.ones(n);e[:A]=np.linspace(0,1,A);e[-R:]*=np.linspace(1,0,R);return x*e
def mar(m,d=.6):t=T(d);f=hz(m);return(np.sin(2*np.pi*f*t)*np.exp(-t*7)+.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*22)+.12*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*45))
def ep(m,d=2):t=T(d);f=hz(m);return env(np.sin(2*np.pi*f*t+1.3*np.exp(-t*4)*np.sin(2*np.pi*f*t)+.25*np.exp(-t*12)*np.sin(2*np.pi*f*14*t))*np.exp(-t*1.4),.004,.1)
def ks(m,d=1.5,br=.5):
    k=int(SR/hz(m));o=np.zeros(int(d*SR));buf=flt(rng.normal(size=k),5000);buf/=abs(buf).max();prev=buf
    for i in range(0,len(o),k):
        seg=o[i:i+k];seg[:]=prev[:len(seg)];prev=.994*(br*prev+(1-br)*np.roll(prev,1))
    return env(o,.001,.1)
def pad(ns,d,c=1200):return env(flt(sum(saw(hz(n),d,5,.004) for n in ns)/len(ns),c),.25,.3)
def cow(m,d=.3):t=T(d);f=hz(m);return flt(np.sign(np.sin(2*np.pi*f*t))+np.sign(np.sin(2*np.pi*f*1.48*t)),[400,5000],'band')*np.exp(-t*10)*.4
def dum():t=T(.4);return np.sin(2*np.pi*(82*t+2.2*(1-np.exp(-30*t))))*np.exp(-t*9)*1.1+flt(nz(.4),900)*np.exp(-t*90)*.4
def tek():t=T(.12);return flt(nz(.12),[1800,7000],'band')*np.exp(-t*50)*.9+np.sin(2*np.pi*640*t)*np.exp(-t*45)*.4
def krk():t=T(.07);return(sum(np.sin(2*np.pi*f*t) for f in(3100,4270,5630))*.15+flt(nz(.07),4000,'high')*.2)*np.exp(-t*60)
def sweep(d,f0,f1):
    n=int(d*SR);H=1024;w=np.hanning(2*H);x=np.pad(nz(d),2*H);o=np.zeros(len(x));fr=np.maximum(np.fft.rfftfreq(2*H,1/SR),1)
    for i in range(0,len(x)-2*H,H):
        c=f0*(f1/f0)**min(1,i/n);o[i:i+2*H]+=np.fft.irfft(np.fft.rfft(x[i:i+2*H]*w)*np.exp(-(np.log(fr/c)/.55)**2))
    o=o[2*H:2*H+n];return o/(abs(o).max()+1e-9)
def sfx(k):
    if k=='pop':t=T(.13);return np.sin(2*np.pi*np.cumsum(420+900*np.minimum(t/.06,1))/SR)*np.exp(-t*28)*.5,0
    if k in('click','tick'):t=T(.04);return np.sin(2*np.pi*(2400 if k=='tick' else 1500)*t)*np.exp(-t*160)*.45+nz(.04)*np.exp(-t*400)*.2,0
    if k=='key':t=T(.05);return flt(nz(.05),[1200,5000],'band')*np.exp(-t*110)*.6,0
    if k=='beep':t=T(.09);return env(np.sin(2*np.pi*2093*t)*.22,.003,.02),0
    if k=='shutter':
        o=np.zeros(int(.22*SR));c=flt(nz(.05),[900,8000],'band')*np.exp(-T(.05)*90)
        for q,g in((0,1),(.075,.7),(.1,.9)):i=int(q*SR);o[i:i+len(c)]+=c*g
        return o*.9,0
    if k=='whoosh':x=sweep(.62,300,4500);return x*np.sin(np.pi*np.linspace(0,1,len(x)))**2*.5,-.18
    if k=='sweep':x=sweep(1.1,500,7000);return x*np.sin(np.pi*np.linspace(0,1,len(x)))*.28,0
    if k=='riser':x=sweep(2*b,200,8000);return x*np.linspace(0,1,len(x))**2*.8,0
    if k=='cut':t=T(.12);return flt(nz(.12),3500,'high')*np.exp(-t*50)*.5+np.sin(2*np.pi*3400*t)*np.exp(-t*60)*.25,0
    if k=='glitch':
        n=int(.42*SR);f=np.repeat(rng.choice([90,220,880,1760,3300,0],14),n//14+1)[:n];return np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*np.repeat(rng.random(28),n//28+1)[:n]*.22,0
    if k=='impact':t=T(1.1);return np.sin(2*np.pi*(38*t+3*(1-np.exp(-20*t))))*np.exp(-t*4)*.9+flt(nz(1.1),2500)*np.exp(-t*14)*.5,0
    if k=='ding':t=T(1.4);return sum(np.sin(2*np.pi*f*t)*np.exp(-t*q) for f,q in((1318,3),(1976,4),(2637,6)))*.13,0
    if k=='paper':x=flt(nz(.3),[1500,9000],'band')*np.repeat(rng.random(30),480);return x*np.sin(np.pi*T(.3)/.3)*.7,0
    if k=='pen':t=T(.7);x=flt(nz(.7),[2500,7000],'band')*(.3+.7*abs(np.sin(2*np.pi*4.5*t)));return x*np.sin(np.pi*t/.7).clip(0)**.5*.22,0
    if k=='tear':n=int(.6*SR);x=flt(nz(.6),[700,9000],'band')*np.repeat(rng.random(150)**2,192);return x*np.sin(np.pi*np.linspace(0,1,n))*1.1,-.2
    if k in('thud','stamp'):t=T(.3);return np.sin(2*np.pi*(70*t+1.5*(1-np.exp(-40*t))))*np.exp(-t*16)*.9+flt(nz(.3),1500)*np.exp(-t*60)*.6,0
    raise KeyError(k)
M,DR,FX,WET=Bus(),Bus(),Bus(),Bus();duck=np.ones(N+SR*4)
def K(u,g=1):
    DR.add(u*b,kick(),g);i=int(u*b*SR);n=min(int(.28*SR),len(duck)-i);duck[i:i+n]=np.minimum(duck[i:i+n],1-.6*np.linspace(1,0,n))
R=lambda a,z,s=1:np.arange(a,z-1e-6,s)
if name.startswith('v1'):    # bright marimba pop
    CH=[(48,[60,64,67,71]),(45,[60,64,69,72]),(41,[60,65,69,72]),(43,[59,62,67,74])]
    for bar in range(0,B//4+1):
        r,c=CH[bar%4];u=bar*4
        if u>=B-2:M.add(u*b,pad([60,64,67],2),.4);M.add(u*b,mar(72,1),.5);continue
        for i,st in enumerate([0,.75,1.5,2,2.75,3.5]):
            y=mar(c[(i*2+bar)%4]+12);M.add((u+st)*b,y,.32,[-.4,.4][i%2]);WET.add((u+st)*b,y,.12)
        for s in(0,2.5):
            t=T(b*1.2);M.add((u+s)*b,env(np.sin(2*np.pi*hz(r-12)*t*2)+.3*saw(hz(r),b*1.2)[:len(t)],.01,.1)*np.exp(-t*2),.34)
        M.add(u*b,pad(c,4*b,1500),.16)
        if u>=6:K(u);K(u+2);K(u+2.5,.6)
        if u>=4:
            for s in(1,3):DR.add((u+s)*b,clap(),.5)
            for s in R(0,4,.5):DR.add((u+s)*b,shk(),.7 if s%1 else .4,.3)
    for u,m in zip([28,28.5,29,29.75,30.5,31,31.5,32],[79,76,79,84,83,79,76,79]):M.add(u*b,mar(m),.4)
elif name.startswith('v2'):  # phonk / electro
    def b808(m,d):t=T(d);return env(np.tanh(3.5*np.sin(2*np.pi*(hz(m)*t+1.2*(1-np.exp(-30*t)))))*np.exp(-t*2.2),.002,.04)
    roots=[29,29,32,27];mel=[77,None,77,80,None,77,75,72,77,None,84,82,80,None,77,75]
    M.add(0,flt(pad([53,56,60],4*b,700),500),.6)
    for u in R(0,4,1):DR.add(u*b,hat(),.8)
    for u in R(4,B-8,.5):
        r=roots[int(u//4)%4];brk=36<=u<42
        if u%1==0 and not brk:K(u,1.05)
        if u%2==1 and not brk:DR.add(u*b,clap(),.8);DR.add(u*b,snare(),.4)
        if not brk or u%1==0:DR.add(u*b,hat(.09 if u%1 else .03),.9,.2)
        if not brk:
            DR.add((u+.25)*b,hat(.02),.5,-.3)
            if u%1==.5 or u%4==0:M.add(u*b,b808(r+(12 if u%4==3.5 else 0),b*.62),.5)
        m=mel[int(u*2)%16]
        if m and u>=8:y=cow(m-12);M.add(u*b,y,.3 if brk else .55);WET.add(u*b,y,.18)
    M.add(36*b,pad([53,56,60,63],6*b,2200),.5)
    for u in R(44,B-1,1):
        K(u);DR.add((u+.5)*b,hat(.09),.8)
        if u%2:DR.add(u*b,clap(),.7)
        if u<B-2:M.add((u+.5)*b,b808(29,b*.6),.5);M.add(u*b,cow([77,80,84,82][int(u)%4]-12),.5)
    M.add((B-1)*b,b808(29,1),.5)
elif name.startswith('v3'):  # synthwave arpeggio
    CH=[(38,[62,65,69,72]),(34,[62,65,70,74]),(41,[60,65,69,72]),(36,[60,64,67,74])]
    for bar in range(0,B//4+1):
        r,c=CH[bar%4];u=bar*4;e=min(4,B-u)
        if e<=0:break
        M.add(u*b,pad(c,e*b,700+900*min(1,u/14)),.5)
        for i,s in enumerate(R(0,e,.25)):
            n=c[[0,2,1,3,2,1,3,0][i%8]]+(12 if i%16>7 else 0);d=.35;y=env(flt(saw(hz(n),d,2,.004),900+1800*min(1,u/24)),.003,.05)*np.exp(-T(d)*11);M.add((u+s)*b,y,.34,.5*np.sin(i));WET.add((u+s)*b,y,.16)
        for s in R(0,e,.5):
            if u>=4:M.add((u+s)*b,env(flt(saw(hz(r),b*.45,2),420),.005,.05),.5)
        if u>=4 and u+3<B:
            K(u);K(u+2);K(u+1.5,.6)
            for s in(1,3):y=snare();DR.add((u+s)*b,y,.65);WET.add((u+s)*b,y,.22)
            for s in R(0,4,.25):DR.add((u+s)*b,hat(.03),.45+.3*(s%1==.5),.25)
elif name.startswith('v4'):  # lo-fi keys + plucked string
    CH=[(38,[57,60,65,69]),(43,[58,62,65,69]),(36,[55,58,64,67]),(41,[57,60,64,69])]
    mel=[(0,74),(1.5,77),(2,76),(2.75,74),(4,70),(5,74),(5.5,72),(7,69),(8,67),(9,70),(9.5,76),(10.5,74),(12,72),(13,69),(14,72),(14.5,74)]
    cr=np.zeros(N)
    for i in rng.integers(0,N-200,int(DUR*22)):cr[i:i+60]+=rng.normal()*np.exp(-np.arange(60)/9)
    M.add(0,cr,.05);M.add(0,flt(nz(DUR),[300,3000],'band'),.006)
    for bar in range(0,B//4):
        r,c=CH[bar%4];u=bar*4
        for i,n in enumerate(c):M.add(u*b+i*.018,ep(n,4*b),.2,(i-1.5)*.25);M.add((u+2.5)*b+i*.012,ep(n,1.6*b),.12,(i-1.5)*.25)
        M.add(u*b,env(np.sin(2*np.pi*hz(r)*T(2.2*b)),.01,.2),.42);M.add((u+2.5)*b,env(np.sin(2*np.pi*hz(r)*T(1.2*b)),.01,.2),.34)
        if 1<=bar<B//4-1:
            K(u,.75);K(u+2.55,.6)
            for s in(1,3):DR.add((u+s)*b+.012,flt(snare(),4000),.6)
            for s in R(0,4,.5):DR.add((u+s+(.07 if s%1 else 0))*b,flt(hat(.03),9000),.6,.2)
    for rep in range(3):
        for u,m in mel:
            if rep*16+u<B-3:y=ks(m,b+.6);M.add((rep*16+u)*b,y,.26,-.15);WET.add((rep*16+u)*b,y,.16)
    M.add((B-3)*b,ks(62,2.2),.4)
else:                        # darbuka + karkabou + hijaz brass
    for u in R(6,B-2,4):
        for s,k in((0,'d'),(.5,'t'),(1.5,'t'),(2,'d'),(3,'t'),(3.5,'k'),(2.5,'k'),(1.25,'k')):
            if u+s<B-1:
                DR.add((u+s)*b,dum() if k=='d' else tek(),{'d':1,'t':.75,'k':.35}[k],{'d':0,'t':.25,'k':-.3}[k])
                if k=='d':K(u+s,.55)
        for s in R(0,4,.25):
            if u+s<B-1:DR.add((u+s)*b,krk(),.9 if s%.75==0 else .45,-.35)
        for s in(1,3):
            if u+s<B-1:DR.add((u+s)*b,clap(),.55)
    def brs(m,d):t=T(d);return env(flt(saw(hz(m),d,4,.008),2600)*(.5+.5*np.exp(-t*7)),.015,.06)
    def stab(u,ns,d=.3,g=.42):
        for n in ns:y=brs(n,d);M.add(u*b,y,g/len(ns)**.5);WET.add(u*b,y,.08)
    for i,u in enumerate([0,1.5,3,4.5]):stab(u,[50,62] if i<3 else [51,63],.45,.6);DR.add(u*b,dum(),1);DR.add(u*b,clap(),.6)
    stab(6,[50,57,62,66],1,.7)
    rf=[(0,62),(.5,63),(1,66),(1.5,67),(2,66),(2.5,63),(3,62),(4,69),(4.5,67),(5,66),(5.5,67),(6,63),(6.5,66),(7,62)]
    for st in R(10,B-6,8):
        for s,m in rf:
            if st+s<B-4:stab(st+s,[m]+([m+12] if st>=26 else []),.27,.34)
    for u in R(8,B-2,.5):M.add(u*b,env(flt(saw(hz(39 if int(u//4)%4==3 else 38),b*.42,2),380),.004,.04),.2 if u%2==1 else .42)
    stab(B-3,[50,62,66,69],1.2,.7)
for t,k,g in J['hits']:
    y,o=sfx(k);FX.add(t+o,y,g);WET.add(t+o,y,g*.12)
t=T(1.6);ir=np.stack([flt(rng.normal(size=len(t))*np.exp(-t*4.5),6000) for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([fftconvolve(WET.x[:,i],ir[:,i])[:N+SR*4] for i in(0,1)],1)
mu=M.x*duck[:,None]*.9
x=(mu+DR.x*.75+FX.x*.62+wet*.8)[:N]
x=np.tanh(x/np.percentile(abs(x),99.7)*.85);n=int(.5*SR);x[-n:]*=np.linspace(1,0,n)[:,None]**1.5;x/=abs(x).max()*1.05
wavfile.write(f'{D}/{name}.wav',SR,(x*32767).astype('i2'))
r=lambda a:np.sqrt((a[:N]**2).mean());print(name,round(DUR,2),'rms music/drums/fx',*(round(r(q),3) for q in(mu,DR.x,FX.x)))

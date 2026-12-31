"""Short cut: slice the voice into phrases, drop each one on a 150 BPM grid -> cues2.json, vo2.wav"""
import json,os,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfiltfilt,fftconvolve
D=os.path.dirname(os.path.abspath(__file__)); SR=48000; B=.4; DUR=17.6
def cut(f,a,b,snap=False):
    x,sr=sf.read(f"{D}/vo2/{f}.wav"); x=resample_poly(x,SR,sr); e=np.convolve(x**2,np.ones(720)/720,'same')
    q=lambda t:(int((t-.09)*SR)+int(np.argmin(e[int((t-.09)*SR):int((t+.09)*SR)])))
    i=q(a) if snap in(1,3) else int(a*SR); j=q(b) if snap in(2,3) else min(len(x),int(b*SR)); x=x[i:j].copy(); n=240; x[:n]*=np.linspace(0,1,n); x[-960:]*=np.linspace(1,0,960); return x*(.125/np.sqrt((x[np.abs(x)>.01]**2).mean()))
P=[(.78,cut("a",.10,1.0)),(1.98,cut("a",1.10,2.42,2)),(3.58,cut("a",2.42,3.75,1)),(5.58,cut("b",.16,1.45)),(6.78,cut("c",.14,1.45)),(8.40,cut("c",1.57,2.75)),(10.0,cut("c",3.06,3.62,2)),(11.58,cut("d",1.72,2.95)),(13.3,cut("brand",0,9)),(15.5,cut("b",1.69,3.1))]
c=dict(stop=.35,crack1=.4,crack2=.6,shatter=.8,khas=1.04,p3=2.0,ph1=2.2,ph2=2.4,ph3=2.6,vid=2.24,iel=2.8,price=3.6,ang1=4.0,ang2=4.4,alf=4.4,miss=5.6,trat=5.74,forsa=6.14,f1=6.8,f1w=7.26,f2=8.4,f2w=8.78,f3=10.0,f4=11.6,logo=13.2,offer2=14.0,offer3=14.4,call=15.2)
json.dump(dict(dur=DUR,beat=B,bpm=150,c=c),open(f"{D}/../cues2.json","w"),indent=1)
o=np.zeros(int(DUR*SR))
for a,x in P: i=int(a*SR); x=x[:len(o)-i]; o[i:i+len(x)]+=x; print(round(a,2),round(a+len(x)/SR,2))
f=lambda x,h,k:sosfiltfilt(butter(2,np.array(h)/(SR/2),k,output='sos'),x,axis=0)
o=f(o,95,'high'); o=o+.5*f(o,3200,'high')+.25*f(o,190,'low'); env=np.sqrt(np.convolve(o**2,np.ones(1200)/1200,'same'))+1e-5; o=np.tanh(o*np.where(env>.08,(.08/env)**.7,1)*2.3)*.8
n=int(.35*SR); r=np.random.default_rng(1); ir=r.standard_normal((n,2))*np.exp(-np.arange(n)/SR*14)[:,None]; ir[:500]=0; ir/=np.sqrt((ir**2).sum(0)); w=np.stack([fftconvolve(o,ir[:,k])[:len(o)] for k in(0,1)],1); sf.write(f"{D}/vo2.wav",np.clip(np.stack([o,o],1)+.09*f(w,[300,6000],'band'),-1,1),SR,subtype="PCM_24")

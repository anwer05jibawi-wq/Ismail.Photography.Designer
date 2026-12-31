"""Hard, fast original score for the short cut. Uses the instruments defined in score.py -> mix2.wav"""
import os; NV=os.environ.get("VOICE",""); SFX_="_"+NV if NV else ""; D=os.path.dirname(os.path.abspath(__file__)); os.environ["CUES"]=f"{D}/../cues2.json"
src=open(f"{D}/score.py").read(); exec(src[:src.index("# ---- harmony")]); mixsrc=src[src.index('f="loudnorm'):]
def glass(d=1.4,n=46):
    o=np.zeros((int((d+.4)*SR),2))
    for i in range(n): q=int(R.random()**2.2*d*SR); f=R.uniform(2200,9500); t=tt(.25); x=np.sin(2*np.pi*f*t)*np.exp(-t*R.uniform(18,60))*R.uniform(.1,.4); p=R.random(); o[q:q+len(x),0]+=x*(1-p); o[q:q+len(x),1]+=x*p
    k=int(.35*SR); o[:k]+=flt(R.standard_normal((k,2))*np.exp(-np.arange(k)/SR*16)[:,None],2500,'high')*1.2; return o
def crack(): t=tt(.22); return flt(R.standard_normal(len(t))*(np.exp(-t*90)+.5*np.where(t>.03,np.exp(-(t-.03)*120),0)),[1500,11000],'band')*1.8+.7*np.sin(2*np.pi*70*t)*np.exp(-t*30)
def bell(f,d=.34): t=tt(d); sq=lambda q:np.sign(np.sin(2*np.pi*q*t)); return flt((sq(f)+.7*sq(f*1.482))*np.exp(-t*11),[500,7000],'band')*.6
def b808(f,d): t=tt(d); return np.tanh(4.5*np.sin(2*np.pi*(f*t+(f*1.2/30)*(1-np.exp(-30*t))))*np.exp(-t*2.2))*np.minimum(1,(d-t)/.02)
mu,dr,fx=Bus(),Bus(),Bus(); K,CL=kick(),clap(); add=fx.add
RIFF=[74,None,74,77,None,74,72,None,69,None,69,72,74,None,77,79]; ROOT=[26,26,29,24]
s16=B/4; quiet=lambda t:(t<C["shatter"]-.01) or (C["f1"]-.22<t<C["f1"]-.01)
for k in range(int((DUR-1.4)/s16)):
    t=k*s16; q=k%16; bar=k//16
    if quiet(t): continue
    hot=C["f1"]-.01<=t<C["logo"]-.01; end=t>=C["logo"]-.01
    if q in((0,3,6,10,12) if hot else (0,6,10)): dr.add(t,K,.95)
    if q in(4,12): dr.add(t,CL,.55)
    if k%2==0 or (hot and q in(5,7,13,15)): dr.add(t,hat(.03 if q%4 else .07),.17,.3*(-1)**k)
    if q in(0,3,6,10): mu.add(t,b808(nt(ROOT[bar%4]+12),s16*(3 if q<10 else 6)),.40)
    n=RIFF[q]
    if n and not end: mu.add(t,bell(nt(n+(12 if hot and bar%2 else 0))),.36 if hot else .25,.25*(-1)**q)
    if end and q%4==0: mu.add(t,pluck(nt([62,65,69,74][q//4]+12),.6),.20)
    if q==0: mu.add(t,pad([nt(ROOT[bar%4]+24),nt(ROOT[bar%4]+36),nt(ROOT[bar%4]+31)],B*4,1400,.02,.1),.22)
I=lambda c,g=.7:add(C[c],impact(),g)
def Wh(c,g=.6,f1=4200,d=.36): add(C[c]-d*.55,whoosh(d,300,f1),g)
[add(q,tick(1100+i*60),.35) for i,q in enumerate(np.cumsum([0,.03,.03,.035,.04,.045,.05,.055]))]; add(0,whoosh(.42,600,5200),.8); add(C["stop"],impact(),.6)
add(C["crack1"],crack(),1.0); add(C["crack2"],crack(),1.2); add(C["crack2"],glass(.3,10),.5); add(C["crack2"],rev(.2),.4); add(C["shatter"],glass(),1.0); I("shatter",1.3); add(C["shatter"],boom(1.4,36),.7); I("khas",.9); add(C["khas"],metal(440),.25)
Wh("p3"); I("p3",.8); [(Wh(x,.6),I(x,.65),add(C[x],metal(392*2**(i/4)),.2)) for i,x in enumerate(("ph1","ph2","ph3"))]; I("iel",.6)
add(C["price"]-.4,riser(.4),.45); I("price",1.3); add(C["price"],boom(1.6,32),.8); add(C["price"],metal(330),.35); Wh("ang1",.6); add(C["ang1"],shutter(),.6); Wh("ang2",.7); I("alf",1.2); add(C["alf"],metal(294),.3); add(C["alf"]+.05,shimmer(1.4),.6); add(C["ang2"]+.34,shutter(),.4)
Wh("miss",.6); I("miss",.7); I("trat",.7); I("forsa",.95); add(C["forsa"]+.1,riser(C["f1"]-C["forsa"]-.3),.35); add(C["f1"]-.22,glitch(),.55)
I("f1",1.2); add(C["f1"],boom(1.4,34),.7); [add(C["f1"]+i*B/2,shutter(),.55) for i in range(8)]; [add(C["f1"]+i*B/2-.1,whoosh(.24,500,5200),.38) for i in range(1,8)]
Wh("f2"); I("f2",.9); [add(C["f2"]+i*B-.06,whoosh(.26,400,3800),.42) for i in range(1,4)]; [add(C["f2"]+i*B/4,tick(1200+(i*7%5)*330),.18,.6*(-1)**i) for i in range(16)]
Wh("f3"); I("f3",.8); [add(C["f3"]+i*B,boom(.4,62),.7) for i in range(4)]; [add(C["f3"]+i*B,pluck(nt(74+[0,3,7,10][i]),.5),.35) for i in range(4)]
Wh("f4",.7); I("f4",.8); [add(C["f4"]+i*B/2,whoosh(.24,300,5600),.62) for i in range(8)]; add(C["logo"]-.5,riser(.5),.45)
I("logo",1.35); add(C["logo"],boom(2.6,30),.8); add(C["logo"],metal(587),.28); add(C["logo"]+.05,shimmer(1.8),.6); I("offer2",.5); I("offer3",.95); add(C["offer3"],metal(440),.25); Wh("call",.5); I("call",.6); add(C["call"]+.05,shimmer(1),.45)
mu.add(DUR-1.4,pad([nt(38),nt(50),nt(57),nt(62)],.6,1600,.01,.7),.5); dr.add(DUR-1.4,impact(),.7)
vo,_=sf.read(f"{D}/vo2{SFX_}.wav"); vo=vo[:N]; e=np.sqrt(np.convolve((vo**2).mean(1),np.ones(2400)/2400,'same')); d=1-.55*np.clip(e/.07,0,1); d=np.convolve(d,np.hanning(3600)/np.hanning(3600).sum(),'same')[:,None]
mb=np.tanh((verb(mu.b,.12)+dr.b)*1.0)*d; fb=np.tanh(verb(fx.b,.12)*.85)*(.6+.4*d); mix=vo*1.05+mb*.55+fb*.5; k=int(.35*SR); mix[-k:]*=np.linspace(1,0,k)[:,None]; mix=flt(mix,28,'high'); mix=np.tanh(mix*1.1); sf.write(f"{D}/_raw{SFX_}.wav",mix/np.abs(mix).max()*.9,SR,subtype="FLOAT")
exec(mixsrc.replace("/mix.wav",f"/mix2{SFX_}.wav").replace("/_raw.wav",f"/_raw{SFX_}.wav"))

"""Shape text (Arabic included) with HarfBuzz and export outlines for 3D extrusion -> assets/glyphs.json"""
import json,io,uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
W=[("ismail","Ismail","Montserrat-Italic",900),("pd","Photography Designer","Montserrat-Italic",800),
("price","3000","Alexandria",900),("dz","دج","Alexandria",900),("offer1","عرض","Alexandria",900),("offer2","خاص","Alexandria",900),
("n1","1","Alexandria",900),("n2","2","Alexandria",900),("n3","3","Alexandria",900),("n300","300","Alexandria",900),("alf","ألف","Alexandria",900),("n03","03","Alexandria",900),("shop","محلّك","Alexandria",800),("prod","منتجك","Alexandria",800)]
out={}; cache={}
for key,txt,fam,w in W:
    if (fam,w) not in cache:
        f=instantiateVariableFont(TTFont(f"fonts/{fam}.ttf"),{"wght":w},overlap=3); b=io.BytesIO(); f.save(b); cache[fam,w]=(f,hb.Font(hb.Face(b.getvalue())))
    f,hf=cache[fam,w]; gs=f.getGlyphSet(); names=f.getGlyphOrder(); upm=f['head'].unitsPerEm
    buf=hb.Buffer(); buf.add_str(txt); buf.guess_segment_properties(); hb.shape(hf,buf)
    x=0; gl=[]
    for i,p in zip(buf.glyph_infos,buf.glyph_positions):
        pen=DecomposingRecordingPen(gs); gs[names[i.codepoint]].draw(pen)
        gl.append(dict(x=(x+p.x_offset)/upm,y=p.y_offset/upm,c=[[op,[[round(a/upm,4) for a in pt] if pt else None for pt in args]] for op,args in pen.value])); x+=p.x_advance
    out[key]=dict(w=x/upm,g=gl); print(key,len(gl),round(x/upm,2))
json.dump(out,open("assets/glyphs.json","w"),separators=(",",":"))

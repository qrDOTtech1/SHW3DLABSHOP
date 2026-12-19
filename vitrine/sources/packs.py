from PIL import Image
import os
B=Image.open
def compo(nom, L):
    W=Image.new("RGBA",(1520,1140))
    for f,x,y,s,r in L:
        i=B(f"photos/{f}.webp").convert("RGBA"); i=i.rotate(r,Image.BICUBIC,expand=False); i=i.resize((int(1520*s),int(1140*s)),Image.LANCZOS); t=Image.new("RGBA",W.size); t.paste(i,(2*x,2*y)); W=Image.alpha_composite(W,t)
    W.save(f"photos/{nom}.webp",quality=84,method=6)
compo("pack-artisan",[("support-btp",150,-20,.8,0),("carte-btp",-30,180,.66,0),("porte-cle-btp",390,290,.48,0)])
compo("pack-lancement",[("carte-pro",40,-50,.82,0),("carte-pro",140,160,.5,14),("carte-pro",330,200,.5,-6)])

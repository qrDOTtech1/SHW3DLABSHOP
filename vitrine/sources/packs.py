from PIL import Image
import os
B=Image.open
def compo(nom, L):
    W=Image.new("RGBA",(760,570))
    for f,x,y,s,r in L:
        i=B(f"photos/{f}.webp").convert("RGBA"); i=i.rotate(r,Image.BICUBIC,expand=False); i=i.resize((int(760*s),int(570*s)),Image.LANCZOS); t=Image.new("RGBA",W.size); t.paste(i,(x,y)); W=Image.alpha_composite(W,t)
    W.save(f"photos/{nom}.webp",quality=84,method=6)
compo("pack-artisan",[("support-btp",150,-20,.8,0),("carte-btp",-30,180,.66,0),("porte-cle-btp",390,290,.48,0)])
compo("pack-lancement",[("carte-pro",40,-50,.82,0),("carte-pro",140,160,.5,14),("carte-pro",330,200,.5,-6)])
fs=sorted(os.listdir("photos")); P=Image.new("RGB",(8*240,((len(fs)+7)//8)*190),"#2b2520")
for k,f in enumerate(fs):
    i=B("photos/"+f).convert("RGBA").resize((240,180)); P.paste(i,((k%8)*240,(k//8)*190),i)
P.save("C:/Users/Super/AppData/Local/Temp/claude/s/919311576780/scratchpad/outils/pp.jpg")

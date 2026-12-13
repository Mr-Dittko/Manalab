#!/usr/bin/env python3
"""Détourage par chroma-key (fond vert #00FF00) des sprites de créatures générés par l'IA graphique.
Usage : python3 tools/detourage_fond_vert.py <dossier_entree_png> <dossier_sortie>   (nécessite numpy + Pillow)
Sortie : <id>.png (RGBA 512x512, sujet centré, marge 7 %) puis à convertir en WebP :
  python3 -c "from PIL import Image; Image.open('x.png').save('img/creatures/x.webp','WEBP',quality=88,method=6)"
Principe : inondation du fond depuis les bords + trous fermés (zones vert franc >= 400 px), bords adoucis, vert retiré des contours.
Contrôler le résultat sur fond SOMBRE et sur fond CLAIR (parties blanches/translucides). Hors build du jeu (outil de production d'images)."""
import numpy as np, sys, os
from PIL import Image
from collections import deque
def key(path):
    im=Image.open(path).convert('RGB'); a=np.asarray(im).astype(np.float32); h,w,_=a.shape
    r,g,b=a[...,0],a[...,1],a[...,2]
    dist=np.sqrt(r**2+(g-255)**2+b**2)
    gm=g-np.maximum(r,b)               # dominance du vert
    near=(dist<95)|((gm>110)&(g>180)&(r<110)&(b<110))
    # composantes de fond : connexes au bord (inondation par lignes, numpy-friendly via BFS sur masque)
    bg=np.zeros((h,w),bool); dq=deque()
    for x in range(w):
        for y in (0,h-1):
            if near[y,x]: bg[y,x]=True; dq.append((y,x))
    for y in range(h):
        for x in (0,w-1):
            if near[y,x] and not bg[y,x]: bg[y,x]=True; dq.append((y,x))
    while dq:
        y,x=dq.popleft()
        for ny,nx in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=ny<h and 0<=nx<w and near[ny,nx] and not bg[ny,nx]: bg[ny,nx]=True; dq.append((ny,nx))
    # trous fermés : zones vert-clé franches (très proches de #00FF00), assez grandes
    strict=(dist<60)&~bg; lab=np.zeros((h,w),np.int32); k=0
    ys,xs=np.nonzero(strict)
    for y0,x0 in zip(ys,xs):
        if lab[y0,x0]: continue
        k+=1; lab[y0,x0]=k; q=deque([(y0,x0)]); pix=[]
        while q:
            y,x=q.popleft(); pix.append((y,x))
            for ny,nx in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if 0<=ny<h and 0<=nx<w and strict[ny,nx] and not lab[ny,nx]: lab[ny,nx]=k; q.append((ny,nx))
        if len(pix)>=400:
            for y,x in pix: bg[y,x]=True
    # alpha : 0 sur le fond, bord adouci (rampe selon la distance au vert-clé près du fond)
    from PIL import ImageFilter
    bgi=Image.fromarray((bg*255).astype('uint8'))
    near_bg=np.asarray(bgi.filter(ImageFilter.MaxFilter(7)))>0   # voisinage du fond (3 px)
    soft=np.clip((dist-60)/80.0,0,1)
    alpha=np.where(bg,0.0,np.where(near_bg,soft,1.0))
    # décontamination : on retire la dominante verte des bords
    spill=near_bg&~bg
    gmax=np.maximum(r,b)+8
    g2=np.where(spill,np.minimum(g,gmax),g)
    out=np.stack([r,g2,b,alpha*255],-1).clip(0,255).astype('uint8')
    return Image.fromarray(out,'RGBA')
def fit(rgba,S=512,m=0.07):
    bb=rgba.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox(); rgba=rgba.crop(bb)
    box=int(S*(1-2*m)); r=min(box/rgba.width,box/rgba.height); nw,nh=max(1,round(rgba.width*r)),max(1,round(rgba.height*r))
    # redimension en alpha pré-multiplié (pas de liseré)
    arr=np.asarray(rgba).astype(np.float32); al=arr[...,3:4]/255; pm=np.concatenate([arr[...,:3]*al,arr[...,3:4]],-1)
    big=Image.fromarray(pm.clip(0,255).astype('uint8'),'RGBA').resize((nw,nh),Image.LANCZOS)
    pm2=np.asarray(big).astype(np.float32); a2=pm2[...,3:4]/255
    rgb=np.where(a2>0.004,pm2[...,:3]/np.maximum(a2,0.004),0)
    res=Image.fromarray(np.concatenate([rgb,pm2[...,3:4]],-1).clip(0,255).astype('uint8'),'RGBA')
    c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(res,((S-nw)//2,(S-nh)//2)); return c
if __name__=='__main__':
    src,dst=sys.argv[1],sys.argv[2]; os.makedirs(dst,exist_ok=True)
    for f in sorted(os.listdir(src)):
        if f.lower().endswith('.png'):
            fit(key(os.path.join(src,f))).save(os.path.join(dst,f)); print('ok',f)

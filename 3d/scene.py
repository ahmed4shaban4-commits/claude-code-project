import bpy, sys, math, os
from mathutils import Vector, Matrix, Euler
from math import sin, cos, pi, radians as R
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out'); os.makedirs(OUT,exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
M={}
def lin(h):
    h=h.lstrip('#'); h=h if len(h)==6 else ''.join(x*2 for x in h); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(h,rough=.45,sss=0,coat=0):
    k=(h,rough,sss,coat)
    if k in M: return M[k]
    m=bpy.data.materials.new(h); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=rough
    if sss:
        b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.12,.05,.03); b.inputs['Subsurface Scale'].default_value=.6
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    M[k]=m; return m
def mesh(v,f,m,smooth=True):
    me=bpy.data.meshes.new('m'); me.from_pydata(v,[],f); me.update()
    o=bpy.data.objects.new('o',me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def ball(loc,s,m,rot=(0,0,0),fn=None,n=48):
    if not hasattr(s,'__len__'): s=(s,s,s)
    v=[];f=[];h=n//2
    for i in range(h+1):
        t=pi*i/h
        for j in range(n):
            p=2*pi*j/n; q=Vector((sin(t)*cos(p),sin(t)*sin(p),cos(t)))
            if fn: q=fn(q,p,t)
            v.append((q.x*s[0],q.y*s[1],q.z*s[2]))
    for i in range(h):
        for j in range(n): f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    o=mesh(v,f,m); o.location=loc; o.rotation_euler=rot; return o
def spline(P,k=8):
    P=[Vector(p) for p in P]; Q=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; r=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]
        for j in range(k):
            t=j/k; r.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    r.append(P[-1]); return r
def lathe(prof,m,a0=0,a1=2*pi,n=72,rip=None,thick=0):
    pr=spline([(r,z,0) for r,z in prof],8); full=abs(a1-a0-2*pi)<1e-6; c=n if full else n+1
    v=[];f=[]
    for q in pr:
        for j in range(c):
            a=a0+(a1-a0)*j/n; r=max(q[0],0)*(1+(rip(a,q[1]) if rip else 0)); v.append((r*cos(a),r*sin(a),q[1]))
    for i in range(len(pr)-1):
        for j in range(n): f.append((i*c+j,i*c+(j+1)%c,(i+1)*c+(j+1)%c,(i+1)*c+j))
    o=mesh(v,f,m)
    if thick:
        s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=1
        b=o.modifiers.new('b','BEVEL'); b.width=thick*.4; b.segments=3
    return o
def tube(P,rad,m,n=24,flat=1,k=8):
    Rr=spline([(r,0,0) for r in rad],k) if len(rad)==len(P) else None
    P=spline(P,k); v=[];f=[]; N=len(P); up=Vector((0,0,1))
    T0=(P[1]-P[0]).normalized()
    if abs(T0.dot(up))>.9: up=Vector((0,1,0))
    x=T0.cross(up).normalized()
    rings=[]
    for i,p in enumerate(P):
        t=(P[min(i+1,N-1)]-P[max(i-1,0)]).normalized(); x=(x-t*x.dot(t)).normalized(); y=t.cross(x)
        rings.append((p,t,x.copy(),y,max(Rr[i][0],.002)))
    full=[]
    def cap(r,sg):
        p,t,x,y,rr=r; return [(p+t*sg*rr*sin(a),t,x,y,max(rr*cos(a),.0008)) for a in (pi/2,pi/3,pi/6)]
    full=cap(rings[0],-1)+rings+cap(rings[-1],1)[::-1]
    for p,t,x,y,rr in full:
        for j in range(n):
            a=2*pi*j/n; v.append(tuple(p+x*rr*cos(a)+y*rr*flat*sin(a)))
    for i in range(len(full)-1):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    return mesh(v,f,m)
def box(loc,d,m,bev=.03,rot=(0,0,0),taper=1):
    x,y,z=[a/2 for a in d]; q=taper
    v=[(-x*q,-y*q,-z),(x*q,-y*q,-z),(x*q,y*q,-z),(-x*q,y*q,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    o=mesh(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,True)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=5; b.harden_normals=True
    o.location=loc; o.rotation_euler=rot; return o
def grp(objs,loc=(0,0,0),rot=(0,0,0),s=1):
    e=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent=e
    e.location=loc; e.rotation_euler=[R(a) for a in rot]; e.scale=(s,s,s); return e

# ---------- food ----------
LEAF='#4fae4a'; DLEAF='#2f8a3c'
def leaf(P,w,c=LEAF,flat=.22): return tube(P,[w*.3,w,w*.75,w*.05],mat(c,.5),flat=flat)
def calyx(z,r,c=DLEAF,n=5):
    o=[]
    for i in range(n):
        a=2*pi*i/n+.3; o.append(tube([(0,0,z),(cos(a)*r*.5,sin(a)*r*.5,z+.03),(cos(a)*r,sin(a)*r,z-.04)],[r*.16,r*.2,.012],mat(c,.5),flat=.45))
    o.append(tube([(0,0,z),(.02,0,z+.12),(.06,0,z+.22)],[.045,.04,.045],mat(c,.5))); return o
def tomato(c='#ee3b34'):
    f=lambda q,p,t:q*(1+.035*cos(5*p)*sin(t)-.22*math.exp(-(t/.38)**2))
    return grp([ball((0,0,0),(.52,.52,.44),mat(c,.25,.1,.6),fn=f)]+calyx(.35,.3))
def carrot():
    rip=lambda a,z:.022*sin(z*26)
    o=[lathe([(.0,-.75),(.07,-.68),(.17,-.25),(.25,.2),(.24,.4),(.1,.47),(0,.46)],mat('#ff8a1f',.4,.1,.3),rip=rip)]
    for i in range(6):
        a=i*2*pi/6; r=.2+.07*(i%2); o.append(leaf([(0,0,.42),(cos(a)*r*.4,sin(a)*r*.4,.66),(cos(a)*r,sin(a)*r,.88),(cos(a)*r*1.6,sin(a)*r*1.6,1.0)],.075,LEAF if i%2 else DLEAF,.5))
    return grp(o)
def eggplant():
    o=[tube([(0,0,-.55),(-.04,0,-.2),(-.02,0,.2),(.1,0,.5)],[.24,.34,.24,.15],mat('#5b2a86',.18,.05,.9),n=40)]
    top=(.13,0,.58)
    for i in range(5):
        a=2*pi*i/5; o.append(tube([top,(.1+cos(a)*.13,sin(a)*.13,.55),(.05+cos(a)*.2,sin(a)*.2,.36)],[.06,.075,.015],mat(DLEAF,.5),flat=.4))
    o.append(tube([top,(.17,0,.7),(.27,0,.78)],[.06,.045,.055],mat(DLEAF,.5))); return grp(o)
def pepper(c='#ffc21a'):
    f=lambda q,p,t:q*(1+.09*cos(4*p)*sin(t)-.3*math.exp(-(t/.35)**2)-.12*math.exp(-((pi-t)/.35)**2))
    return grp([ball((0,0,0),(.44,.44,.54),mat(c,.2,.1,.8),fn=f),tube([(0,0,.3),(.02,0,.5),(.12,0,.64)],[.07,.05,.06],mat(DLEAF,.5)),ball((0,0,.36),(.17,.17,.05),mat(DLEAF,.5))])
def cucumber():
    return grp([tube([(0,0,-.62),(.07,0,-.2),(.06,0,.25),(-.03,0,.62)],[.13,.19,.19,.13],mat('#3f9b45',.3,.05,.4))]+
      [ball((.06+.175*cos(a),.175*sin(a),z),.018,mat('#7fca6a',.4)) for z,a in [(-.4,4),(-.2,5),(-.05,4.2),(.1,5.2),(.25,4.4),(.4,5),(-.3,5.6),(.18,3.7),(0,5.9)]])
def broccoli():
    g=mat('#3f9f48',.75); o=[tube([(0,0,-.55),(0,0,-.2),(0,0,.1)],[.15,.14,.22],mat('#a9d67f',.5))]
    import random; r=random.Random(4)
    for i in range(46):
        t=math.acos(1-1.25*(i+.5)/46); p=i*2.39996
        o.append(ball((.36*sin(t)*cos(p),.36*sin(t)*sin(p),.14+.3*cos(t)),.125+.03*r.random(),mat('#3f9f48' if i%3 else '#58b653',.8),n=16))
    return grp(o)
def banana(n=3):
    o=[]
    for i in range(n):
        a=(i-(n-1)/2)*.42
        b=tube([(0,0,.55),(.02,-.12,.35),(0,-.3,0),(0,-.27,-.36),(0,-.1,-.58)],[.05,.1,.145,.12,.05],mat('#ffd42e',.4,.1,.2))
        t=ball((0,-.08,-.61),.05,mat('#6b4a1c',.6)); s=tube([(0,.02,.68),(0,0,.52)],[.055,.05],mat('#c9b02a',.5))
        o.append(grp([b,t,s],rot=(0,0,math.degrees(a))))
    return grp(o)
def orange(): return grp([ball((0,0,0),(.42,.42,.4),mat('#ff9a1c',.38,.15,.25)),ball((0,0,.39),.045,mat(DLEAF)),leaf([(0,0,.4),(.12,0,.5),(.26,0,.52),(.38,0,.46)],.1)])
def bread():
    f=lambda q,p,t:q*(1+.03*sin(3*p+1)+.02*sin(7*p))
    o=[]
    for i,(z,x,y) in enumerate([(0,0,0),(.2,.06,.02),(.4,-.04,-.02)]):
        o.append(ball((x,y,z),(.62,.62,.13),mat(['#d99a4e','#e3a95e','#eab871'][i],.7,.1),fn=f,rot=(0,0,i)))
    for a,b,s in [(.2,-.1,.1),(-.25,.05,.12),(0,.25,.08),(.05,-.35,.09),(-.2,-.28,.07),(.33,.15,.07)]: o.append(ball((a-.04,b-.02,.4+.13*math.sqrt(max(0,1-(a*a+b*b)/.38))-.012),(s,s,.018),mat('#cf8a42',.8)))
    return grp(o)
def drumstick():
    return grp([lathe([(0,.62),(.2,.6),(.4,.38),(.42,.1),(.27,-.2),(.13,-.36),(.0,-.38)],mat('#c9702e',.35,.1,.5),rip=lambda a,z:.02*sin(4*a+z*5)),
      tube([(0,0,-.3),(0,0,-.72)],[.075,.075],mat('#fff3e2',.5)),ball((-.07,0,-.78),.1,mat('#fff3e2',.5)),ball((.07,0,-.78),.1,mat('#fff3e2',.5))])
def milk():
    w=mat('#ffffff',.4); p=mat('#ff5c9c',.4); o=[box((0,0,-.12),(.62,.62,.95),w,.03),box((0,0,-.38),(.635,.635,.3),p,.03)]
    v=[(-.31,-.31,.35),(.31,-.31,.35),(.31,.31,.35),(-.31,.31,.35),(-.31,0,.66),(.31,0,.66)]
    r=mesh(v,[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4)],p,False); o.append(r)
    o+=[box((0,0,.7),(.62,.05,.14),p,.015),ball((0,-.315,.05),(.13,.02,.17),mat('#ffd1e3',.4))]
    egg=lambda q,p,t:Vector((q.x*(1-.12*q.z),q.y*(1-.12*q.z),q.z*1.25))
    o+=[ball((.5,-.35,-.37),.2,mat('#f7d6b4',.5,.2),fn=egg)]; return grp(o)
def pantry():
    o=[lathe([(0,-.6),(.24,-.6),(.27,-.55),(.27,.05),(.24,.22),(.1,.42),(.09,.6),(.0,.6)],mat('#ffc83a',.15,.2,.9)),
       lathe([(0,.56),(.12,.56),(.12,.74),(.1,.77),(0,.77)],mat('#ff4f93',.4)),
       lathe([(.275,-.42),(.28,-.4),(.28,-.05),(.275,-.03)],mat('#fff6fa',.5))]
    a=grp(o,(-.24,.1,0))
    c=[lathe([(0,-.6),(.26,-.6),(.28,-.57),(.28,.03),(.26,.06),(.24,.03),(0,.03)],mat('#dfe3ea',.25)),lathe([(.284,-.52),(.288,-.5),(.288,-.04),(.284,-.02)],mat('#e8413b',.4)),ball((-.03,-.28,-.27),(.13,.03,.13),mat('#ffe1d5',.5))]
    return grp([a,grp(c,(.36,-.2,0))])
def spray():
    p=mat('#7c6cf0',.3,0,.5)
    o=[lathe([(0,-.65),(.27,-.65),(.31,-.58),(.31,-.1),(.24,.15),(.11,.3),(.11,.36),(0,.36)],mat('#5cc8ee',.2,.1,.7)),lathe([(.315,-.48),(.32,-.46),(.32,-.16),(.312,-.14)],mat('#ffffff',.5)),
       box((-.05,0,.43),(.26,.2,.16),p,.04),box((-.1,0,.6),(.5,.2,.2),p,.06),box((-.38,0,.62),(.1,.11,.11),mat('#ffffff'),.02),tube([(-.2,0,.5),(-.25,0,.38),(-.22,0,.28)],[.035,.04,.035],p)]
    return grp(o)
def basket_bag(c='#ff6fa8',hand=True,w=1.0,d=.6,h=1.0,dark='#e0427f'):
    m=mat(c,.6); o=[box((0,0,h/2),(w,d,h),m,.06,taper=.88)]
    o.append(box((0,0,h-.03),(w*1.03,d*1.04,.09),mat(dark,.6),.03))
    for s in ((-1,1) if hand else ()): o.append(tube([(-w*.25,s*d*.5,h*.86),(-w*.24,s*d*.55,h*1.25),(0,s*d*.56,h*1.42),(w*.24,s*d*.55,h*1.25),(w*.25,s*d*.5,h*.86)],[.035]*5,mat(dark,.6)))
    return o
def heart(loc,s,c,rot=(0,0,0)):
    v=[];n=48
    for k,(sc,y) in enumerate([(.8,-.12),(1,-.05),(1,.05)]):
        for i in range(n):
            t=2*pi*i/n; x=16*sin(t)**3/17; z=(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))/17; v.append((x*sc,y,z*sc))
    f=[tuple(range(n))]+[(k*n+i,(k+1)*n+i,(k+1)*n+(i+1)%n,k*n+(i+1)%n) for k in range(2) for i in range(n)]
    o=mesh(v,f,mat(c,.4,0,.3)); o.scale=(s,s,s); o.location=loc; o.rotation_euler=rot; return o
def otherbag(): return grp(basket_bag('#ff7fb2',w=1.0,d=.55,h=.95)+[heart((0,-.285,.46),.2,'#fff')],(0,0,-.6))
def coins():
    o=[]
    for x,y,n in [(-.3,.1,4),(.32,-.12,2)]:
        for i in range(n): o.append(lathe([(0,-.05),(.3,-.05),(.33,-.03),(.33,.03),(.3,.05),(.24,.045),(.23,.03),(0,.03)],mat('#ffc21f',.25,0,.6))); o[-1].location=(x+.03*sin(i*9),y,-.45+i*.115)
    c=lathe([(0,-.05),(.37,-.05),(.4,-.03),(.4,.03),(.37,.05),(.3,.045),(.29,.02),(0,.02)],mat('#ffcf3d',.25,0,.6)); c.rotation_euler=(R(78),0,R(12)); c.location=(.28,-.1,.2); o.append(c)
    return grp(o)
def brief():
    b=mat('#b5673a',.45,0,.2); d=mat('#8a4726',.5); o=[box((0,0,-.1),(1.2,.4,.82),b,.09),box((0,-.01,.1),(1.215,.42,.44),d,.09),box((0,-.23,-.12),(.18,.06,.2),mat('#ffd04a',.25,0,.6),.03)]
    o.append(tube([(-.22,0,.28),(-.21,0,.48),(0,0,.52),(.21,0,.48),(.22,0,.28)],[.045]*5,d)); return grp(o)

# ---------- Maryam ----------
SK='#f4b48c'
def maryam():
    skin=mat(SK,.5,.25); hair=mat('#4a2417',.35,0,.35); pink=mat('#ff5b9b',.6); dpink=mat('#d92f76',.55); white=mat('#fff7fa',.65); O=[]
    C=Vector((0,0,2.72)); Rd=Vector((.80,.74,.72))
    cheek=lambda q,p,t:Vector((q.x*(1+.06*math.exp(-((q.z+.4)/.3)**2)),q.y,q.z))
    O.append(ball(C,Rd,skin,fn=cheek,n=72))
    def H(ax,az,out=0):
        d=Vector((sin(R(ax))*cos(R(az)),-cos(R(ax))*cos(R(az)),sin(R(az)))); p=Vector((d.x*Rd.x*(1+.06*math.exp(-((d.z+.4)/.3)**2)),d.y*Rd.y,d.z*Rd.z))
        n=Vector((p.x/Rd.x**2,p.y/Rd.y**2,p.z/Rd.z**2)).normalized(); return C+p+n*out,n
    def stick(ax,az,s,m,out=0,roll=0):
        p,n=H(ax,az,out); o=ball(p,s,m,n=32); o.rotation_mode='QUATERNION'
        o.rotation_quaternion=(-n).to_track_quat('Y','Z') if False else (n.to_track_quat('-Y','Z') @ Euler((0,R(roll),0)).to_quaternion()); return o
    def patch(fn,m,out,n=40):
        v=[];f=[]
        for i in range(n+1):
            for j in range(13):
                ax,az=fn(-1+2*i/n,-1+2*j/12); v.append(tuple(H(ax,az,out)[0]))
        for i in range(n):
            for j in range(12): f.append((i*13+j,(i+1)*13+j,(i+1)*13+j+1,i*13+j+1))
        return mesh(v,f,m)
    for sg in (-1,1):
        O+=[stick(sg*24,-5,(.115,.05,.155),mat('#ffffff',.2,0,.8),-.004),
            stick(sg*23,-5.5,(.092,.045,.128),mat('#3a1a12',.12,0,1),.018),
            stick(sg*23-3.0,-1,(.034,.02,.042),mat('#ffffff',.2),.057),stick(sg*23+2.8,-9.5,(.017,.014,.02),mat('#ffffff',.2),.059)]
        O.append(tube([H(sg*14,3.5,.02)[0],H(sg*18,8,.03)[0],H(sg*25,9,.03)[0],H(sg*32,4.5,.03)[0],H(sg*36,4,.05)[0]],[.012,.024,.026,.022,.007],mat('#2a120c',.3)))
        O.append(tube([H(sg*15,20.5,.012)[0],H(sg*23,23.5,.018)[0],H(sg*33,18,.012)[0]],[.014,.022,.010],hair))
        O.append(patch(lambda u,v:(sg*39+9.5*u*math.sqrt(1-v*v),-21+6.2*v),mat('#ff8f97',.7),.004))
        ear=ball((sg*.80,.02,2.66),(.09,.12,.15),skin); O.append(ear)
        O.append(ball((sg*.86,-.04,2.47),.055,mat('#ffcf3d',.2,0,.8)))
    O.append(stick(0,-14,(.055,.055,.042),mat('#ee9d78',.5,.25),.018))
    # smile
    top=lambda u:-28.5+4.5*u*u
    dep=lambda u:10.5*max(0,1-u*u)**.62
    O.append(patch(lambda u,v:(15.5*u,top(u)-dep(u)*(v+1)/2),mat('#8c1f33',.4),.006))
    O.append(patch(lambda u,v:(13.5*u,top(u)-.5-dep(u)*.30*(v+1)/2),mat('#ffffff',.3),.012))
    O.append(patch(lambda u,v:(8.5*u,top(8.5*u/15.5)-dep(8.5*u/15.5)+.9+3.4*math.sqrt(max(0,1-u*u))*(v+1)/2),mat('#ff7d8c',.4),.012))
    for sg in (-1,1): O.append(tube([H(sg*14.6,-24.9,.008)[0],H(sg*16.3,-23.6,.008)[0],H(sg*17.2,-22.2,.006)[0]],[.013,.013,.006],mat('#b5524f',.5)))
    # hair cap minus face
    cap=ball(C+Vector((0,.05,.05)),(.90,.86,.83),hair,n=96)
    cut=ball(C+Vector((0,-.74,-.34)),(.735,.62,.80),hair,n=64); low=box(C+Vector((0,0,-1.12)),(3,3,1.1),hair,.01)
    for c in (cut,low):
        b=cap.modifiers.new('b','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'; c.hide_render=True
    bv=cap.modifiers.new('r','REMESH'); bv.mode='VOXEL'; bv.voxel_size=.018; sm=cap.modifiers.new('s','SMOOTH'); sm.iterations=14; sm.factor=.6
    O.append(cap)
    # fringe & locks
    O.append(tube([H(-6,64,.10)[0],H(12,49,.10)[0],H(33,33,.09)[0],H(55,14,.09)[0],H(66,-6,.08)[0]],[.05,.15,.17,.12,.02],hair,flat=.6))
    O.append(tube([H(-2,64,.10)[0],H(-16,52,.10)[0],H(-36,36,.09)[0],H(-57,16,.09)[0],H(-66,-6,.08)[0]],[.05,.14,.16,.12,.02],hair,flat=.6))
    for sg in (-1,1): O.append(tube([(sg*.80,-.16,2.9),(sg*.90,-.12,2.55),(sg*.88,-.10,2.2),(sg*.74,-.16,2.03)],[.10,.17,.16,.02],hair,flat=.75))
    O.append(tube([(-.62,.45,2.5),(0,.62,2.2),(.62,.45,2.5)],[.3,.4,.3],hair))
    # bun with strands
    O.append(ball((.12,.2,3.70),(.36,.36,.32),hair)); O.append(tube([(-.16,-.02,3.62),(.06,-.12,3.82),(.36,-.02,3.80),(.46,.18,3.66)],[.03,.1,.1,.03],hair))
    # headscarf band + bow
    band=[]
    for i in range(41):
        a=pi*i/40; band.append((C.x+.925*cos(a),C.y-.13-.02*sin(a),C.z+.06+.86*sin(a)))
    b=tube(band,[.055+.055*sin(pi*i/40) for i in range(41)],pink,k=2,flat=.45,n=28); O.append(b)
    bx=(-.40,-.27,3.52)
    for sg,rt in ((-1,25),(1,-25)): O.append(ball((bx[0]+sg*.2,bx[1]-.03,bx[2]+.09+sg*.07),(.25,.12,.21),pink,rot=(0,R(rt-12),0),fn=lambda q,p,t,sg=sg:Vector((q.x,q.y*(.55+.45*sg*q.x),q.z*(.55+.45*sg*q.x)))))
    O.append(ball((bx[0],bx[1]-.04,bx[2]+.09),.09,dpink))
    # white dots on band
    for i in (6,9,12,24,27,30,33):
        p=Vector(band[i]); n=(p-C); n.y=0; n.normalize(); O.append(ball(p+n*.085+Vector((0,-.045,0)),.026,white,n=16))
    # body
    O.append(lathe([(0,1.75),(.17,1.78),(.16,2.0),(.16,2.2)],skin))
    fold=lambda a,z:.035*cos(9*a)*max(0,(1.25-z))
    O.append(lathe([(.70,.52),(.74,.56),(.64,.85),(.49,1.15),(.42,1.35),(.45,1.58),(.40,1.78),(.24,1.92),(.15,1.95)],pink,rip=fold))
    O.append(lathe([(0,.62),(.5,.62),(.7,.55)],dpink))
    O.append(lathe([(.15,1.90),(.25,1.90),(.31,1.84),(.33,1.79)],white,thick=.03))
    ap=-pi/2; O.append(lathe([(.715,.66),(.655,.85),(.515,1.12),(.445,1.32)],white,ap-.85,ap+.85,rip=fold,thick=.022))
    O.append(lathe([(.445,1.32),(.475,1.52),(.455,1.68)],white,ap-.5,ap+.5,thick=.022))
    O.append(lathe([(.45,1.27),(.468,1.30),(.468,1.36),(.45,1.39)],dpink,thick=.015))
    O.append(heart((0,-.665,.98),.10,'#ff5b9b',(R(-22),0,0)))
    for sg in (-1,1):
        O.append(tube([(sg*.24,0,.62),(sg*.24,0,.35),(sg*.24,0,.14)],[.13,.115,.10],skin))
        O.append(ball((sg*.25,-.07,.10),(.155,.23,.12),dpink)); O.append(box((sg*.25,-.07,.025),(.29,.44,.05),white,.02))
        O.append(ball((sg*.45,0,1.68),(.19,.2,.19),pink))
    # arms: her left (viewer right) holds notepad, right holds pencil
    O.append(tube([(.52,-.02,1.62),(.78,-.10,1.40),(.92,-.38,1.40),(.80,-.66,1.52)],[.115,.105,.095,.09],skin))
    O.append(tube([(-.52,-.02,1.62),(-.74,-.12,1.30),(-.56,-.48,1.20),(-.22,-.72,1.36)],[.115,.105,.095,.09],skin))
    # notepad
    N=[box((0,0,0),(.62,.05,.80),dpink,.03),box((0,-.035,-.01),(.55,.04,.73),mat('#fffdf8',.7),.015),box((0,-.03,.38),(.62,.075,.09),pink,.02)]
    for i in range(6): N.append(tube([(-.22+i*.088,-.05,.36),(-.22+i*.088,-.09,.41),(-.22+i*.088,-.02,.47),(-.22+i*.088,.05,.40)],[.013]*4,mat('#e8edf2',.2)))
    cols=['#ee3b34','#ff8a1f','#4fae4a','#5b2a86']
    for i in range(4):
        z=.24-i*.155; N.append(ball((-.19,-.058,z),(.042,.012,.042),mat(cols[i],.5),n=20)); N.append(box((.06,-.058,z),(.32-(i%2)*.08,.012,.028),mat('#d9a3b8',.6),.005))
    N.append(tube([(.17,-.065,.13+.11),(.2,-.065,.2),(.26,-.065,.3)],[.012]*3,mat('#2f8a3c')))
    n=grp(N,(.50,-.86,1.66),(-14,10,-10)); O.append(n)
    O.append(ball((.80,-.74,1.55),(.11,.12,.12),skin))
    for i in range(3): O.append(tube([(.86,-.80,1.64-i*.075),(.82,-.93,1.63-i*.075),(.735,-.955,1.62-i*.075)],[.042,.04,.034],skin))
    # pencil hand
    O.append(ball((-.18,-.78,1.40),(.115,.115,.11),skin))
    for i in range(3): O.append(tube([(-.16,-.83,1.47-i*.065),(-.09,-.92,1.46-i*.065),(-.10,-.96,1.42-i*.06)],[.04,.04,.032],skin))
    O.append(tube([(-.20,-.84,1.49),(-.13,-.94,1.51),(-.07,-.97,1.48)],[.042,.04,.034],skin))
    P=[lathe([(0,-.32),(.034,-.32),(.034,.22),(.034,.24)],mat('#ffc62e',.35,0,.4),n=6),lathe([(.034,.24),(.02,.29),(.008,.335),(0,.34)],mat('#f3d3a6',.6)),ball((0,0,.335),(.012,.012,.02),mat('#333')),lathe([(.036,-.36),(.036,-.32)],mat('#cfd6dd',.2)),ball((0,0,-.37),(.036,.036,.045),mat('#ff7fb2'))]
    O.append(grp(P,(-.10,-.98,1.50),(18,38,0)))
    return grp(O)

def light(kind,loc,e,size,col=(1,1,1),tgt=(0,0,1.4)):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col; l.size=size; o=bpy.data.objects.new('l',l); bpy.context.scene.collection.objects.link(o)
    o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def setup(w,h,samples,cam,tgt,lens=70,ortho=None,k=1):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.max_bounces=6
    s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    W=bpy.data.worlds.new('w'); W.use_nodes=True; s.world=W; bg=next(n for n in W.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(1,.86,.92,1); bg.inputs[1].default_value=.55
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; c.lens=lens
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    o.location=cam; o.rotation_euler=(Vector(tgt)-Vector(cam)).to_track_quat('-Z','Y').to_euler()
def render(n): bpy.context.scene.render.filepath=os.path.join(OUT,n+'.png'); bpy.ops.render.render(write_still=True)

def hero(scale=1,samples=32):
    reset(); maryam()
    # paper bag (viewer left)
    grp(basket_bag('#e9b77a',False,1.15,.7,1.05,'#cf9555'),(-1.45,-.15,0),(0,0,12))
    def put(g,l,r,s): g.location=l; g.rotation_euler=[R(a) for a in r]; g.scale=(s,s,s)
    put(carrot(),(-1.80,-.02,1.35),(8,-20,0),.72); put(broccoli(),(-1.42,-.12,1.36),(0,6,0),.85); put(eggplant(),(-1.10,.02,1.35),(0,16,0),.72); put(cucumber(),(-1.62,.2,1.45),(0,-6,0),.8); put(tomato(),(-1.22,-.36,1.13),(10,8,0),.52); put(pepper(),(-1.66,-.38,1.13),(10,-8,0),.5)
    # tote (viewer right)
    grp(basket_bag('#ff8dbb',w=1.1,d=.62,h=.92)+[heart((0,-.325,.45),.2,'#fff')],(1.42,-.1,0),(0,0,-12))
    put(banana(),(1.12,-.1,1.14),(0,-14,20),.62); put(orange(),(1.45,-.22,1.02),(0,0,0),.6); put(tomato(),(1.76,-.14,1.0),(0,10,0),.52); put(milk(),(1.52,.12,1.2),(0,6,-14),.62)
    # floor
    put(tomato(),(-.78,-.95,.19),(0,-12,0),.45); put(orange(),(.72,-1.0,.17),(0,8,0),.42); put(carrot(),(1.75,-.98,.13),(92,0,62),.6); put(pepper('#4fb34a'),(-2.0,-.85,.23),(0,14,0),.45)
    fl=mesh([(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[(0,1,2,3)],mat('#ffb3d0')); fl.is_shadow_catcher=True
    light('AREA',(-3.5,-5,6.5),420,3.2,(1,.96,.92)); light('AREA',(5,-4,3.5),150,4,(1,.8,.9)); light('AREA',(1.5,4.5,5.5),420,2.5,(1,.85,.93))
    setup(int(1100*scale),int(1080*scale),samples,(0,-12.6,2.9),(-.02,0,1.88),88)
    render('hero')
ICONS=dict(veg=(tomato,(0,0,0)),fruit=(lambda:grp([grp([banana()],(-.12,0,.08),(0,-10,25)),grp([orange()],(.32,-.42,-.3),(0,0,0),.85)]),(0,0,0)),meat=(drumstick,(0,38,0)),dairy=(milk,(0,0,22)),bread=(bread,(28,0,0)),pantry=(pantry,(0,0,0)),clean=(spray,(0,0,-22)),other=(otherbag,(0,0,18)),
  carrot=(carrot,(0,28,0)),eggplant=(eggplant,(0,-18,0)),pepper=(pepper,(0,10,0)),broccoli=(broccoli,(0,-10,0)),cucumber=(cucumber,(0,32,0)),coins=(coins,(0,0,0)),work=(brief,(0,0,16)))
def icons(names=None,px=256,samples=40):
    for k,(fn,r) in ICONS.items():
        if names and k not in names: continue
        reset(); g=fn(); e=grp([g],(0,0,0),r)
        bpy.context.view_layer.update()
        lo=Vector((9,9,9)); hi=-lo
        for o in bpy.context.scene.objects:
            if o.type=='MESH':
                for v in o.data.vertices:
                    p=o.matrix_world@v.co; lo=Vector(map(min,lo,p)); hi=Vector(map(max,hi,p))
        c=(lo+hi)/2; sz=max(hi.x-lo.x,hi.z-lo.z)*1.1
        light('AREA',(-3,-5,5),330,3,(1,.97,.94),c); light('AREA',(4,-3,1.5),110,3,(1,.85,.92),c); light('AREA',(1,4,4),260,2,(1,.9,.95),c)
        d=Vector((0,-8,2.6)); setup(px,px,samples,c+d,c,ortho=sz); render(k)
if __name__=='__main__':
    a=sys.argv[1:]
    if a[0]=='hero': hero(float(a[1]),int(a[2]))
    else: icons(a[1:] or None)

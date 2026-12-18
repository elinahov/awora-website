import sys, numpy as np, trimesh
from scipy.spatial import cKDTree
OUT=sys.argv[1]; tag=sys.argv[2] if len(sys.argv)>2 else ''
REF='/private/tmp/claude-501/s/286547995660/scratchpad/refpack/'
T,E,S=5.0,13.0,84.0
w=trimesh.load(f'{OUT}/whole{tag}.stl'); g=trimesh.load(f'{OUT}/green{tag}.stl'); pl=trimesh.load(f'{OUT}/plate{tag}.stl')
for n,m in [('whole',w),('green',g),('plate',pl)]:
    print(n,'watertight',m.is_watertight,'winding',m.is_winding_consistent,'vol cm3',round(m.volume/1000,2),'bodies',len(m.split(only_watertight=False)),'tris',len(m.faces))
fem=trimesh.load(REF+'Awora_V3_Female_020_Tight_End_Test.stl')
fv=fem.vertices; r=np.hypot(fv[:,0],fv[:,1])
func=fv[(r<34.9)&(fv[:,2]>1e-6)]   # all functional (inner) vertices of the receiver
for n,m in [('green',g),('whole',w)]:
    d,_=cKDTree(m.vertices-[0,0,T]).query(func)
    print(n,'receiver functional verts',len(func),'max deviation mm',d.max())
# every reference face centroid on the inner surfaces must lie on the output surface
c=fem.triangles_center[(np.hypot(*fem.triangles_center[:,:2].T)<34.9)&(fem.triangles_center[:,2]>1e-6)]
cp,dist,_=trimesh.proximity.closest_point(w, c+[0,0,T])
print('inner face centroids max distance to output surface',dist.max())
# nothing of the top other than the reference receiver may lie inside r<35 between Z=T and E
vv=w.vertices; rr=np.hypot(vv[:,0],vv[:,1])
extra=(rr<27.6)&(vv[:,2]>T+1e-6)
d,_=cKDTree(fv+[0,0,T]).query(vv[extra])
print('non-reference verts inside receiver zone',int((d>1e-6).sum()))
print('max Z of anything at r<35:',vv[rr<35.01,2].max(),' (E =',E,')')
# overhangs (print frame): downward-facing faces above the bed, excluding receiver zone
n=w.face_normals; cz=w.triangles_center[:,2]; cr=np.hypot(*w.triangles_center[:,:2].T)
dn=(n[:,2]<-np.cos(np.radians(45)))&(cz>0.05)
a=w.area_faces
print('overhang >45deg area outside receiver mm2:',round(a[dn&(cr>35.1)].sum(),2),' inside receiver (reference geometry):',round(a[dn&(cr<=35.1)].sum(),2))
dn55=(n[:,2]<-np.cos(np.radians(55)))&(cz>0.05)&(cr>35.1)
print('overhang >55deg area outside receiver mm2:',round(a[dn55].sum(),2))
# skirt wall min thickness: ray from outer skirt surface inward
sk=(cr>90)&(cz>T+0.5)&(n[:,0]*w.triangles_center[:,0]+n[:,1]*w.triangles_center[:,1]>0)
idx=np.where(sk)[0][::7]
o=w.triangles_center[idx]-n[idx]*1e-3
loc,ri,_=w.ray.intersects_location(o,-n[idx],multiple_hits=False)
th=np.linalg.norm(loc-o[ri],axis=1)
print('skirt wall thickness along normal: min',round(th.min(),3),'p5',round(np.percentile(th,5),3),'median',round(np.median(th),3))
# assembly: transform to use frame; check intersection with Petal through 120 deg of rotation
import manifold3d as mf
def M(m): return mf.Manifold(mf.Mesh64(vert_properties=np.asarray(m.vertices,float),tri_verts=np.asarray(m.faces,np.uint64)))
ped=trimesh.load(REF+'Awora_V3_Petal_Corrected(2).stl')
nonrec=M(w)-mf.Manifold.cylinder(E+0.001,35.0001,35.0001,256).translate([0,0,T-0.0005])  # top minus the receiver envelope
def use(m):
    return m.mirror([0,1,0]).mirror([0,0,1]).translate([0,0,S+E]) if False else m
um=nonrec.scale([1,-1,-1]).translate([0,0,S+E])
P=M(ped); worst=0
for ang in np.arange(0,121,5):
    iv=(um.rotate([0,0,float(ang)])^P).volume(); worst=max(worst,iv)
print('max intersection volume of top (excl. receiver) with Petal over 0-120deg rotation:',worst)
ub=w.bounds; print('top bounds print frame',ub.round(2).tolist())
print('rest-on-table plane F (skirt hem min Z) =',round(min(vv[(rr>90),2].max(),99),2),' must be > E')
hem=vv[rr>90]; print('hem lowest point (print Z) where skirt ends:', round(np.percentile(hem[:,2],100),2))
print('min clearance skirt inner vs Petal (radial): skirt inner r min',round(rr[(vv[:,2]>E)].min(),2))
# two-way surface agreement in the functional zone (r<34.9, above tray-side face)
keep=(np.hypot(*fem.triangles_center[:,:2].T)<34.9)&(fem.triangles_center[:,2]>1e-6)
sub=fem.submesh([np.where(keep)[0]],append=True)
pts,_=trimesh.sample.sample_surface_even(sub,40000,seed=1)
_,d1,_=trimesh.proximity.closest_point(w,pts+[0,0,T])
oc=w.triangles_center; ok=(np.hypot(*oc[:,:2].T)<34.9)&(oc[:,2]>T+1e-6)
osub=w.submesh([np.where(ok)[0]],append=True)
pts2,_=trimesh.sample.sample_surface_even(osub,40000,seed=2)
_,d2,_=trimesh.proximity.closest_point(fem,pts2-[0,0,T])
print('LOCK reference->output max dev',d1.max(),' output->reference max dev',d2.max(),' area ref',round(sub.area,3),' area out',round(osub.area,3))

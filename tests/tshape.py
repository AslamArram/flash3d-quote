import struct,sys
def box(x0,y0,z0,x1,y1,z1):
    v=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    f=[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)]
    return [(v[a],v[b],v[c]) for a,b,c in f]
tris=box(15,15,0,25,25,20)+box(0,0,20,40,40,25)
with open(sys.argv[1],'wb') as fh:
    fh.write(b'\0'*80); fh.write(struct.pack('<I',len(tris)))
    for t in tris:
        fh.write(struct.pack('<3f',0,0,0))
        for p in t: fh.write(struct.pack('<3f',*p))
        fh.write(b'\0\0')

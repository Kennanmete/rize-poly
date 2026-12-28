"""Blender -b --factory-startup --python sanat/bina_parcalari.py"""
from pathlib import Path
import sys, json, struct
from collections import defaultdict
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'sanat'))
import tahta_bina as tb

# Keep a semantic part id per source face before glTF splits by material.
parts = []
def record(fn, kind):
    def wrap(mb, *args, **kwargs):
        start = len(mb.faces)
        result = fn(mb, *args, **kwargs)
        parts.append((start, len(mb.faces), kind))
        return result
    return wrap

for name in dir(tb):
    if name.startswith('add_'):
        setattr(tb, name, record(getattr(tb, name), name[4:]))

data = (root / 'public/models/tahta_bina.glb').read_bytes()
size = struct.unpack_from('<I', data, 12)[0]
doc = json.loads(data[20:20+size])
def values(idx):
    a = doc['accessors'][idx]
    v = doc['bufferViews'][a['bufferView']]
    off = 28 + size + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    fmt = '<' + {5123:'H',5125:'I',5126:'fff'}[a['componentType']]
    return [struct.unpack_from(fmt, data, off+i*v.get('byteStride',struct.calcsize(fmt))) for i in range(a['count'])]

def key(p):
    return tuple(round(x, 3) for x in p)

out = {}
for mesh in doc['meshes']:
    parts.clear()
    mb = getattr(tb, 'build_'+mesh['name'])()
    owners = {}
    for i,(start,end,kind) in enumerate(parts):
        for j in range(start,end):
            owners[j] = kind+str(i)
    lookup = defaultdict(set)
    for j,face in enumerate(mb.faces):
        pts = [mb.verts[k] for k in face]
        h = sum(p[2] for p in pts)/len(pts)
        group = owners.get(j, 'trim'+str(int(h/1.4)))
        for x,y,z in pts:
            lookup[mb.mats[j],key((x,z,-y))].add(group)
    model = {}
    for prim in mesh['primitives']:
        mat = doc['materials'][prim['material']]['name']
        xyz = values(prim['attributes']['POSITION'])
        ids = values(prim['indices'])
        runs = []
        for i in range(0,len(ids),3):
            candidates = [lookup[mat,key(xyz[n])] for n, in ids[i:i+3]]
            hit = set.intersection(*candidates)
            assert hit, (mesh['name'],mat,i,candidates)
            group = sorted(hit)[0]
            if runs and runs[-1][0] == group:
                runs[-1][1] += 3
            else:
                runs.append([group,3])
        model[mat] = runs
    out[mesh['name']] = model
    print(mesh['name'], len(parts))
(root/'src/v3/binaParcalari.json').write_text(json.dumps(out,separators=(',',':')))

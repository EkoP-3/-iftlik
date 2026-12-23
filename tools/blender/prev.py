"""Önizleme: python prev.py <modül> <çıktı ön eki> [yaw,pitch ...]"""
import sys, importlib, time
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import lib
m = importlib.import_module(sys.argv[1])
t = time.time()
lib.reset()
objs = m.build()
print('TRIS', {o.name: lib.tris(o) for o in objs}, round(time.time() - t, 1), 's')
shown = m.pose(objs) if hasattr(m, 'pose') else objs
for i, a in enumerate(sys.argv[3:] or ['20,30']):
    y, p = map(float, a.split(','))
    lib.preview(shown, f'{sys.argv[2]}{i}.png', yaw=y, pitch=p)

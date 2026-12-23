"""Bütün modelleri üretir: python tools/blender/build.py  ->  src/assets/models/farm.glb
Gerekli: Python 3.13 + `pip install bpy`. Sonra `npm run models:pack` dosyayı küçültür."""
import sys, importlib, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/models/farm.glb')
lib.reset()
objs = []
for m in ('player', 'hats', 'house', 'nature'):
    objs += importlib.import_module(m).build()
for o in objs: print(f'{o.name:14s} {lib.tris(o):6d} üçgen')
lib.export(objs, OUT)
print('toplam', sum(lib.tris(o) for o in objs), os.path.getsize(OUT) // 1024, 'KB')

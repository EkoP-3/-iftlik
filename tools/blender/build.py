"""Modelleri üretir: her modül kendi dosyasına yazılır ve küçültülür -> src/assets/models/<modül>.glb
  python tools/blender/build.py                 # hepsi
  python tools/blender/build.py crops stalls    # yalnız bunlar
Bir modül: `build()` işlevi adlandırılmış nesneler döndüren dosya. Yeni modülü MODULES listesine ekle."""
import sys, importlib, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lib
MODULES = ['player', 'hats', 'house', 'nature', 'crops', 'props', 'stalls', 'coop', 'barn', 'workshops', 'valley', 'festival', 'interior', 'basement', 'dairy', 'ambient', 'nine', 'guests', 'wear', 'animals']
OUT = os.path.join(HERE, '../../src/assets/models')
os.makedirs(OUT, exist_ok=True)
total = size = 0
for m in sys.argv[1:] or MODULES:
    assert m in MODULES, f'{m} MODULES listesinde yok'
    lib.reset()
    objs = importlib.import_module(m).build()
    for o in objs: print(f'{m:9s} {o.name:18s} {lib.tris(o):6d} üçgen')
    path = os.path.join(OUT, m + '.glb')
    lib.export(objs, path)
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4.2.1', 'quantize', path, path, '--quantize-color', '8'], check=True, stdout=subprocess.DEVNULL)
    total += sum(lib.tris(o) for o in objs); size += os.path.getsize(path)
print('toplam', total, 'üçgen,', size // 1024, 'KB')

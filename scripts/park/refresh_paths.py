"""Rebuild the paths and canyon without re-exporting unrelated park meshes.

Blender -b --factory-startup --python-exit-code 1 -P scripts/park/refresh_paths.py -- /tmp/garden.glb
"""
import json
from pathlib import Path
import struct
import sys
import tempfile

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
import bpy
import build_garden
import meltwater
import garden_access
import garden_detail
import rapids
from park_lib import export_glb, reset_scene


def read(path):
    raw = path.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    return json.loads(raw[20:20+size]), raw[28+size:]


def chunk(kind, data, fill):
    data += fill * (-len(data) % 4)
    return struct.pack('<I4s', len(data), kind) + data


def mesh(doc, node):
    primitive, = doc['meshes'][node['mesh']]['primitives']
    encoding = primitive['extensions']['KHR_draco_mesh_compression']
    return encoding, {**primitive['attributes'], 'indices': primitive['indices']}


def main(output):
    doc, binary = read(here.parents[1] / 'prototype/park-3d/assets/garden.glb')
    nodes = {n['name']: n for n in doc['nodes'] if 'name' in n}
    paths = json.loads(nodes['ENV__roads']['extras']['paths'])
    exits = dict(gate=paths[0][0], cinema_5d=paths[1][0], family_zone=paths[3][0],
                 jungle_coaster=paths[18][0], polar_world=paths[22][0],
                 dolphin_theater=paths[24][-1], river_rafting=paths[27][-1], petting_zoo=paths[33][0])
    reset_scene()
    lines = garden_access.roads(exits)
    build_garden.bridges(lines)
    meltwater.build()
    bpy.data.objects.remove(bpy.data.objects['ENV__meltwater'], do_unlink=True)
    garden_detail.walkway_furniture()
    canyon, plants, falls = rapids.banks()
    canyon.to_object('POI__river_rafting')
    plants.bm.free()
    falls.bm.free()
    garden_detail.bake_contacts()
    with tempfile.TemporaryDirectory() as folder:
        parts = Path(folder) / 'paths.glb'
        export_glb(str(parts))
        update, data = read(parts)
    replacements = {}
    for node in update['nodes']:
        original = nodes[node['name']]
        dest, attrs = mesh(doc, original)
        src, new_attrs = mesh(update, node)
        assert src['attributes'] == dest['attributes']
        for key, idx in attrs.items():
            doc['accessors'][idx] = update['accessors'][new_attrs[key]]
        view = update['bufferViews'][src['bufferView']]
        start = view.get('byteOffset', 0)
        replacements[dest['bufferView']] = data[start:start+view['byteLength']]
        if node['name'] == 'ENV__roads':
            original['extras']['paths'] = node['extras']['paths']
    trees = nodes['SCATTER__trees']['extras']
    items = json.loads(trees['items'])
    for tree in items:
        if abs(tree[1]) == 10 and tree[3] == 103:
            tree[3] = 101
    trees['items'] = json.dumps(items)
    payload = bytearray()
    for i, view in enumerate(doc['bufferViews']):
        start = view.get('byteOffset', 0)
        block = replacements.get(i, binary[start:start+view['byteLength']])
        payload.extend(bytes(-len(payload) % 4))
        view.update(byteOffset=len(payload), byteLength=len(block))
        payload.extend(block)
    doc['buffers'][0]['byteLength'] = len(payload)
    body = chunk(b'JSON', json.dumps(doc, separators=(',', ':')).encode(), b' ')
    body += chunk(b'BIN\0', bytes(payload), b'\0')
    output.write_bytes(struct.pack('<4sII', b'glTF', 2, len(body)+12) + body)


main(Path(sys.argv[sys.argv.index('--')+1]))

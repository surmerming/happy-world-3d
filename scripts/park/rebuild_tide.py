"""Rebuild the two facades in an existing Tide Eye garden without re-exporting the park.

Blender -b --factory-startup --python-exit-code 1 -P scripts/park/rebuild_tide.py
"""
import json
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import garden_tide
from park_lib import reset_scene, export_glb


def read(path):
    data = path.read_bytes()
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s', data)
    if (magic, version, length, kind) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError(f'Expected GLB 2.0: {path}')
    doc = json.loads(data[20:20+size])
    if len(doc['buffers']) != 1 or data[24+size:28+size] != b'BIN\0':
        raise ValueError('Expected one embedded buffer')
    return doc, data[28+size:]


def update(path, patch):
    doc, data = read(path)
    additions, payload = read(patch)
    targets = {node['name']: node for node in doc['nodes']}
    views = doc['bufferViews']
    chunks = [data[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']] for v in views]
    # The park exporter writes one compressed view per primitive. Keep all
    # indices stable, including POI extras and unrelated scene anchors.
    for node in additions['nodes']:
        name = node['name']
        if not name.startswith('ENV__tide') and name not in ('ENV__glazing', 'POI__ocean_wonder'):
            raise ValueError(f'Unexpected object {name}')
        if 'poiId' in node.get('extras', {}):
            targets[name].setdefault('extras', {})['poiId'] = node['extras']['poiId']
        target, = doc['meshes'][targets[name]['mesh']]['primitives']
        source, = additions['meshes'][node['mesh']]['primitives']
        if target['attributes'].keys() != source['attributes'].keys():
            raise ValueError(f'Attribute mismatch: {name}')
        for key in ['indices', *source['attributes']]:
            src = source if key == 'indices' else source['attributes']
            dst = target if key == 'indices' else target['attributes']
            accessor = additions['accessors'][src[key]]
            if 'bufferView' in accessor:
                raise ValueError('Expected Draco-only attributes')
            doc['accessors'][dst[key]] = accessor
        ext = 'KHR_draco_mesh_compression'
        compressed = source['extensions'][ext]
        view = additions['bufferViews'][compressed['bufferView']]
        start = view.get('byteOffset', 0)
        index = target['extensions'][ext]['bufferView']
        chunks[index] = payload[start:start+view['byteLength']]
        target['extensions'][ext] = dict(compressed, bufferView=index)

    binary = bytearray()
    for view, chunk in zip(views, chunks):
        view.update(byteOffset=len(binary), byteLength=len(chunk))
        binary.extend(chunk)
        binary.extend(bytes(-len(binary) % 4))
    doc['buffers'][0]['byteLength'] = len(binary)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    temp = path.with_suffix('.tide.tmp')
    temp.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(binary),
                                 len(header), b'JSON') + header +
                     struct.pack('<I4s', len(binary), b'BIN\0') + binary)
    temp.replace(path)


if __name__ == '__main__':
    with TemporaryDirectory() as directory:
        patch = Path(directory) / 'tide.glb'
        reset_scene()
        garden_tide.eye()
        garden_tide.gallery()
        export_glb(str(patch))
        update(HERE.parents[1] / 'prototype/park-3d/assets/garden.glb', patch)

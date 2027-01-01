// Repack single-primitive, tightly packed park source meshes on macOS.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { MeshoptSimplifier as opt } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
await opt.ready;
const out = "prototype/park-3d/assets/wildlife";
mkdirSync(out, { recursive: true });
const dir = mkdtempSync("/tmp/park-texture-");
const word = (n) => {
  let b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, 32)]);
try {
  for (const [name, faces] of Object.entries({
    "giraffe": 14500,
    "zebra": 14500,
    "white-rhino": 14500,
    "asian-elephant": 14500,
    "hippopotamus": 14500,
    "african-lion": 14500,
    "ostrich": 14500,
    "oryx": 14500,
    "meerkat": 14500,
    "giant-panda": 12000,
    "koala": 12000,
    "golden-snub-nosed-monkey": 12000,
    "arctic-fox": 12000,
    "walrus": 12000,
    "capybara": 12000,
    "aldabra-giant-tortoise": 12000,
    "black-necked-swan": 12000,
    "emu": 12000,
    "scalloped-hammerhead": 12000,
    "horned-sea-star": 12000,
    "sea-urchin": 12000,
    "black-swan": 12000,
    "great-white-pelican": 12500,
    hornbill: 12000,
    toucan: 13000,
    lorikeet: 12000,
    "sun-conure": 12000,
    "emperor-penguin": 12500,
    "polar-bear": 24000,
    "beluga-whale": 32000,
    "indo-pacific-bottlenose-dolphin": 32000,
    "spotted-seal": 16000,
    "whale-shark": 26000,
    "reef-manta-ray": 16000,
    "green-sea-turtle": 16000,
    "south-american-sea-lion": 17000,
  })) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
    const b = readFileSync("src/models/" + name + "-web.glb"),
      l = b.readUInt32LE(12),
      g = JSON.parse(b.subarray(20, 20 + l));
    const data = g.bufferViews.map((v) => b.subarray(28 + l + v.byteOffset, 28 + l + v.byteOffset + v.byteLength));
    const p = g.meshes[0].primitives[0],
      a = g.accessors;
    const arr = (i, T) => new T(Uint8Array.from(data[a[i].bufferView]).buffer);
    const indices = arr(p.indices, a[p.indices].componentType === 5123 ? Uint16Array : Uint32Array);
    a[p.indices].componentType = 5125;
    const [idx] = opt.simplify(Uint32Array.from(indices), arr(p.attributes.POSITION, Float32Array), 3, faces * 3, 0.025);
    const ids = [...new Set(idx)],
      map = new Map(ids.map((id, i) => [id, i]));
    data[a[p.indices].bufferView] = Buffer.from(idx.map((i) => map.get(i)).buffer);
    a[p.indices].count = idx.length;
    delete a[p.indices].max;
    delete a[p.indices].min;
    for (const i of Object.values(p.attributes)) {
      const v = a[i],
        buf = data[v.bufferView],
        stride = buf.length / v.count;
      data[v.bufferView] = Buffer.concat(ids.map((id) => buf.subarray(id * stride, (id + 1) * stride)));
      v.count = ids.length;
    }
    const file = dir + "/map.jpg";
    const imageView = g.images[0].bufferView;
    writeFileSync(file, data[imageView]);
    execFileSync("sips", ["-Z", "1024", file]);
    data[imageView] = readFileSync(file);
    const mat = g.materials[0],
      props = mat.pbrMetallicRoughness;
    delete mat.normalTexture;
    delete props.metallicRoughnessTexture;
    props.metallicFactor = 0;
    props.roughnessFactor = 0.75;
    g.images.length = g.textures.length = 1;
    if (!g.skins) g.bufferViews.length = data.length = imageView + 1;
    let offset = 0;
    const bin = Buffer.concat(
      data.map((buf, i) => {
        Object.assign(g.bufferViews[i], { byteOffset: offset, byteLength: buf.length });
        let block = pad(buf);
        offset += block.length;
        return block;
      }),
    );
    g.buffers[0].byteLength = offset;
    const json = pad(Buffer.from(JSON.stringify(g)));
    writeFileSync(
      out + "/" + name + ".glb",
      Buffer.concat([
        b.subarray(0, 8),
        word(28 + json.length + offset),
        word(json.length),
        Buffer.from("JSON"),
        json,
        word(offset),
        word(0x004e4942),
        bin,
      ]),
    );
    console.log(name, ids.length, offset);
  }
} finally {
  rmSync(dir, { recursive: true });
}

import { Matrix4, Vector3 } from 'three';

// Canvas 2D backend for the same orthographic camera and non-indexed room meshes.
// The depth buffer keeps doors, shelves and moving objects in the right order.
export function softwareRenderer(canvas) {
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('Canvas 2D unavailable');
  const textures = new WeakMap();
  const transform = new Matrix4(), projection = new Matrix4();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const normal = new Vector3(), light = new Vector3(4, 6, 5).normalize();
  let width, height, frame, depth;

  function setSize(w) {
    // Limit fill cost on high-DPI phones.
    const next = Math.min(640, Math.max(5, w));
    if (width === next) return;
    width = canvas.width = next;
    height = canvas.height = width * 0.8;
    frame = context.createImageData(width, height);
    depth = new Float32Array(width * height);
  }

  function texture(map) {
    if (!map) return null;
    if (!textures.has(map)) {
      const image = map.image;
      try {
        textures.set(map, image.getContext('2d').getImageData(0, 0, image.width, image.height));
      } catch {
        // Some privacy settings allow drawing but block pixel readback.
        textures.set(map, null);
      }
    }
    return textures.get(map);
  }

  function mesh(object) {
    const { position, normal: normals, uv } = object.geometry.attributes;
    const { material, matrixWorld } = object;
    const map = texture(material.map);
    const base = material.userData.base ? parseInt(material.userData.base.slice(1), 16) : material.color.getHex();
    const pixels = frame.data;
    transform.multiplyMatrices(projection, matrixWorld);
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i).applyMatrix4(transform);
      b.fromBufferAttribute(position, i + 1).applyMatrix4(transform).sub(a);
      c.fromBufferAttribute(position, i + 2).applyMatrix4(transform).sub(a);
      const area = b.x * c.y - b.y * c.x;
      if (area >= -1e-7) continue;
      const left = Math.max(0, Math.ceil(a.x + Math.min(0, b.x, c.x)));
      const right = Math.min(width - 1, Math.floor(a.x + Math.max(0, b.x, c.x)));
      const top = Math.max(0, Math.ceil(a.y + Math.min(0, b.y, c.y)));
      const bottom = Math.min(height - 1, Math.floor(a.y + Math.max(0, b.y, c.y)));
      if (left > right || top > bottom) continue;
      normal.fromBufferAttribute(normals, i).transformDirection(matrixWorld);
      const shade = material.isMeshBasicMaterial ? 1
        : 0.64 + 0.11 * normal.y + 0.39 * Math.max(0, normal.dot(light));
      const u = uv.getX(i), v = uv.getY(i);
      const bu = uv.getX(i + 1) - u, bv = uv.getY(i + 1) - v;
      const cu = uv.getX(i + 2) - u, cv = uv.getY(i + 2) - v;
      // Orthographic projection makes depth and texture coordinates affine.
      const db = c.y / area, dc = -b.y / area;
      for (let y = top; y <= bottom; y++) {
        let wb = (left - a.x) * db - (y - a.y) * c.x / area;
        let wc = (left - a.x) * dc + (y - a.y) * b.x / area;
        for (let x = left; x <= right; x++, wb += db, wc += dc) {
          if (wb < -1e-6 || wc < -1e-6 || wb + wc > 1.000001) continue;
          const index = y * width + x;
          const z = a.z + b.z * wb + c.z * wc;
          if (z >= depth[index]) continue;
          depth[index] = z;
          const p = 4 * index;
          if (map) {
            const tx = Math.round((u + bu * wb + cu * wc) * (map.width - 1));
            const ty = Math.round((1 - v - bv * wb - cv * wc) * (map.height - 1));
            const t = (ty * map.width + tx) * 4;
            pixels[p] = map.data[t] * shade;
            pixels[p + 1] = map.data[t + 1] * shade;
            pixels[p + 2] = map.data[t + 2] * shade;
          } else {
            pixels[p] = (base >> 16) * shade;
            pixels[p + 1] = ((base >> 8) & 255) * shade;
            pixels[p + 2] = (base & 255) * shade;
          }
          pixels[p + 3] = 255;
        }
      }
    }
  }

  function render(scene, camera) {
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    projection.makeScale(width / 2, -height / 2, 1)
      .setPosition((width - 1) / 2, (height - 1) / 2, 0)
      .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    depth.fill(Infinity);
    frame.data.fill(0);
    scene.traverseVisible(object => { if (object.isMesh) mesh(object); });
    context.putImageData(frame, 0, 0);
  }
  return { setSize, render };
}

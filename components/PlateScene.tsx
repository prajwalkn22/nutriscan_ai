'use client';

import { useEffect, useRef } from 'react';

export default function PlateScene({ scanning = false }: { scanning?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const scanningRef = useRef(scanning);
  scanningRef.current = scanning;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleaned = false;
    let frame = 0;
    const disposers: Array<() => void> = [];
    const finish = () => {
      if (cleaned) return;
      cleaned = true;
      disposers.forEach((dispose) => dispose());
    };

    void (async () => {
      const THREE = await import('three');
      if (disposed || !host.current) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(el.clientWidth, Math.max(el.clientHeight, 1));
      renderer.domElement.style.pointerEvents = 'none';
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, el.clientWidth / Math.max(el.clientHeight, 1), 0.1, 30);
      camera.position.set(0.2, 2.35, 3.5);
      camera.lookAt(0, 0.1, 0);

      scene.add(new THREE.AmbientLight(0xf6ffe8, 0.85));
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(2.4, 4.2, 2.2);
      scene.add(key);
      const lime = new THREE.PointLight(0xd6ff4a, 12, 7);
      lime.position.set(-1.4, 1.6, 1.2);
      scene.add(lime);

      const plate = new THREE.Group();
      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(1.38, 1.28, 0.14, 64),
        new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.42, metalness: 0.04 }),
      );
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.34, 0.05, 16, 64),
        new THREE.MeshStandardMaterial({ color: 0xd2be90, roughness: 0.35, metalness: 0.08 }),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.06;
      plate.add(dish, rim);

      const bites: Array<[number, number, number, number]> = [
        [0xfff4d2, -0.42, 0.26, 0.22],
        [0xe3a43a, 0.46, 0.2, 0.18],
        [0x5c8d42, 0.08, 0.18, -0.4],
        [0xd4654a, -0.12, 0.15, 0.48],
      ];
      bites.forEach(([color, x, radius, z]) => {
        const bite = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 28, 28),
          new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
        );
        bite.position.set(x, 0.1 + radius * 0.45, z);
        bite.scale.y = 0.7;
        plate.add(bite);
      });

      const scan = new THREE.Mesh(
        new THREE.TorusGeometry(1.16, 0.012, 8, 80),
        new THREE.MeshBasicMaterial({ color: 0xd6ff4a }),
      );
      scan.rotation.x = Math.PI / 2;
      plate.add(scan);
      scene.add(plate);

      const orbit = new THREE.Group();
      for (let index = 0; index < 16; index += 1) {
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 8, 8),
          new THREE.MeshBasicMaterial({ color: index % 2 ? 0xd6ff4a : 0x8ef0b2 }),
        );
        const angle = (index / 16) * Math.PI * 2;
        spark.position.set(Math.cos(angle) * 1.85, 0.25 + (index % 4) * 0.16, Math.sin(angle) * 1.85);
        orbit.add(spark);
      }
      scene.add(orbit);

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const clock = new THREE.Clock();
      const draw = () => {
        const time = clock.getElapsedTime();
        const spin = scanningRef.current ? 1.5 : 0.4;
        plate.rotation.y = time * spin;
        scan.position.y = 0.18 + Math.sin(time * (scanningRef.current ? 3.2 : 1.5)) * 0.2;
        orbit.rotation.y = -time * 0.28;
        renderer.render(scene, camera);
      };

      const fit = () => {
        const width = el.clientWidth;
        const height = Math.max(el.clientHeight, 1);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      };
      const observer = new ResizeObserver(fit);
      observer.observe(el);

      const loop = () => {
        draw();
        frame = window.requestAnimationFrame(loop);
      };
      if (reduced) draw();
      else frame = window.requestAnimationFrame(loop);

      disposers.push(() => {
        window.cancelAnimationFrame(frame);
        observer.disconnect();
        scene.traverse((object) => {
          const mesh = object as { geometry?: { dispose: () => void }; material?: { dispose: () => void } | Array<{ dispose: () => void }> };
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose());
          else mesh.material?.dispose();
        });
        renderer.dispose();
        renderer.domElement.remove();
      });
      if (disposed) finish();
    })();

    return () => {
      disposed = true;
      finish();
    };
  }, []);

  return <div ref={host} className="plate-scene" aria-hidden="true" />;
}

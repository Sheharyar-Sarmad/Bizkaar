
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function DottedScene() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );

    camera.position.set(0, 0, 19);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);

    container.appendChild(renderer.domElement);

    // Create a 3D grid of points.
    const columns = 55;
    const rows = 38;
    const spacing = 0.55;

    const positions = new Float32Array(columns * rows * 3);
    const originalPositions = new Float32Array(columns * rows * 3);

    let index = 0;

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = (column - (columns - 1) / 2) * spacing;
        const y = (row - (rows - 1) / 2) * spacing;

        positions[index] = x;
        positions[index + 1] = y;
        positions[index + 2] = 0;

        originalPositions[index] = x;
        originalPositions[index + 1] = y;
        originalPositions[index + 2] = 0;

        index += 3;
      }
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3),
    );

    const material = new THREE.PointsMaterial({
      color: new THREE.Color("#64748b"),
      size: 0.045,
      transparent: true,
      opacity: 0.48,
      sizeAttenuation: true,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);

    scene.add(points);

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const visibilityPreference = document;

    let frameId = 0;
    let disposed = false;
    let startTime = performance.now();

    const updatePositions = (time: number) => {
      const attribute = geometry.getAttribute(
        "position",
      ) as THREE.BufferAttribute;

      const current = attribute.array as Float32Array;

      const elapsed = (time - startTime) * 0.00035;

      for (let i = 0; i < current.length; i += 3) {
        const x = originalPositions[i];
        const y = originalPositions[i + 1];

        const wave =
          Math.sin(x * 0.22 + elapsed) *
          Math.cos(y * 0.24 + elapsed * 0.8);

        const secondaryWave =
          Math.sin((x + y) * 0.12 - elapsed * 0.7);

        current[i] = x;
        current[i + 1] = y;
        current[i + 2] =
          wave * 0.24 + secondaryWave * 0.09;
      }

      attribute.needsUpdate = true;
      geometry.computeBoundingSphere();
    };

    const render = (time: number) => {
      if (disposed) return;

      if (!motionPreference.matches) {
        updatePositions(time);

        points.rotation.z =
          Math.sin(time * 0.00012) * 0.012;
      }

      renderer.render(scene, camera);

      if (
        !motionPreference.matches &&
        !visibilityPreference.hidden
      ) {
        frameId = requestAnimationFrame(render);
      }
    };

    const startAnimation = () => {
      cancelAnimationFrame(frameId);

      if (disposed) return;

      if (motionPreference.matches) {
        renderer.render(scene, camera);
        return;
      }

      if (!visibilityPreference.hidden) {
        startTime = performance.now();
        frameId = requestAnimationFrame(render);
      }
    };

    const handleVisibility = () => {
      if (visibilityPreference.hidden) {
        cancelAnimationFrame(frameId);
      } else {
        startAnimation();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth;
      const height = container.clientHeight;

      if (!width || !height) return;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      renderer.setSize(width, height);
    });

    resizeObserver.observe(container);

    motionPreference.addEventListener("change", startAnimation);
    visibilityPreference.addEventListener(
      "visibilitychange",
      handleVisibility,
    );

    startAnimation();

    return () => {
      disposed = true;

      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();

      motionPreference.removeEventListener(
        "change",
        startAnimation,
      );

      visibilityPreference.removeEventListener(
        "visibilitychange",
        handleVisibility,
      );

      geometry.dispose();
      material.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    />
  );
}

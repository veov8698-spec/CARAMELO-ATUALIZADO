import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildCartoon3DTrophy, type Built3DTrophy, type Trophy3DModelId } from '../../game/trophy3dBuilder';
import { createTrophyStudioContext } from './trophy3dStudio';
import { TrophyArtwork } from './TrophyArtwork';

export interface Trophy3DMenuCanvasProps {
  trophyId: Trophy3DModelId;
  unlocked: boolean;
  hovered?: boolean;
  suspended?: boolean;
  className?: string;
}

/**
 * Troféu 3D Cartoon leve e transparente que gira fluidamente no Menu Principal
 * (cinza metálico bloqueado -> Dourado com Coroa Real quando campeão Hardcore 80 almas).
 */
export const Trophy3DMenuCanvas: React.FC<Trophy3DMenuCanvasProps> = ({
  trophyId,
  unlocked,
  hovered = false,
  suspended = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef(hovered);
  hoveredRef.current = hovered;

  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;

  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const builtRef = useRef<Built3DTrophy | null>(null);
  const spinGroupRef = useRef<THREE.Group | null>(null);
  const studioSceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const studio = createTrophyStudioContext({ maxDpr: 1.75 });
    if (!studio) {
      setWebglUnavailable(true);
      return;
    }

    const { renderer, scene, dispose } = studio;
    studioSceneRef.current = scene;

    const width = Math.max(48, container.clientWidth || 96);
    const height = Math.max(48, container.clientHeight || 96);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.pointerEvents = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.34, 4.55);
    camera.lookAt(0, 0.06, 0);

    const spinGroup = new THREE.Group();
    scene.add(spinGroup);
    spinGroupRef.current = spinGroup;

    const built = buildCartoon3DTrophy(trophyId, unlocked);
    spinGroup.add(built.root);
    builtRef.current = built;

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(48, container.clientWidth || 96);
      const h = Math.max(48, container.clientHeight || 96);
      camera.aspect = w / h;
      const dist = Math.max(4.55, 4.55 / Math.min(1, camera.aspect));
      camera.position.set(0, 0.34, dist);
      camera.lookAt(0, 0.06, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    handleResize();

    let rafId = 0;
    let lastTime = performance.now();
    let lastRenderAt = lastTime;
    let elapsed = 0;
    const isCoarseMobile =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const minFrameMs = isCoarseMobile ? 80 : 0;

    // Renderiza 1 quadro inicial imediato mesmo se suspender em seguida
    renderer.render(scene, camera);

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (suspendedRef.current) {
        lastTime = now;
        lastRenderAt = now;
        return;
      }
      if (minFrameMs > 0 && now - lastRenderAt < minFrameMs) {
        return;
      }
      lastRenderAt = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const isHover = hoveredRef.current;
      const spinSpeed = isHover ? 2.55 : 1.15;
      spinGroup.rotation.y += dt * spinSpeed;
      spinGroup.rotation.x = 0.07 + Math.sin(elapsed * 1.35) * 0.055;
      spinGroup.position.y = Math.sin(elapsed * 2.15) * 0.045;

      builtRef.current?.update(dt, elapsed, isHover);
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      builtRef.current?.dispose();
      builtRef.current = null;
      spinGroupRef.current = null;
      studioSceneRef.current = null;
      dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Reconstrói o modelo 3D se o usuário acabou de desbloquear o Troféu Campeão Hardcore
  useEffect(() => {
    const spinGroup = spinGroupRef.current;
    if (!spinGroup || !studioSceneRef.current) return;
    if (
      builtRef.current &&
      builtRef.current.trophyId === trophyId &&
      builtRef.current.unlocked === unlocked
    ) {
      return;
    }
    const prev = builtRef.current;
    if (prev) {
      spinGroup.remove(prev.root);
      prev.dispose();
    }
    const next = buildCartoon3DTrophy(trophyId, unlocked);
    spinGroup.add(next.root);
    builtRef.current = next;
  }, [trophyId, unlocked]);

  if (webglUnavailable) {
    return <TrophyArtwork trophyId={trophyId} unlocked={unlocked} className={className} />;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`relative select-none ${className}`}
    />
  );
};

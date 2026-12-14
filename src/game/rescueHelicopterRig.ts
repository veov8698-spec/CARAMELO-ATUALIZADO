import * as THREE from 'three';

export interface RescueHelicopterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  updateFlight: (params: {
    dt: number;
    elapsed: number;
    rotorPower: number;
    rollBank: number;
    pitchTilt: number;
    yawAngle: number;
    ropeExtend01: number;
    hookClamped01: number;
    leftWorldTarget: THREE.Vector3;
    rightWorldTarget: THREE.Vector3;
  }) => void;
  dispose: () => void;
}

export interface ImmunityShieldRig {
  root: THREE.Group;
  update: (elapsed: number, timeLeft: number) => void;
  dispose: () => void;
}

const _tmpWinchWorld = new THREE.Vector3();
const _tmpDelta = new THREE.Vector3();
const _downAxis = new THREE.Vector3(0, -1, 0);
const _tmpQuat = new THREE.Quaternion();
const _tmpParentWorldQuatInv = new THREE.Quaternion();

/**
 * Constrói o modelo 3D Cartoon Brasileiro do Helicóptero de Resgate (Amarelo, Verde, Azul e Branco),
 * inspirado no visual estilizado de helicóptero mono-rotor arredondado com para-brisa panorâmico,
 * esquis metálicos, rotor de cauda Fenestron e sistema articulado de 2 cordas com ganchos.
 */
export function buildRescueHelicopterRig(): RescueHelicopterRig {
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Paleta Cartoon Brasileira Vibrante + Detalhes Cinematográficos
  const yellowPaintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.26,
      metalness: 0.16,
    }),
  );
  const greenStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.32,
      metalness: 0.12,
    }),
  );
  const blueBrazilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.28,
      metalness: 0.16,
    }),
  );
  const whiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.08,
    }),
  );
  const inkOutlineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x140702,
      side: THREE.BackSide,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.68,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.82,
    }),
  );
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x09111f,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.42,
      roughness: 0.1,
      metalness: 0.55,
      transparent: true,
      opacity: 0.86,
    }),
  );
  const searchlightGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const searchBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const strobeRedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff2b2b,
    }),
  );
  const navGreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
    }),
  );
  const rotorDiscMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const ropeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.6,
      metalness: 0.18,
    }),
  );
  const warningOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.34,
      metalness: 0.22,
    }),
  );

  // 1) Fuselagem aerodinâmica estilo Airbus H130/EC130 (Nariz em -Z, cauda em +Z)
  const cabinGeo = trackGeo(new THREE.SphereGeometry(1.06, 26, 18));
  const cabinMesh = new THREE.Mesh(cabinGeo, yellowPaintMat);
  cabinMesh.scale.set(0.98, 0.94, 1.62);
  cabinMesh.position.set(0, 0.06, -0.08);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  const cabinOutline = new THREE.Mesh(cabinGeo, inkOutlineMat);
  cabinOutline.scale.set(1.02, 0.98, 1.66);
  cabinOutline.position.copy(cabinMesh.position);
  bodyGroup.add(cabinOutline);

  // Quilha/barriga inferior azul contornando a fuselagem
  const bellyKeel = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.96, 18, 12)),
    blueBrazilMat,
  );
  bellyKeel.scale.set(0.92, 0.42, 1.48);
  bellyKeel.position.set(0, -0.48, -0.02);
  bodyGroup.add(bellyKeel);

  // Cone traseiro de transição suave fuselagem -> cauda
  const tailTaper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.78, 1.15, 16)),
    yellowPaintMat,
  );
  tailTaper.rotation.x = Math.PI / 2;
  tailTaper.position.set(0, 0.12, 1.32);
  tailTaper.castShadow = true;
  bodyGroup.add(tailTaper);

  // Carenagem dupla das turbinas dorsais + entradas de ar frontais metálicas
  const engineCowlingGeo = trackGeo(new THREE.CapsuleGeometry(0.45, 1.05, 10, 16));
  const engineCowling = new THREE.Mesh(engineCowlingGeo, greenStripeMat);
  engineCowling.rotation.x = Math.PI / 2;
  engineCowling.position.set(0, 0.9, 0.24);
  engineCowling.castShadow = true;
  bodyGroup.add(engineCowling);

  for (const side of [-0.36, 0.36]) {
    const intake = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.36, 12)),
      darkMetalMat,
    );
    intake.rotation.x = Math.PI / 2;
    intake.position.set(side, 0.88, -0.32);
    bodyGroup.add(intake);

    const intakeLip = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.16, 0.032, 8, 16)),
      steelMat,
    );
    intakeLip.position.set(side, 0.88, -0.5);
    bodyGroup.add(intakeLip);
  }

  // Escapamento duplo metálico inclinado na traseira do motor
  for (const exSide of [-0.26, 0.26]) {
    const exhaust = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.38, 12)),
      steelMat,
    );
    exhaust.rotation.x = Math.PI * 0.56;
    exhaust.position.set(exSide, 0.9, 1.04);
    bodyGroup.add(exhaust);
  }

  // Para-brisa panorâmico arredondado (cúpula envolvente + colunas metálicas)
  const canopyMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.93, 24, 16)),
    canopyMat,
  );
  canopyMesh.scale.set(0.94, 0.8, 1.18);
  canopyMesh.position.set(0, 0.2, -0.78);
  bodyGroup.add(canopyMesh);

  for (const pillarX of [-0.36, 0.36]) {
    const mullion = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 8)),
      darkMetalMat,
    );
    mullion.rotation.x = 0.66;
    mullion.rotation.z = pillarX * 0.42;
    mullion.position.set(pillarX, 0.38, -1.36);
    bodyGroup.add(mullion);
  }

  // Piloto estilizado dentro da cabine (capacete branco + viseira escurecida)
  const pilotHelmet = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
    whiteMat,
  );
  pilotHelmet.position.set(0, 0.34, -0.72);
  const pilotVisor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.22)),
    darkMetalMat,
  );
  pilotVisor.position.set(0, 0.33, -0.86);
  bodyGroup.add(pilotHelmet, pilotVisor);

  // Faixas Brasileiras curvas acompanhando as laterais
  for (const side of [-1, 1]) {
    const greenRibbon = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.11, 1.25, 6, 10)),
      greenStripeMat,
    );
    greenRibbon.rotation.x = Math.PI / 2;
    greenRibbon.scale.set(0.55, 1.0, 1.3);
    greenRibbon.position.set(side * 0.99, -0.1, 0.05);
    bodyGroup.add(greenRibbon);

    const disc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 16)),
      blueBrazilMat,
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.set(side * 1.03, 0.18, 0.16);
    bodyGroup.add(disc);

    const starRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 5)),
      whiteMat,
    );
    starRing.rotation.z = Math.PI / 2;
    starRing.position.set(side * 1.04, 0.18, 0.16);
    bodyGroup.add(starRing);

    // Janela lateral escurecida estilo H130
    const sideWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.38, 0.62)),
      canopyMat,
    );
    sideWin.position.set(side * 0.98, 0.32, -0.06);
    bodyGroup.add(sideWin);
  }

  // Farol dianteiro duplo LED + Feixe volumétrico suave iluminando à frente
  for (const lightX of [-0.2, 0.2]) {
    const pod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12)),
      darkMetalMat,
    );
    pod.rotation.x = Math.PI / 2;
    pod.position.set(lightX, -0.36, -1.62);
    bodyGroup.add(pod);

    const bulb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.11, 10, 10)),
      searchlightGlowMat,
    );
    bulb.position.set(lightX, -0.36, -1.7);
    bodyGroup.add(bulb);
  }

  const searchBeamGeo = trackGeo(new THREE.ConeGeometry(1.35, 5.2, 18, 1, true));
  searchBeamGeo.translate(0, -2.6, 0);
  const searchBeam = new THREE.Mesh(searchBeamGeo, searchBeamMat);
  searchBeam.position.set(0, -0.38, -1.68);
  searchBeam.rotation.x = 0.42;
  bodyGroup.add(searchBeam);

  // 2) Cauda longa com Estabilizadores, Luzes de Navegação e Rotor de Cauda Fenestron
  const tailBoom = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.33, 2.75, 14)),
    yellowPaintMat,
  );
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.16, 2.42);
  tailBoom.castShadow = true;
  bodyGroup.add(tailBoom);

  const tailBlueBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.48, 14)),
    blueBrazilMat,
  );
  tailBlueBand.rotation.x = Math.PI / 2;
  tailBlueBand.position.set(0, 0.16, 2.56);
  bodyGroup.add(tailBlueBand);

  // Estabilizador horizontal com ponteiras luminosas (vermelha esquerda, verde direita)
  const hStab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.58, 0.07, 0.38)),
    greenStripeMat,
  );
  hStab.position.set(0, 0.22, 3.08);
  bodyGroup.add(hStab);

  const portNavLight = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.065, 8, 8)),
    strobeRedMat,
  );
  portNavLight.position.set(-0.82, 0.23, 3.08);
  const stbdNavLight = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.065, 8, 8)),
    navGreenMat,
  );
  stbdNavLight.position.set(0.82, 0.23, 3.08);
  bodyGroup.add(portNavLight, stbdNavLight);

  // Carena circular Fenestron + Deriva vertical + Strobe superior
  const shroudRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.46, 0.1, 10, 22)),
    yellowPaintMat,
  );
  shroudRing.rotation.y = Math.PI / 2;
  shroudRing.position.set(0, 0.32, 3.78);
  bodyGroup.add(shroudRing);

  const upperFin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.1, 0.9, 0.46)),
    greenStripeMat,
  );
  upperFin.rotation.x = -0.32;
  upperFin.position.set(0, 0.95, 3.92);
  bodyGroup.add(upperFin);

  const tailStrobe = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.085, 8, 8)),
    strobeRedMat,
  );
  tailStrobe.position.set(0, 1.4, 4.08);
  bodyGroup.add(tailStrobe);

  const tailRotorHub = new THREE.Group();
  tailRotorHub.position.set(0, 0.32, 3.78);
  for (let i = 0; i < 8; i++) {
    const tBlade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.08)),
      blueBrazilMat,
    );
    const ang = (i / 8) * Math.PI * 2;
    tBlade.position.set(0, Math.cos(ang) * 0.18, Math.sin(ang) * 0.18);
    tBlade.rotation.x = ang;
    tailRotorHub.add(tBlade);
  }
  bodyGroup.add(tailRotorHub);

  // 3) Rotor Principal 4-Pás no Teto
  const mastShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 10)),
    darkMetalMat,
  );
  mastShaft.position.set(0, 1.18, -0.05);
  bodyGroup.add(mastShaft);

  const mainRotorHub = new THREE.Group();
  mainRotorHub.position.set(0, 1.4, -0.05);
  bodyGroup.add(mainRotorHub);

  const hubCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 12)),
    yellowPaintMat,
  );
  mainRotorHub.add(hubCap);

  const rotorSpinBlurDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(2.75, 28)).rotateX(-Math.PI / 2),
    rotorDiscMat,
  );
  rotorSpinBlurDisc.position.y = -0.02;
  mainRotorHub.add(rotorSpinBlurDisc);

  for (let b = 0; b < 4; b++) {
    const bladeArm = new THREE.Group();
    bladeArm.rotation.y = (b * Math.PI) / 2;

    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.7, 0.04, 0.2)),
      darkMetalMat,
    );
    blade.position.set(1.42, 0.02, 0);
    bladeArm.add(blade);

    const tip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.045, 0.21)),
      b % 2 === 0 ? yellowPaintMat : greenStripeMat,
    );
    tip.position.set(2.62, 0.02, 0);
    bladeArm.add(tip);

    mainRotorHub.add(bladeArm);
  }

  // 4) Esquis Metálicos de Pouso com ponteiras curvas e Pods de Guincho
  for (const sSide of [-0.74, 0.74]) {
    const skidTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 2.45, 10)),
      darkMetalMat,
    );
    skidTube.rotation.x = Math.PI / 2;
    skidTube.position.set(sSide, -1.06, -0.18);
    bodyGroup.add(skidTube);

    const frontTip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.32, 8)),
      warningOrangeMat,
    );
    frontTip.rotation.x = Math.PI * 0.32;
    frontTip.position.set(sSide, -0.97, -1.48);
    bodyGroup.add(frontTip);

    for (const strutZ of [-0.75, 0.42]) {
      const strut = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8)),
        darkMetalMat,
      );
      strut.position.set(sSide * 0.82, -0.82, strutZ);
      strut.rotation.z = sSide > 0 ? -0.34 : 0.34;
      bodyGroup.add(strut);
    }
  }

  // Guinchos gêmeos embaixo da fuselagem
  const createWinchAssembly = (xPos: number) => {
    const pod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 10)),
      blueBrazilMat,
    );
    pod.rotation.z = Math.PI / 2;
    pod.position.set(xPos, -0.9, -0.1);
    bodyGroup.add(pod);

    const pivot = new THREE.Group();
    pivot.position.set(xPos, -0.94, -0.1);
    root.add(pivot);

    // Cilindro unitário ancorado no topo (y = 0 -> -1) para esticar até o gancho
    const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.0, 8));
    ropeGeo.translate(0, -0.5, 0);
    const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    pivot.add(ropeMesh);

    const hookGroup = new THREE.Group();
    const hookCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 10)),
      warningOrangeMat,
    );
    const hookSpine = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.14, 0.045, 8, 14, Math.PI * 1.35)),
      steelMat,
    );
    hookSpine.rotation.z = Math.PI * 0.72;
    hookSpine.position.y = -0.16;
    hookGroup.add(hookCollar, hookSpine);
    pivot.add(hookGroup);

    return { pivot, ropeMesh, hookGroup };
  };

  const leftWinch = createWinchAssembly(-0.56);
  const rightWinch = createWinchAssembly(0.56);

  // 5) Ondas Cartoon de Vento para Baixo (Downwash do Rotor)
  const downwashRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const dwMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffffff : 0xbae6fd,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const dwMesh = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(1.1, 1.32, 24)).rotateX(-Math.PI / 2),
      dwMat,
    );
    root.add(dwMesh);
    downwashRings.push({ mesh: dwMesh, mat: dwMat, phase: i / 3 });
  }

  let rotorPhase = 0;

  return {
    root,
    bodyGroup,
    updateFlight({
      dt,
      elapsed,
      rotorPower,
      rollBank,
      pitchTilt,
      yawAngle,
      ropeExtend01,
      hookClamped01,
      leftWorldTarget,
      rightWorldTarget,
    }) {
      const clampedPower = THREE.MathUtils.clamp(rotorPower, 0.15, 1.35);
      rotorPhase += dt * (24.0 * clampedPower);
      mainRotorHub.rotation.y = rotorPhase;
      tailRotorHub.rotation.x = rotorPhase * 2.1;
      rotorDiscMat.opacity = 0.09 + Math.min(0.24, clampedPower * 0.18);
      searchBeamMat.opacity = 0.06 + Math.min(0.08, clampedPower * 0.06);
      strobeRedMat.color.setHex(Math.sin(elapsed * 9.5) > 0.25 ? 0xff2b2b : 0x550808);

      bodyGroup.rotation.order = 'YXZ';
      bodyGroup.rotation.set(pitchTilt, yawAngle, rollBank);
      bodyGroup.position.y = Math.sin(elapsed * 6.5) * 0.06;

      // Atualiza downwash cartoon abaixo das pás
      for (let i = 0; i < downwashRings.length; i++) {
        const ring = downwashRings[i];
        const cycle = (elapsed * 1.45 + ring.phase) % 1;
        ring.mesh.position.set(0, -1.1 - cycle * 3.1, -0.05);
        const s = 0.8 + cycle * 1.35;
        ring.mesh.scale.setScalar(s);
        ring.mat.opacity = Math.sin(cycle * Math.PI) * 0.24 * Math.min(1, clampedPower);
      }

      // Garante matriz atualizada para mirar as cordas exatamente nos alvos do personagem/moto
      root.updateMatrixWorld(true);
      _tmpParentWorldQuatInv.copy(root.quaternion).invert();

      const updateOneWinch = (
        winch: ReturnType<typeof createWinchAssembly>,
        sideOffset: number,
        targetWorld: THREE.Vector3,
      ) => {
        const clampedExt = THREE.MathUtils.clamp(ropeExtend01, 0, 1);
        winch.pivot.visible = clampedExt > 0.02;
        if (!winch.pivot.visible) return;

        // Mantém a origem da corda próxima ao pod da fuselagem já inclinada
        const podLocal = _tmpWinchWorld
          .set(sideOffset, -0.92, -0.1)
          .applyEuler(bodyGroup.rotation)
          .add(bodyGroup.position);
        winch.pivot.position.copy(podLocal);

        const pivotWorld = podLocal.clone().applyMatrix4(root.matrixWorld);
        _tmpDelta.subVectors(targetWorld, pivotWorld);
        const fullDist = Math.max(0.25, _tmpDelta.length());
        const currentLen = Math.max(0.18, fullDist * clampedExt);

        const dirWorld = _tmpDelta.normalize();
        const dirLocal = dirWorld.clone().applyQuaternion(_tmpParentWorldQuatInv).normalize();
        _tmpQuat.setFromUnitVectors(_downAxis, dirLocal);
        winch.pivot.quaternion.copy(_tmpQuat);

        winch.ropeMesh.scale.set(1, currentLen, 1);
        winch.hookGroup.position.set(0, -currentLen, 0);
        const hookScale = THREE.MathUtils.lerp(1.12, 0.92, hookClamped01);
        winch.hookGroup.scale.setScalar(hookScale);
      };

      updateOneWinch(leftWinch, -0.56, leftWorldTarget);
      updateOneWinch(rightWinch, 0.56, rightWorldTarget);
    },
    dispose() {
      for (const g of disposablesGeo) g.dispose();
      for (const m of disposablesMat) m.dispose();
    },
  };
}

/**
 * Stub mantido por compatibilidade: a imunidade agora usa efeito espectral azul translúcido
 * diretamente nos materiais do personagem/moto sem barreira esférica na tela.
 */
export function buildImmunityShieldRig(): ImmunityShieldRig {
  const root = new THREE.Group();
  root.visible = false;

  return {
    root,
    update() {
      root.visible = false;
    },
    dispose() {},
  };
}

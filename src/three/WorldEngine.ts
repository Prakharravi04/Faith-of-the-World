import * as THREE from 'three';
import { createCharacterRig, type CharacterRig } from './CharacterMesh';
import { createMosqueModel, type MosqueInstance } from './MosqueModel';
import {
  createChurchModel,
  createGurudwaraModel,
  createPagodaModel,
  createTempleModel,
  type ReligiousPlaceInstance,
} from './ReligiousPlaces';
import {
  animatePrayerStep,
  animateWalking,
  PRAYER_SEQUENCE,
  type PrayerStepDef,
} from './PrayerAnimator';
import { RELIGIONS, type Religion, type UserProfile } from '../types';

export type CharacterState = 'roaming' | 'walking_to_place' | 'praying' | 'player_moving';

export interface ReligionLiveStat {
  total: number;
  praying: number;
  roaming: number;
}

export type WorldLiveStats = Record<Religion, ReligionLiveStat>;

interface WorldCharacter {
  user: UserProfile;
  rig: CharacterRig;
  target: THREE.Vector3;
  waitTimer: number;
  speed: number;
  state: CharacterState;
  prayerSpotIndex: number;
}

export interface WorldCallbacks {
  onSelectUser: (user: UserProfile) => void;
  onPrayerStepChange?: (step: PrayerStepDef | null, progress: number) => void;
  onStatsChange?: (stats: WorldLiveStats) => void;
  onRedirectNotice?: (active: boolean) => void;
}

export class WorldEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private ground: THREE.Mesh;
  private dirLight: THREE.DirectionalLight;

  private mosque: MosqueInstance;
  private places = new Map<Religion, ReligiousPlaceInstance>();
  private characters = new Map<string, WorldCharacter>();
  private callbacks: WorldCallbacks;
  private selfUserId: string | null = null;

  private clock = new THREE.Clock();
  private animFrameId = 0;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Camera orbit/pan state (1:64 character scale on slanted white grid)
  private camTarget = new THREE.Vector3(0, 0, -2);
  private camRadius = 32;
  private camTheta = 0.45;
  private camPhi = 0.88;
  private isDragging = false;
  private dragMoved = false;
  private lastMouse = { x: 0, y: 0 };
  private keysDown = new Set<string>();
  private followSelf = false;
  private viewMode: 'third_person' | 'first_person' = 'third_person';
  private fpYaw = Math.PI;
  private fpPitch = -0.05;

  // Prayer mode state per religion
  private activePrayers = new Set<Religion>();
  private focusedPlace: Religion | null = null;
  private namazStartTime = 0;
  private namazDurationMs = 45000;
  private lastStatsEmit = 0;

  constructor(container: HTMLElement, callbacks: WorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbeafe); // Clear sunny sky, ZERO fog

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 450);
    this.updateCameraTransform();

    const isMobile = w < 768;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.25 : 2));
    this.renderer.shadowMap.enabled = !isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 1.05);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
    this.dirLight.position.set(16, 32, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    const d = 42;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // Lush Grass & Daisy Meadow Ground from reference image (tiled across the entire world)
    const texLoader = new THREE.TextureLoader();
    const grassTex = texLoader.load('./grass-meadow.jpg');
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(45, 45);
    grassTex.colorSpace = THREE.SRGBColorSpace;

    const groundGeo = new THREE.PlaneGeometry(360, 360);
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Build all 5 Religious Places side by side along z = -14
    const temple = createTempleModel(new THREE.Vector3(-26, 0, -14));
    const church = createChurchModel(new THREE.Vector3(-14, 0, -14));
    this.mosque = createMosqueModel(new THREE.Vector3(-2, 0, -14));
    const gurudwara = createGurudwaraModel(new THREE.Vector3(10, 0, -14));
    const pagoda = createPagodaModel(new THREE.Vector3(22, 0, -14));

    this.places.set('Hinduism', temple);
    this.places.set('Christianity', church);
    this.places.set('Islam', {
      religion: 'Islam',
      name: 'Masjid (Mosque)',
      group: this.mosque.group,
      roofGroup: this.mosque.roofGroup,
      interiorCenter: new THREE.Vector3(-2, 1.2, -14),
      prayerSpots: this.mosque.prayerSpots,
    });
    this.places.set('Sikhism', gurudwara);
    this.places.set('Buddhism', pagoda);

    const beamColors: Record<Religion, number> = {
      Hinduism: 0xf97316,
      Christianity: 0x60a5fa,
      Islam: 0x10b981,
      Sikhism: 0xfbbf24,
      Buddhism: 0xfacc15,
      Atheist: 0x94a3b8,
    };

    for (const [rel, p] of this.places.entries()) {
      this.scene.add(p.group);

      // Skyward Guiding Light Beam rising from each sacred place
      const beamGeo = new THREE.CylinderGeometry(0.45, 1.45, 95, 16, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: beamColors[rel],
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(p.interiorCenter.x, 48, p.interiorCenter.z);
      this.scene.add(beam);
    }

    this.bindEvents();
    this.animate();
  }

  private bindEvents() {
    const el = this.renderer.domElement;

    const onDown = (e: PointerEvent) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    };

    const onMove = (e: PointerEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        this.dragMoved = true;
      }
      this.lastMouse = { x: e.clientX, y: e.clientY };
      if (this.viewMode === 'first_person') {
        this.fpYaw -= dx * 0.005;
        this.fpPitch = Math.max(-0.85, Math.min(0.85, this.fpPitch - dy * 0.004));
      } else if (e.shiftKey || e.buttons === 2) {
        // Pan freely across infinite grid
        this.followSelf = false;
        const panSpeed = 0.04;
        this.camTarget.x -= (dx * Math.cos(this.camTheta) + dy * Math.sin(this.camTheta)) * panSpeed;
        this.camTarget.z -= (-dx * Math.sin(this.camTheta) + dy * Math.cos(this.camTheta)) * panSpeed;
      } else {
        this.camTheta -= dx * 0.006;
        this.camPhi = Math.max(0.35, Math.min(1.35, this.camPhi - dy * 0.005));
      }
    };

    const onUp = (e: PointerEvent) => {
      if (this.isDragging && !this.dragMoved) {
        this.handleClick(e.clientX, e.clientY);
      }
      this.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      this.camRadius = Math.max(8, Math.min(68, this.camRadius + e.deltaY * 0.025));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.keysDown.add(e.key.toLowerCase());
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysDown.delete(e.key.toLowerCase());
    };

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    this.cleanupEvents = () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }

  private cleanupEvents: () => void = () => {};

  private handleClick(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hitMeshes = Array.from(this.characters.values()).map((c) => c.rig.hitMesh);
    const hits = this.raycaster.intersectObjects(hitMeshes, false);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      for (const ch of this.characters.values()) {
        if (ch.rig.hitMesh === hitObj) {
          this.callbacks.onSelectUser(ch.user);
          return;
        }
      }
    }

    // Click on infinite ground -> move own character there!
    if (this.selfUserId && this.characters.has(this.selfUserId)) {
      const selfChar = this.characters.get(this.selfUserId)!;
      if (selfChar.state !== 'praying' && selfChar.state !== 'walking_to_place') {
        const pt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.groundPlane, pt)) {
          selfChar.target.copy(pt);
          selfChar.waitTimer = 0;
          selfChar.state = 'player_moving';
          this.followSelf = true;
        }
      }
    }
  }

  public setVirtualInput(forward: number, strafe: number) {
    if (forward > 0) this.keysDown.add('w'); else this.keysDown.delete('w');
    if (forward < 0) this.keysDown.add('s'); else this.keysDown.delete('s');
    if (strafe > 0) this.keysDown.add('a'); else this.keysDown.delete('a');
    if (strafe < 0) this.keysDown.add('d'); else this.keysDown.delete('d');
  }

  public setViewMode(mode: 'third_person' | 'first_person') {
    this.viewMode = mode;
    if (this.selfUserId && this.characters.has(this.selfUserId)) {
      const selfChar = this.characters.get(this.selfUserId)!;
      selfChar.rig.root.visible = mode === 'third_person';
      if (mode === 'first_person') {
        this.fpYaw = Math.PI; // Face toward the sacred avenue (-Z)
        this.fpPitch = 0.04;
      }
    }
  }

  private updateCameraTransform() {
    if (this.viewMode === 'first_person' && this.selfUserId && this.characters.has(this.selfUserId)) {
      const selfChar = this.characters.get(this.selfUserId)!;
      const p = selfChar.rig.root.position;
      const eyeY = p.y + 1.58;
      this.camera.position.set(p.x, eyeY, p.z);
      const lookX = p.x + Math.sin(this.fpYaw) * Math.cos(this.fpPitch) * 5;
      const lookY = eyeY + Math.sin(this.fpPitch) * 5;
      const lookZ = p.z + Math.cos(this.fpYaw) * Math.cos(this.fpPitch) * 5;
      this.camera.lookAt(lookX, lookY, lookZ);
      const snapX = Math.round(p.x / 8) * 8;
      const snapZ = Math.round(p.z / 8) * 8;
      if (this.ground) this.ground.position.set(snapX, 0, snapZ);
      return;
    }

    if (this.followSelf && this.selfUserId && this.characters.has(this.selfUserId) && !this.focusedPlace) {
      const p = this.characters.get(this.selfUserId)!.rig.root.position;
      this.camTarget.lerp(new THREE.Vector3(p.x, 0, p.z), 0.1);
    }

    const place = this.focusedPlace ? this.places.get(this.focusedPlace) : null;
    const target = place ? place.interiorCenter : this.camTarget;
    const radius = place ? 11.0 : this.camRadius;
    const phi = place ? 1.02 : this.camPhi;
    const theta = place ? 0.25 : this.camTheta;

    const x = target.x + radius * Math.sin(phi) * Math.sin(theta);
    const y = target.y + radius * Math.cos(phi);
    const z = target.z + radius * Math.sin(phi) * Math.cos(theta);

    this.camera.position.lerp(new THREE.Vector3(x, y, z), 0.12);
    this.camera.lookAt(target);

    // Tile grass ground seamlessly under camera target
    const snapX = Math.round(target.x / 8) * 8;
    const snapZ = Math.round(target.z / 8) * 8;
    if (this.ground) this.ground.position.set(snapX, 0, snapZ);
  }

  public setSelfUserId(userId: string | null) {
    this.selfUserId = userId;
  }

  public syncUsers(users: UserProfile[]) {
    const incomingIds = new Set(users.map((u) => u.id));
    for (const [id, ch] of this.characters.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(ch.rig.root);
        this.characters.delete(id);
      }
    }

    const religionIndices: Record<string, number> = {};
    for (const u of users) {
      const idx = religionIndices[u.religion] || 0;
      religionIndices[u.religion] = idx + 1;

      if (!this.characters.has(u.id)) {
        const isSelf = u.id === this.selfUserId;
        const rig = createCharacterRig(u.username, u.religion, isSelf);
        const spawn = this.randomGridPoint();
        rig.root.position.copy(spawn);
        this.scene.add(rig.root);

        const place = this.places.get(u.religion);
        const isPrayingNow = this.activePrayers.has(u.religion) && Boolean(place);

        this.characters.set(u.id, {
          user: u,
          rig,
          target: this.randomGridPoint(),
          waitTimer: Math.random() * 1.5,
          speed: 2.4 + Math.random() * 0.6,
          state: isPrayingNow ? 'walking_to_place' : 'roaming',
          prayerSpotIndex: place ? idx % place.prayerSpots.length : 0,
        });
      }
    }
  }

  private isInsideForbiddenPlace(pos: THREE.Vector3, charReligion: Religion): boolean {
    for (const [rel, place] of this.places.entries()) {
      if (rel === charReligion) continue;
      const cx = place.interiorCenter.x;
      const cz = place.interiorCenter.z;
      if (Math.abs(pos.x - cx) < 5.3 && Math.abs(pos.z - cz) < 5.3) {
        return true;
      }
    }
    return false;
  }

  private clampOutOfForbiddenPlaces(pos: THREE.Vector3, prevPos: THREE.Vector3, charReligion: Religion) {
    if (this.isInsideForbiddenPlace(pos, charReligion)) {
      pos.copy(prevPos);
    }
  }

  private randomGridPoint(): THREE.Vector3 {
    const x = (Math.random() - 0.5) * 48;
    const z = Math.random() * 20 + 2; // roam safely in front of sacred avenue (z: +2..+22)
    return new THREE.Vector3(x, 0, z);
  }

  public setNamazActive(active: boolean, durationMinutes = 10) {
    this.setReligionPrayerActive('Islam', active, durationMinutes);
  }

  public setReligionPrayerActive(religion: Religion, active: boolean, durationMinutes = 10) {
    const place = this.places.get(religion);
    if (active) {
      this.activePrayers.add(religion);
      if (place) {
        this.focusedPlace = religion;
        place.roofGroup.visible = false;
      }
      if (religion === 'Islam') {
        this.namazStartTime = performance.now();
        this.namazDurationMs = Math.max(36000, durationMinutes * 4500);
      }
      let spotIdx = 0;
      for (const ch of this.characters.values()) {
        if (ch.user.religion === religion && place) {
          ch.state = 'walking_to_place';
          ch.prayerSpotIndex = spotIdx % place.prayerSpots.length;
          spotIdx++;
        }
      }
    } else {
      this.activePrayers.delete(religion);
      if (place) {
        place.roofGroup.visible = true;
      }
      if (this.focusedPlace === religion) {
        this.focusedPlace = null;
      }
      for (const ch of this.characters.values()) {
        if (ch.user.religion === religion) {
          ch.state = 'roaming';
          ch.rig.waterEffects.visible = false;
          ch.target = this.randomGridPoint();
        }
      }
      if (religion === 'Islam') {
        this.callbacks.onPrayerStepChange?.(null, 0);
      }
    }
  }

  public setInsideMosqueView(inside: boolean) {
    this.focusedPlace = inside ? 'Islam' : null;
    const mosquePlace = this.places.get('Islam');
    if (mosquePlace) {
      mosquePlace.roofGroup.visible = !inside;
    }
  }

  public focusOnPlace(religion: Religion | null) {
    for (const [rel, p] of this.places.entries()) {
      p.roofGroup.visible = rel !== religion;
    }
    this.focusedPlace = religion;
  }

  private getCurrentPrayerStep(): { step: PrayerStepDef; stepProgress: number; totalProgress: number } {
    const elapsed = performance.now() - this.namazStartTime;
    const totalProgress = Math.min(1, elapsed / this.namazDurationMs);

    const totalWeight = PRAYER_SEQUENCE.reduce((acc, s) => acc + s.weight, 0);
    let accWeight = 0;
    const targetWeight = totalProgress * totalWeight;

    for (const step of PRAYER_SEQUENCE) {
      const nextWeight = accWeight + step.weight;
      if (targetWeight <= nextWeight || step === PRAYER_SEQUENCE[PRAYER_SEQUENCE.length - 1]) {
        const stepProgress = Math.min(1, Math.max(0, (targetWeight - accWeight) / step.weight));
        return { step, stepProgress, totalProgress };
      }
      accWeight = nextWeight;
    }
    return { step: PRAYER_SEQUENCE[0], stepProgress: 0, totalProgress };
  }

  private emitStats(now: number) {
    if (now - this.lastStatsEmit < 400 || !this.callbacks.onStatsChange) return;
    this.lastStatsEmit = now;

    const stats = {} as WorldLiveStats;
    for (const rel of RELIGIONS) {
      stats[rel] = { total: 0, praying: 0, roaming: 0 };
    }
    for (const ch of this.characters.values()) {
      const s = stats[ch.user.religion];
      s.total++;
      if (ch.state === 'praying' || ch.state === 'walking_to_place') {
        s.praying++;
      } else {
        s.roaming++;
      }
    }
    this.callbacks.onStatsChange(stats);
  }

  private animate = () => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Keyboard WASD / Arrow movement for own character across infinite grid
    if (this.selfUserId && this.characters.has(this.selfUserId)) {
      const selfChar = this.characters.get(this.selfUserId)!;
      if (selfChar.state !== 'praying' && selfChar.state !== 'walking_to_place') {
        let forward = 0;
        let strafe = 0;
        if (this.keysDown.has('w') || this.keysDown.has('arrowup')) forward += 1;
        if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) forward -= 1;
        if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) strafe += 1;
        if (this.keysDown.has('d') || this.keysDown.has('arrowright')) strafe -= 1;
        if (forward !== 0 || strafe !== 0) {
          const prevPos = selfChar.rig.root.position.clone();
          let moveVec: THREE.Vector3;
          if (this.viewMode === 'first_person') {
            const fwdVec = new THREE.Vector3(Math.sin(this.fpYaw), 0, Math.cos(this.fpYaw));
            const rightVec = new THREE.Vector3(Math.cos(this.fpYaw), 0, -Math.sin(this.fpYaw));
            moveVec = fwdVec.multiplyScalar(forward).add(rightVec.multiplyScalar(strafe)).normalize();
          } else {
            moveVec = new THREE.Vector3(-strafe, 0, -forward).normalize();
          }
          selfChar.rig.root.position.addScaledVector(moveVec, dt * 5.2);
          this.clampOutOfForbiddenPlaces(selfChar.rig.root.position, prevPos, selfChar.user.religion);
          selfChar.rig.root.rotation.y = Math.atan2(moveVec.x, moveVec.z);
          selfChar.target.copy(selfChar.rig.root.position);
          selfChar.state = 'player_moving';
          this.followSelf = true;
          animateWalking(selfChar.rig, elapsed, 1.4);

          // If player goes too far from the playing area, skyward light beams redirect them back
          if (selfChar.rig.root.position.length() > 42) {
            selfChar.target.set(0, 0, 5);
            selfChar.state = 'player_moving';
            this.callbacks.onRedirectNotice?.(true);
            setTimeout(() => this.callbacks.onRedirectNotice?.(false), 3500);
          }
        } else if (selfChar.state === 'player_moving') {
          const d = selfChar.rig.root.position.distanceTo(selfChar.target);
          if (d < 0.2) {
            selfChar.state = 'roaming';
            selfChar.waitTimer = 1.5;
          }
        }
      }
    }

    this.updateCameraTransform();

    const islamPraying = this.activePrayers.has('Islam');
    const activeStepInfo = islamPraying ? this.getCurrentPrayerStep() : null;
    if (activeStepInfo) {
      this.callbacks.onPrayerStepChange?.(activeStepInfo.step, activeStepInfo.totalProgress);
    }

    for (const ch of this.characters.values()) {
      const pos = ch.rig.root.position;
      const rel = ch.user.religion;
      const place = this.places.get(rel);

      if (this.activePrayers.has(rel) && place) {
        let desiredTarget: THREE.Vector3;
        if (rel === 'Islam' && activeStepInfo && activeStepInfo.step.phase === 'Wudu') {
          desiredTarget = this.mosque.wuduSpot;
        } else {
          desiredTarget = place.prayerSpots[ch.prayerSpotIndex];
        }

        const dist = pos.distanceTo(desiredTarget);
        if (dist > 0.2) {
          ch.state = 'walking_to_place';
          const dir = desiredTarget.clone().sub(pos).normalize();
          pos.addScaledVector(dir, Math.min(dist, dt * 4.8));
          ch.rig.root.rotation.y = Math.atan2(dir.x, dir.z);
          animateWalking(ch.rig, elapsed, 1.4);
        } else {
          ch.state = 'praying';
          if (rel === 'Islam' && activeStepInfo) {
            const desiredYaw = activeStepInfo.step.phase === 'Wudu' ? -Math.PI / 2 : Math.PI;
            ch.rig.root.rotation.y = desiredYaw;
            animatePrayerStep(ch.rig, activeStepInfo.step.id, activeStepInfo.stepProgress, elapsed);
          } else if (rel === 'Hinduism') {
            ch.rig.root.rotation.y = Math.PI;
            animatePrayerStep(ch.rig, 'aarti', 0.5, elapsed);
          } else {
            ch.rig.root.rotation.y = Math.PI; // Face altar
            animatePrayerStep(ch.rig, rel === 'Buddhism' ? 'jalsa' : 'qiyam', 0.5, elapsed);
          }
        }
      } else {
        // Skip AI roam if user is actively controlling via keyboard
        if (ch.user.id === this.selfUserId && ch.state === 'player_moving') {
          const d = pos.distanceTo(ch.target);
          if (d >= 0.2) {
            const prevPos = pos.clone();
            const dir = ch.target.clone().sub(pos).normalize();
            pos.addScaledVector(dir, Math.min(d, dt * 4.8));
            this.clampOutOfForbiddenPlaces(pos, prevPos, rel);
            ch.rig.root.rotation.y = Math.atan2(dir.x, dir.z);
            animateWalking(ch.rig, elapsed, 1.35);
          }
          continue;
        }

        if (ch.waitTimer > 0) {
          ch.waitTimer -= dt;
          animatePrayerStep(ch.rig, 'qawmah', 0, elapsed);
        } else {
          const dist = pos.distanceTo(ch.target);
          if (dist < 0.25) {
            ch.waitTimer = 0.8 + Math.random() * 2.2;
            ch.target = this.randomGridPoint();
          } else {
            const prevPos = pos.clone();
            const dir = ch.target.clone().sub(pos).normalize();
            pos.addScaledVector(dir, Math.min(dist, dt * ch.speed));
            this.clampOutOfForbiddenPlaces(pos, prevPos, rel);
            ch.rig.root.rotation.y = Math.atan2(dir.x, dir.z);
            animateWalking(ch.rig, elapsed, 1.0);
          }
        }
      }
    }

    this.emitStats(performance.now());
    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.cleanupEvents();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

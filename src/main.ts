import './ui/styles.css';
import * as THREE from 'three';
import { clearSave, loadState, saveState } from './core/save';
import { sfx, unlockAudio } from './core/sfx';
import { formatDuration, now, skipTime } from './core/time';
import { activeTweenCount, ease, tween, updateTweens } from './core/tween';
import { CROP_BY_ID } from './data/crops';
import { PLOT_UNLOCK_COSTS, UPGRADE_BY_ID } from './data/upgrades';
import { Game, SPEED_UP_GEMS, type FailReason } from './game/game';
import { basketCapacity, basketCount, moveSpeed, plotPhase, type PlotPhase } from './game/rules';
import { G } from './render/build';
import { Particles } from './render/particles';
import { toon } from './render/toon';
import { Hud, type Action } from './ui/hud';
import { Input } from './ui/input';
import { WorldLabels } from './ui/labels';
import { CameraRig } from './world/camera';
import { cropFruitColor } from './world/crops3d';
import {
  buildEnvironment, MARKET_FRONT, MARKET_POS, SHOP_FRONT, SHOP_POS, WALK_RADIUS,
} from './world/environment';
import { Player } from './world/player';
import { PLOT_POSITIONS, PlotView } from './world/plots';

type Target = { kind: 'plot'; index: number } | { kind: 'market' } | { kind: 'shop' } | null;

const FAIL_TEXT: Record<FailReason, string> = {
  no_coins: 'Yeterli altının yok 🪙',
  no_gems: 'Yeterli elmasın yok 💎',
  basket_full: 'Sepetin dolu! Pazarda sat 🧺',
  locked: 'Bu henüz kilitli 🔒',
  not_ready: 'Henüz hazır değil ⏳',
  busy: 'Burası dolu',
  max_level: 'En yüksek seviyede ✨',
  empty: 'Satacak ürün yok',
};

async function boot(): Promise<void> {
  try {
    await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* yazı tipi yüklenemezse sistem yazı tipi kullanılır */ }

  const params = new URLSearchParams(location.search);
  if (params.has('reset')) clearSave();
  const debug = params.has('debug');

  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui')!;
  const labelLayer = document.createElement('div');
  const hudRoot = document.createElement('div');
  uiRoot.append(labelLayer, hudRoot);

  const game = new Game(loadState(now()));

  // --- Görüntü ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // 2x ekranda 2 kat çözünürlük = 4 kat piksel; telefonlar için 1.5 ile başla (performance-optimization).
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd6f2ff, 38, 85);
  scene.add(new THREE.HemisphereLight(0xe4f6ff, 0xa5d67c, 1.5));
  const sun = new THREE.DirectionalLight(0xfff2da, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const env = buildEnvironment();
  scene.add(env.group);

  const plots = game.state.plots.map((_, i) => new PlotView(i));
  plots.forEach((p) => scene.add(p.group));

  const player = new Player();
  player.position.set(0, 0, 7);
  player.facing = Math.PI;
  player.root.rotation.y = Math.PI;
  scene.add(player.root);

  const rig = new CameraRig(window.innerWidth / window.innerHeight);
  // Hareket azaltma tercihi olanlarda kamera sarsıntısı kapalı.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) rig.shakeStrength = 0;
  const particles = new Particles(scene);

  // --- Arayüz ---
  const hud = new Hud(hudRoot, game);
  const labels = new WorldLabels(labelLayer);
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const input = new Input(canvas, uiRoot, isTouch);
  input.onFirstInteraction = unlockAudio;

  const toScreen = (p: THREE.Vector3) => {
    const v = p.clone().project(rig.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  };

  const refreshBasket = () => {
    const items: string[] = [];
    for (const [id, n] of Object.entries(game.state.basket)) for (let i = 0; i < n; i++) items.push(id);
    player.setBasket(items, basketCapacity(game.state));
  };
  refreshBasket();

  const basketWorld = () => player.position.clone().add(new THREE.Vector3(-Math.sin(player.facing) * 0.4, 1.1, -Math.cos(player.facing) * 0.4));

  /** Ürünleri bir noktadan diğerine kavisli uçurur (hasat → sepet, sepet → pazar). */
  const flyItems = (from: THREE.Vector3, to: () => THREE.Vector3, colors: number[], onArrive?: () => void) => {
    colors.forEach((color, i) => {
      const m = new THREE.Mesh(G.sphereLow, toon(color, { rim: 0.2 }));
      m.scale.setScalar(0.16);
      m.castShadow = true;
      const start = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.4, (Math.random() - 0.5) * 1.6));
      m.position.copy(start);
      scene.add(m);
      tween(0.5, (v) => {
        const end = to();
        m.position.lerpVectors(start, end, v);
        m.position.y += Math.sin(v * Math.PI) * 1.6;
        m.scale.setScalar(0.16 * (1 - v * 0.4));
      }, {
        ease: ease.inOutSine,
        delay: i * 0.06,
        done: () => {
          scene.remove(m);
          if (i === colors.length - 1) onArrive?.();
        },
      });
    });
  };

  /** Olay geri bildirim kademeleri (game-feel): küçük / orta / büyük. Hepsi tek yerden ayarlanır. */
  const feedback = (tier: 'small' | 'medium' | 'large') => {
    rig.addTrauma({ small: 0.12, medium: 0.3, large: 0.6 }[tier]);
  };

  const fail = (reason: FailReason) => {
    sfx.error();
    hud.toast(FAIL_TEXT[reason]);
    if (reason === 'basket_full') hud.shakeBasket();
  };

  // --- Eylemler ---
  let lastCrop = 'wheat';

  const plant = (i: number, cropId: string) => {
    const r = game.plant(i, cropId);
    if (!r.ok) return fail(r.reason);
    lastCrop = cropId;
    player.doAction();
    plots[i].plantFx();
    particles.burst(PLOT_POSITIONS[i].clone().setY(0.4), { color: 0x9b6a43, count: 10, speed: 2.2, up: 2.5 });
    sfx.plant();
    feedback('small');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1));
    hud.floater(s.x, s.y, `-${CROP_BY_ID[cropId].seedCost} 🪙`);
  };

  const harvest = (i: number) => {
    const r = game.harvest(i);
    if (!r.ok) return fail(r.reason);
    player.doAction();
    plots[i].harvestFx();
    const c = cropFruitColor(r.cropId);
    particles.burst(PLOT_POSITIONS[i].clone().setY(0.6), { color: c, count: 8, speed: 2, up: 4, size: 0.1 });
    flyItems(PLOT_POSITIONS[i], basketWorld, Array(Math.min(r.amount, 6)).fill(c), () => {
      refreshBasket();
      player.bounceBasket();
    });
    sfx.harvest();
    feedback('medium');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1.4));
    hud.floater(s.x, s.y, `+${r.amount} ${CROP_BY_ID[r.cropId].icon}`);
  };

  const sell = () => {
    const colors = Object.entries(game.state.basket).flatMap(([id, n]) => Array(Math.min(n, 4)).fill(cropFruitColor(id)));
    const r = game.sellAll();
    if (!r.ok) return fail(r.reason);
    refreshBasket();
    player.doAction();
    const stall = MARKET_POS.clone().setY(1.4);
    flyItems(player.position.clone().setY(1), () => stall, colors.slice(0, 10), () => {
      sfx.coin();
      feedback('medium');
      particles.burst(stall, { color: 0xffc93c, count: 14, speed: 3, up: 4, size: 0.12 });
      const s = toScreen(stall.clone().setY(2.6));
      hud.floater(s.x, s.y, `+${r.coins} 🪙`);
    });
  };

  const unlockPlot = (i: number) => {
    const r = game.unlockPlot(i);
    if (!r.ok) return fail(r.reason);
    plots[i].unlockFx();
    particles.burst(PLOT_POSITIONS[i].clone().setY(0.5), { color: 0x8fd16a, count: 16, speed: 3, up: 4 });
    sfx.buy();
    hud.toast('Yeni tarla açıldı! 🌱');
  };

  const speedUp = (i: number) => {
    const r = game.speedUp(i);
    if (!r.ok) return fail(r.reason);
    particles.burst(PLOT_POSITIONS[i].clone().setY(0.8), { color: 0x9be7ff, count: 14, speed: 2, up: 5, size: 0.08 });
    sfx.buy();
  };

  const openShop = () => {
    sfx.tap();
    hud.openShop((id) => {
      const r = game.buyUpgrade(id);
      if (!r.ok) return fail(r.reason);
      sfx.buy();
      hud.toast(`${UPGRADE_BY_ID[id].icon} ${UPGRADE_BY_ID[id].name} seviye ${r.level}!`);
      player.celebrate();
      refreshBasket();
    });
  };

  game.events.on('levelUp', (e) => {
    sfx.levelUp();
    feedback('large');
    hud.toast(`🎉 Seviye ${e.level}! +1 💎`, true);
    for (const id of e.unlocked) hud.toast(`Yeni ekin açıldı: ${CROP_BY_ID[id].icon} ${CROP_BY_ID[id].name}`);
    player.celebrate();
    for (let k = 0; k < 4; k++) {
      particles.burst(player.position.clone().setY(2), {
        color: [0xff6b6b, 0xffc93c, 0x5aa8ff, 0x7be07c][k], count: 8, speed: 3, up: 6, size: 0.09, life: 1.2,
      });
    }
  });
  game.events.on('xp', (e) => {
    const s = toScreen(player.position.clone().setY(2.2));
    setTimeout(() => hud.floater(s.x + 30, s.y, `+${e.amount} XP`), 250);
  });

  // --- Hedef ve eylem listesi ---
  const findTarget = (): Target => {
    const p = player.position;
    let best: Target = null;
    let bestD = Infinity;
    PLOT_POSITIONS.forEach((c, i) => {
      const dx = Math.abs(p.x - c.x), dz = Math.abs(p.z - c.z);
      if (dx < 1.8 && dz < 1.8) {
        const d = dx + dz;
        if (d < bestD) { bestD = d; best = { kind: 'plot', index: i }; }
      }
    });
    if (best) return best;
    if (p.distanceTo(MARKET_FRONT) < 2.4) return { kind: 'market' };
    if (p.distanceTo(SHOP_FRONT) < 2.4) return { kind: 'shop' };
    return null;
  };

  const actionsFor = (t: Target, phase: PlotPhase | null): { title: string; actions: Action[] } => {
    const s = game.state;
    if (!t) return { title: '', actions: [] };
    if (t.kind === 'market') {
      const value = Object.entries(s.basket).reduce((a, [id, n]) => a + n * (CROP_BY_ID[id]?.sellPrice ?? 0), 0);
      return {
        title: `🧺 Pazar · ${basketCount(s)} ürün`,
        actions: [{ id: 'sell', icon: '🪙', label: 'Sat', sub: value ? `+${value}` : undefined, style: 'gold', disabled: value === 0, run: sell }],
      };
    }
    if (t.kind === 'shop') {
      return { title: '🛠️ Güçlendirme Dükkanı', actions: [{ id: 'shop', icon: '🛠️', label: 'Aç', style: 'blue', run: openShop }] };
    }
    const i = t.index;
    const no = `Tarla ${i + 1}`;
    if (!phase) return { title: '', actions: [] };
    switch (phase.kind) {
      case 'locked': {
        const next = game.nextLockedPlot() === i;
        const cost = PLOT_UNLOCK_COSTS[i];
        return {
          title: next ? `🔒 ${no} · kilitli` : '🔒 Önce yandaki tarlayı aç',
          actions: next ? [{ id: `unlock${i}`, icon: '🔓', label: 'Aç', sub: `🪙${cost}`, style: 'gold', disabled: s.coins < cost, run: () => unlockPlot(i) }] : [],
        };
      }
      case 'empty': {
        const crops = game.availableCrops().sort((a, b) => (a.id === lastCrop ? 1 : 0) - (b.id === lastCrop ? 1 : 0));
        return {
          title: `${no} · ne ekelim?`,
          actions: crops.map((c) => ({
            id: `plant-${c.id}`, icon: c.icon, label: c.name, sub: `🪙${c.seedCost}`,
            disabled: s.coins < c.seedCost, run: () => plant(i, c.id),
          })),
        };
      }
      case 'growing': {
        const c = CROP_BY_ID[phase.cropId];
        return {
          title: `${c.icon} ${c.name} · ${formatDuration(phase.secondsLeft)}`,
          actions: [{ id: `speed${i}`, icon: '⚡', label: 'Hızlandır', sub: `💎${SPEED_UP_GEMS}`, style: 'blue', disabled: s.gems < SPEED_UP_GEMS, run: () => speedUp(i) }],
        };
      }
      case 'ripe': {
        const c = CROP_BY_ID[phase.cropId];
        return { title: `${c.icon} ${c.name} hazır!`, actions: [{ id: `harvest${i}`, icon: '✋', label: 'Hasat', style: 'gold', run: () => harvest(i) }] };
      }
    }
  };

  // --- İlk deneyim rehberi ---
  game.events.on('planted', () => { if (game.state.tutorialStep === 1) game.state.tutorialStep = 2; });
  game.events.on('harvested', () => { if (game.state.tutorialStep <= 3) game.state.tutorialStep = 4; });
  game.events.on('sold', () => { if (game.state.tutorialStep === 4) game.state.tutorialStep = 5; });
  game.events.on('upgraded', () => { if (game.state.tutorialStep === 5) game.state.tutorialStep = 6; });

  const tutorial = (t: Target, phases: PlotPhase[]): { text: string; arrow: THREE.Vector3 | null } => {
    const s = game.state;
    const ripe = phases.findIndex((p) => p.kind === 'ripe');
    const empty = phases.findIndex((p) => p.kind === 'empty');
    switch (s.tutorialStep) {
      case 0:
        if (t?.kind === 'plot') s.tutorialStep = 1;
        return { text: isTouch ? '👋 Hoş geldin! Ekranın alt kısmında sürükleyerek tarlaya yürü' : '👋 Hoş geldin! WASD ile tarlaya yürü', arrow: empty >= 0 ? PLOT_POSITIONS[empty] : null };
      case 1:
        return { text: '🌾 Tarlanın üstündeki butona dokunup buğday ek!', arrow: empty >= 0 ? PLOT_POSITIONS[empty] : null };
      case 2:
      case 3:
        if (ripe >= 0) { s.tutorialStep = 3; return { text: '✨ Ürün hazır! Üstüne git ve hasat et', arrow: PLOT_POSITIONS[ripe] }; }
        return { text: '⏳ Büyümesini beklerken diğer tarlalara da ek', arrow: empty >= 0 ? PLOT_POSITIONS[empty] : null };
      case 4:
        return { text: '🧺 Ürünleri pazara götür ve sat', arrow: basketCount(s) > 0 ? MARKET_POS : null };
      case 5:
        return { text: '🛠️ Biraz altın biriktir, dükkandan güçlendirme al', arrow: s.coins >= 25 ? SHOP_POS : null };
      default:
        return { text: '', arrow: null };
    }
  };

  // --- Kayıt ---
  const save = () => saveState(game.state);
  setInterval(save, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  // --- Debug / test kancaları ---
  let debugEl: HTMLDivElement | null = null;
  if (debug) {
    debugEl = document.createElement('div');
    debugEl.className = 'debug';
    uiRoot.appendChild(debugEl);
  }
  let autoWalk: THREE.Vector3 | null = null;
  (window as unknown as { __farm: unknown }).__farm = {
    game,
    player,
    rig,
    plots: PLOT_POSITIONS,
    market: MARKET_FRONT,
    shop: SHOP_FRONT,
    walkTo: (x: number, z: number) => { autoWalk = new THREE.Vector3(x, 0, z); },
    get walking() { return autoWalk !== null; },
    skip: (sec: number) => skipTime(sec),
    action: () => hud.runPrimary(),
    target: () => findTarget(),
    screenOf: (v: { x: number; y?: number; z: number }) => toScreen(new THREE.Vector3(v.x, v.y ?? 0, v.z)),
    save,
    renderer,
    scene,
    tweens: () => activeTweenCount(),
    shaking: () => rig.shaking,
  };

  // --- Döngü ---
  // THREE.Clock r183'ten beri kullanımdan kalktı; Timer + sayfa görünürlüğü (sekme dönüşünde dev dt yok).
  const timer = new THREE.Timer();
  timer.connect(document);
  let time = 0;
  let fpsAcc = 0, fpsFrames = 0, fps = 0;
  const move = new THREE.Vector3();
  const tmpArrow = new THREE.Vector3();

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    rig.camera.aspect = w / h;
    // Dikey telefonda biraz daha geniş görüş.
    rig.camera.fov = w < h ? 52 : 38;
    rig.camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const frame = () => {
    timer.update();
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.05);
    time += dt;
    const nowMs = now();

    input.poll();
    const inp = input.consume();
    if (inp.zoom !== 1) rig.zoom(inp.zoom);

    // Hareket: joystick/klavye kamera yönüne göre, yoksa otomatik yürüme (test botu).
    const { forward, right } = rig.basis();
    move.set(0, 0, 0).addScaledVector(right, input.moveX).addScaledVector(forward, input.moveY);
    if (move.lengthSq() > 0.0001 || hud.shopOpen) autoWalk = null;
    if (autoWalk) {
      move.subVectors(autoWalk, player.position).setY(0);
      const d = move.length();
      if (d < 0.25) { autoWalk = null; move.set(0, 0, 0); } else move.multiplyScalar(Math.min(1, d) / d);
    }
    if (hud.shopOpen) move.set(0, 0, 0);
    player.update(dt, move, moveSpeed(game.state), time);

    // Çarpışma: engellerden it, ada sınırında tut.
    const p = player.position;
    for (const o of env.obstacles) {
      const dx = p.x - o.x, dz = p.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + 0.35;
      if (d < min && d > 0.0001) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
    }
    const r = Math.hypot(p.x, p.z);
    if (r > WALK_RADIUS) { p.x *= WALK_RADIUS / r; p.z *= WALK_RADIUS / r; }

    // Kamerayı önce güncelle: ekrana bağlı butonlar aynı karede doğru yerde dursun.
    rig.update(dt, p);
    rig.camera.updateMatrixWorld();

    // Tarlalar
    const phases = game.state.plots.map((pl) => plotPhase(game.state, pl, nowMs));
    const target = findTarget();
    phases.forEach((ph, i) => {
      plots[i].update(ph, time);
      plots[i].setHighlighted(target?.kind === 'plot' && target.index === i, time);
      const top = PLOT_POSITIONS[i].clone().setY(ph.kind === 'ripe' ? 1.5 : 1.1);
      const isTarget = target?.kind === 'plot' && target.index === i;
      if (isTarget) labels.remove(`p${i}`); // eylem butonları zaten orada
      else if (ph.kind === 'ripe') labels.set(`p${i}`, top, `<div class="bubble">${CROP_BY_ID[ph.cropId].icon}</div>`, 'ripe');
      else if (ph.kind === 'growing') labels.set(`p${i}`, top, `<div class="bubble"><span class="timer-bar"><i style="width:${(ph.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
      else if (ph.kind === 'locked' && game.nextLockedPlot() === i) labels.set(`p${i}`, PLOT_POSITIONS[i].clone().setY(1.6), `<div class="bubble">🔒 🪙${PLOT_UNLOCK_COSTS[i]}</div>`, 'lock');
      else labels.remove(`p${i}`);
    });

    const ctx = actionsFor(target, target?.kind === 'plot' ? phases[target.index] : null);
    hud.setActions(hud.shopOpen ? '' : ctx.title, hud.shopOpen ? [] : ctx.actions);
    if (target) {
      const anchor = target.kind === 'plot' ? PLOT_POSITIONS[target.index].clone().setY(2.1)
        : (target.kind === 'market' ? MARKET_POS : SHOP_POS).clone().setY(4.4);
      const a = toScreen(anchor);
      hud.placeActions(a.x, a.y);
    }
    if (inp.action && !hud.shopOpen) hud.runPrimary();

    const tut = tutorial(target, phases);
    hud.hint(tut.text);
    if (tut.arrow && !(target && tut.arrow.distanceTo(player.position) < 2)) {
      labels.set('arrow', tmpArrow.copy(tut.arrow).setY(tut.arrow === MARKET_POS || tut.arrow === SHOP_POS ? 4.6 : 2.4), '👇', 'arrow');
    } else labels.remove('arrow');

    // Işık oyuncuyu takip eder (gölge haritası küçük kalır).
    sun.position.set(p.x + 9, 18, p.z + 7);
    sun.target.position.set(p.x, 0, p.z);

    updateTweens(dt);
    particles.update(dt);
    env.update(time, dt);
    hud.update();
    renderer.render(scene, rig.camera);
    labels.update(rig.camera, window.innerWidth, window.innerHeight);

    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
    if (debugEl) {
      const info = renderer.info.render;
      debugEl.textContent = `FPS ${fps.toFixed(0)}\ndraw ${info.calls}\ntris ${(info.triangles / 1000).toFixed(1)}k`;
    }
  };
  renderer.setAnimationLoop(frame);
}

boot();

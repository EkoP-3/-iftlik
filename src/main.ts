import './ui/styles.css';
import * as THREE from 'three';
import { BUILD_ID, RESET_ON_UPDATE } from './config';
import { clearSave, loadState, resetIfNewBuild, saveState } from './core/save';
import { sfx, unlockAudio } from './core/sfx';
import { formatDuration, now, skipTime } from './core/time';
import { activeTweenCount, ease, tween, updateTweens } from './core/tween';
import { COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL } from './data/animals';
import { CROP_BY_ID } from './data/crops';
import type { Line, QuestDef, Reward } from './data/quests';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_WOOD, UPGRADE_BY_ID, UPGRADES } from './data/upgrades';
import { Game, SPEED_UP_GEMS, type FailReason } from './game/game';
import {
  basketCapacity, basketCount, CHOP_HITS, coopPhase, itemName, itemPrice, moveSpeed, plotPhase, treePhase, upgradeCost,
  type CoopPhase, type PlotPhase, type TreePhase,
} from './game/rules';
import { G } from './render/build';
import { Particles } from './render/particles';
import { toon } from './render/toon';
import { Dialog } from './ui/dialog';
import { Hud, type Action } from './ui/hud';
import { cropIcon, ICONS } from './ui/icons';
import { Input } from './ui/input';
import { WorldLabels } from './ui/labels';
import { CameraRig } from './world/camera';
import { Compass } from './world/compass';
import { CoopView } from './world/coop';
import { cropFruitColor } from './world/crops3d';
import { buildEnvironment } from './world/environment';
import { buildInterior, EXIT_POS, INTERIOR_ENTRY, NINE_POS, ROOM_WALK_R, TALK_SPOT } from './world/interior';
import {
  COOP_FRONT, COOP_POS, DOOR_FRONT, HOUSE_POS, MARKET_FRONT, MARKET_POS, PLOT_POSITIONS, SHOP_FRONT, SHOP_POS, SPAWN, TREE_SPOTS, WALK_RADIUS,
} from './world/layout';
import { buildMushroomHouse } from './world/mushroomHouse';
import { Player } from './world/player';
import { PlotView } from './world/plots';
import { TreeView } from './world/trees';

type Target =
  | { kind: 'plot'; index: number }
  | { kind: 'tree'; index: number }
  | { kind: 'market' }
  | { kind: 'shop' }
  | { kind: 'coop' }
  | { kind: 'door' }
  | { kind: 'exit' }
  | { kind: 'nine' }
  | null;

const FAIL_TEXT: Record<FailReason, string> = {
  no_coins: 'Yeterli altının yok',
  no_gems: 'Yeterli elmasın yok',
  basket_full: 'Sepetin dolu! Pazarda sat',
  locked: 'Bu henüz kilitli',
  not_ready: 'Henüz hazır değil',
  busy: 'Burası dolu',
  max_level: 'En yüksek seviyede',
  empty: 'Satacak ürün yok',
  not_enough: 'Yeterince yok',
  no_wood: 'Yeterli odunun yok, ağaç kes',
};

const coinChip = (n: number) => `${ICONS.coin}${n}`;
const gemChip = (n: number) => `${ICONS.gem}${n}`;

async function boot(): Promise<void> {
  try {
    await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* yazı tipi yüklenemezse sistem yazı tipi kullanılır */ }

  const params = new URLSearchParams(location.search);
  if (params.has('reset')) clearSave();
  const wasReset = RESET_ON_UPDATE && resetIfNewBuild(BUILD_ID);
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

  // Dış dünya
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
  const house = buildMushroomHouse();
  scene.add(house.group);

  const plots = game.state.plots.map((_, i) => new PlotView(i));
  plots.forEach((p) => scene.add(p.group));
  const trees = TREE_SPOTS.map((_, i) => new TreeView(i));
  trees.forEach((t) => scene.add(t.group));
  const coop = new CoopView();
  coop.setLevel(game.state.coop.level);
  scene.add(coop.group);
  const outsideObstacles = [
    ...env.obstacles, ...house.obstacles, ...coop.obstacles,
    ...TREE_SPOTS.map((p) => ({ x: p.x, z: p.z, r: 0.55 })),
  ];

  // İç mekân: mantar ev serası + Nane Nine
  const interior = buildInterior();
  const nine = interior.nine;

  const player = new Player();
  player.position.copy(SPAWN);
  player.facing = Math.PI; // eve (kuzeye) bakar
  player.root.rotation.y = Math.PI;
  scene.add(player.root);

  const rig = new CameraRig(window.innerWidth / window.innerHeight);
  // Hareket azaltma tercihi olanlarda kamera sarsıntısı kapalı.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) rig.shakeStrength = 0;
  const particlesOut = new Particles(scene);
  const compass = new Compass();
  const particlesIn = new Particles(interior.scene);

  let inside = false;
  let switching = false;
  let outsideZoom = rig.distance;
  const fx = () => (inside ? particlesIn : particlesOut);
  const activeScene = () => (inside ? interior.scene : scene);

  // --- Arayüz ---
  const hud = new Hud(hudRoot, game);
  const dialog = new Dialog(hudRoot);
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
    const sceneNow = activeScene();
    colors.forEach((color, i) => {
      const m = new THREE.Mesh(G.sphereLow, toon(color, { rim: 0.2 }));
      m.scale.setScalar(0.16);
      m.castShadow = true;
      const start = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.4, (Math.random() - 0.5) * 1.6));
      m.position.copy(start);
      sceneNow.add(m);
      tween(0.5, (v) => {
        const end = to();
        m.position.lerpVectors(start, end, v);
        m.position.y += Math.sin(v * Math.PI) * 1.6;
        m.scale.setScalar(0.16 * (1 - v * 0.4));
      }, {
        ease: ease.inOutSine,
        delay: i * 0.06,
        done: () => {
          sceneNow.remove(m);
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

  // --- Tarla, pazar, dükkân eylemleri ---
  let lastCrop = 'wheat';

  const plant = (i: number, cropId: string) => {
    const r = game.plant(i, cropId);
    if (!r.ok) return fail(r.reason);
    lastCrop = cropId;
    player.doAction();
    plots[i].plantFx();
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.4), { color: 0x9b6a43, count: 10, speed: 2.2, up: 2.5 });
    sfx.plant();
    feedback('small');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1));
    hud.floater(s.x, s.y, `-${CROP_BY_ID[cropId].seedCost} ${ICONS.coin}`);
  };

  const harvest = (i: number) => {
    const r = game.harvest(i);
    if (!r.ok) return fail(r.reason);
    player.doAction();
    plots[i].harvestFx();
    const c = cropFruitColor(r.cropId);
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.6), { color: c, count: 8, speed: 2, up: 4, size: 0.1 });
    flyItems(PLOT_POSITIONS[i], basketWorld, Array(Math.min(r.amount, 6)).fill(c), () => {
      refreshBasket();
      player.bounceBasket();
    });
    sfx.harvest();
    feedback('medium');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1.4));
    hud.floater(s.x, s.y, `+${r.amount} ${cropIcon(r.cropId)}`);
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
      particlesOut.burst(stall, { color: 0xffc93c, count: 14, speed: 3, up: 4, size: 0.12 });
      const s = toScreen(stall.clone().setY(2.6));
      hud.floater(s.x, s.y, `+${r.coins} ${ICONS.coin}`);
    });
  };

  const unlockPlot = (i: number) => {
    const r = game.unlockPlot(i);
    if (!r.ok) return fail(r.reason);
    const w = PLOT_UNLOCK_WOOD[i];
    if (w) {
      const sp = toScreen(PLOT_POSITIONS[i].clone().setY(1.2));
      hud.floater(sp.x, sp.y, `-${w} ${ICONS.wood}`);
    }
    plots[i].unlockFx();
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.5), { color: 0x8fd16a, count: 16, speed: 3, up: 4 });
    sfx.buy();
    hud.toast('Yeni tarla açıldı!');
  };

  const speedUp = (i: number) => {
    const r = game.speedUp(i);
    if (!r.ok) return fail(r.reason);
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.8), { color: 0x9be7ff, count: 14, speed: 2, up: 5, size: 0.08 });
    sfx.buy();
  };

  const openShop = () => {
    sfx.tap();
    game.learn('shop');
    hud.openShop((id) => {
      const r = game.buyUpgrade(id);
      if (!r.ok) return fail(r.reason);
      sfx.buy();
      hud.toast(`${UPGRADE_BY_ID[id].name} seviye ${r.level}!`);
      player.celebrate();
      refreshBasket();
    });
  };

  // --- Tavuk kümesi ---
  const openCoop = () => {
    sfx.tap();
    hud.openCoop(() => {
      const r = game.upgradeCoop();
      if (!r.ok) return fail(r.reason);
      hud.closeShop();
      const built = r.level === 1;
      coop.setLevel(r.level, true);
      sfx.levelUp();
      setTimeout(() => sfx.cluck(), 450);
      feedback('large');
      player.celebrate();
      coop.celebrate();
      const top = COOP_POS.clone().setY(2.2);
      for (let k = 0; k < 4; k++) {
        particlesOut.burst(top, { color: [0xff8fa3, 0xffc93c, 0xffffff, 0x7be07c][k], count: 10, speed: 3.5, up: 5, size: 0.11, life: 1.3 });
      }
      const d = COOP_LEVELS[r.level - 1];
      hud.toast(built
        ? `${ICONS.coop} <b>Kümes kuruldu!</b> ${d.chickens} tavuk geldi`
        : `${ICONS.coop} <b>Kümes seviye ${r.level}!</b> ${ICONS.egg}${d.eggs} · ${d.cycleSeconds} sn${r.level === COOP_MAX_LEVEL ? ' · MAKS' : ''}`, true);
    });
  };

  const collectEggs = () => {
    const r = game.collectEggs();
    if (!r.ok) return fail(r.reason);
    player.faceTo(COOP_POS);
    player.doAction();
    coop.collectFx();
    sfx.cluck();
    const from = coop.nestWorld();
    flyItems(from, basketWorld, Array(Math.min(r.amount, 8)).fill(0xfff1dc), () => {
      sfx.harvest();
      refreshBasket();
      player.bounceBasket();
    });
    feedback('medium');
    const sp = toScreen(from.clone().setY(1.4));
    hud.floater(sp.x, sp.y, `+${r.amount} ${ICONS.egg}`);
    if (r.left > 0) hud.toast(`Sepetin doldu! ${r.left} ${ICONS.egg} yuvada bekliyor`);
  };

  // --- Ağaç kesme ---
  let chopCooldown = 0;
  let talkWalk = false;
  const chop = (i: number) => {
    if (chopCooldown > 0) return;
    chopCooldown = 0.42;
    const tree = trees[i];
    player.faceTo(tree.position);
    player.swingAxe(() => {
      const r = game.chopHit(i);
      if (!r.ok) return fail(r.reason);
      const dir = tree.position.clone().sub(player.position).setY(0).normalize();
      tree.hitFx(dir);
      sfx.chop();
      feedback('small');
      const hitPt = tree.position.clone().sub(dir.clone().multiplyScalar(0.3)).setY(0.9);
      particlesOut.burst(hitPt, { color: 0xe8b47a, count: 7, speed: 2.6, up: 3, size: 0.08 });
      particlesOut.burst(tree.crownWorld(), { color: 0x63c25a, count: 5, speed: 1.4, up: 0.5, size: 0.1, gravity: 2.5, life: 1.3 });
      if (r.felled) {
        tree.fall(dir, () => {
          sfx.fell();
          feedback('medium');
          const land = tree.position.clone().add(dir.clone().multiplyScalar(2.2)).setY(0.3);
          particlesOut.burst(land, { color: 0x8fd16a, count: 14, speed: 3.5, up: 3, size: 0.12 });
          particlesOut.burst(land, { color: 0xd9a066, count: 8, speed: 2.5, up: 3, size: 0.09 });
          const s = toScreen(land.clone().setY(1));
          hud.floater(s.x, s.y, `+${r.wood} ${ICONS.wood}`);
          hud.flyToPill('wood', s.x, s.y, r.wood);
        });
      }
    });
  };

  // --- Mantar eve gir / çık ---
  const enterHouse = () => {
    if (switching || inside) return;
    switching = true;
    sfx.door();
    game.learn('house');
    house.openDoor();
    player.faceTo(HOUSE_POS);
    hud.setActions('', []);
    void hud.fade(() => {
      inside = true;
      labels.clear();
      interior.scene.add(player.root);
      player.position.copy(INTERIOR_ENTRY);
      player.velocity.set(0, 0, 0);
      player.faceTo(NINE_POS);
      outsideZoom = rig.distance;
      rig.distance = 14.5;
      rig.snap();
      autoWalk = null;
    }).then(() => { switching = false; });
  };

  const exitHouse = () => {
    if (switching || !inside) return;
    switching = true;
    sfx.door();
    hud.setActions('', []);
    void hud.fade(() => {
      inside = false;
      labels.clear();
      scene.add(player.root);
      player.position.copy(DOOR_FRONT).setZ(DOOR_FRONT.z + 0.4);
      player.velocity.set(0, 0, 0);
      player.facing = 0;
      player.root.rotation.y = 0;
      rig.distance = outsideZoom;
      rig.snap();
      autoWalk = null;
    }).then(() => { switching = false; });
  };

  // --- Nane Nine ile konuşma ve görevler ---
  const hearts = () => game.state.hearts;
  const nineHead = () => nine.position.clone().setY(1.7);

  dialog.onLine = (line: Line) => {
    if (line.who !== 'nine') return;
    const mood = line.mood ?? 'neutral';
    nine.emote(mood);
    if (mood === 'love') {
      sfx.heart();
      particlesIn.burst(nineHead(), { color: 0xff6b8a, count: 7, speed: 1.2, up: 2.5, size: 0.09, gravity: 1, life: 1.4 });
    }
  };

  const rewardText = (r: Reward) => [
    r.coins ? `+${r.coins} ${ICONS.coin}` : '', r.gems ? `+${r.gems} ${ICONS.gem}` : '',
    r.wood ? `+${r.wood} ${ICONS.wood}` : '', r.xp ? `+${r.xp} XP` : '', `+1 ${ICONS.heart}`,
  ].filter(Boolean).join(' ');

  const claimReward = () => {
    const r = game.claimQuest();
    if (!r.ok) return;
    sfx.reward();
    feedback('medium');
    nine.emote('love');
    player.celebrate();
    for (let k = 0; k < 3; k++) {
      particlesIn.burst(nineHead(), { color: [0xff6b8a, 0xffc93c, 0xffb3c7][k], count: 8, speed: 2, up: 4, size: 0.1, gravity: 3, life: 1.3 });
    }
    const s = toScreen(nineHead());
    if (r.reward.coins) hud.flyToPill('coins', s.x, s.y, Math.min(6, Math.ceil(r.reward.coins / 20)));
    if (r.reward.gems) hud.flyToPill('gems', s.x, s.y, r.reward.gems);
    if (r.reward.wood) hud.flyToPill('wood', s.x, s.y, Math.min(5, r.reward.wood));
    hud.toast(`<b>Görev tamam!</b> ${rewardText(r.reward)}`, true);
  };

  const remindLine = (q: QuestDef): Line => {
    const { progress, count } = game.questProgress();
    const left = count - progress;
    const g = q.goal;
    const tips: Record<string, string> = {
      plant: 'Tarlanın üstündeki butona dokunup ekebilirsin.',
      harvest: 'Ürünler olgunlaşınca üstüne git, hasat et.',
      earn: 'Sepetini doldur, pazara götür, sat!',
      chop: 'Batıdaki koruda ağaçların yanına git, balta çıkar.',
      unlock: 'Otlu alanlardaki tabelalara bak, altınla açılıyor.',
      upgrade: 'Mavi tenteli dükkâna uğra.',
      deliver: 'Sepetinde yeterince olunca bana getir.',
      deliverWood: 'Ağaç kesip odun biriktir, sonra bana getir.',
      build: 'Tarlanın kuzeyindeki boş yere git. Altın ve odunla kümesi kurabilirsin.',
      collect: 'Kümesin önündeki yuvada yumurta belirince topla.',
    };
    return { who: 'nine', mood: left <= Math.ceil(count / 3) ? 'happy' : 'neutral', text: `${q.title}: ${progress}/${count}. ${tips[g.type]}` };
  };

  const offerQuest = async () => {
    const q = game.quest();
    if (game.questLocked()) {
      await dialog.play([{ who: 'nine', mood: 'wink', text: `Biraz dinlen evladım. Seviye ${q.minLevel} olunca sana yeni bir ricam olacak!` }], { hearts: hearts() });
      return;
    }
    const pick = await dialog.play(q.intro, {
      hearts: hearts(),
      choices: [{ label: q.accept ?? 'Hallederim!', icon: ICONS.heart, style: 'green' }, { label: 'Biraz sonra', style: 'ghost' }],
    });
    if (pick === 0) {
      game.acceptQuest();
      sfx.buy();
      nine.emote('happy');
      hud.toast(`Yeni görev: <b>${q.title}</b>`);
    } else {
      await dialog.play([{ who: 'nine', mood: 'neutral', text: 'Tamam evladım, acele yok. Hazır olunca gel.' }], { hearts: hearts() });
    }
  };

  const talk = async () => {
    if (dialog.isOpen || switching || talkWalk) return;
    talkWalk = true;
    hud.setActions('', []);
    // Nine'nin yanına geç: kamera ikisini birden göstersin, oyuncu Nine'yi kapatmasın.
    const from = player.position.clone();
    await new Promise<void>((res) => tween(0.3, (v) => player.position.lerpVectors(from, TALK_SPOT, v), { ease: ease.inOutSine, done: res }));
    talkWalk = false;
    nine.lookAt(player.position);
    player.faceTo(nine.position);
    nine.setTalking(true);
    try {
      const st = game.state.quest;
      const q = game.quest();
      if (st.status === 'ready') {
        await dialog.play(q.outro, { hearts: hearts() });
        claimReward();
        await offerQuest();
      } else if (st.status === 'active') {
        const g = q.goal;
        const deliverable = (g.type === 'deliver' || g.type === 'deliverWood') && game.questProgress().progress >= g.count;
        if (deliverable) {
          const what = g.type === 'deliverWood' ? `${g.count} odun` : `${g.count} ${itemName(g.crop).toLowerCase()}`;
          const pick = await dialog.play([{ who: 'nine', mood: 'surprised', text: `Aa, ${what} mı getirdin? Ver bakalım evladım!` }], {
            hearts: hearts(),
            choices: [{ label: 'Buyur Nine', icon: g.type === 'deliverWood' ? ICONS.wood : cropIcon(g.type === 'deliver' ? g.crop : ''), style: 'gold' }, { label: 'Sonra', style: 'ghost' }],
          });
          if (pick === 0 && game.deliverQuest().ok) {
            refreshBasket();
            sfx.harvest();
            await dialog.play(q.outro, { hearts: hearts() });
            claimReward();
            await offerQuest();
          }
        } else {
          await dialog.play([remindLine(q)], { hearts: hearts() });
        }
      } else {
        await offerQuest();
      }
    } finally {
      nine.setTalking(false);
    }
  };

  // --- Oyun olayları ---
  game.events.on('levelUp', (e) => {
    sfx.levelUp();
    feedback('large');
    hud.toast(`Seviye ${e.level}! +1 ${ICONS.gem}`, true);
    for (const id of e.unlocked) hud.toast(`Yeni ekin açıldı: ${cropIcon(id)} ${CROP_BY_ID[id].name}`);
    const c = game.state.coop.level;
    if (e.level === COOP_UNLOCK_LEVEL && c === 0) hud.toast(`${ICONS.coop} Tavuk kümesi açıldı! Tarlanın kuzeyine bak`, true);
    else if (c > 0 && c < COOP_MAX_LEVEL && COOP_LEVELS[c].minLevel === e.level) hud.toast(`${ICONS.coop} Kümesi seviye ${c + 1}'e geliştirebilirsin`);
    player.celebrate();
    for (let k = 0; k < 4; k++) {
      fx().burst(player.position.clone().setY(2), {
        color: [0xff6b6b, 0xffc93c, 0x5aa8ff, 0x7be07c][k], count: 8, speed: 3, up: 6, size: 0.09, life: 1.2,
      });
    }
  });
  game.events.on('xp', (e) => {
    const s = toScreen(player.position.clone().setY(2.2));
    setTimeout(() => hud.floater(s.x + 30, s.y, `+${e.amount} XP`), 250);
  });
  game.events.on('questReady', (e) => {
    if (dialog.isOpen) return;
    sfx.heart();
    hud.toast(`${ICONS.gift} Görev tamam! Nane Nine'ye dön`, true);
    void e;
  });

  // --- Hedef ve eylem listesi ---
  const findTarget = (): Target => {
    const p = player.position;
    if (inside) {
      if (p.distanceTo(NINE_POS) < 2.1) return { kind: 'nine' };
      if (p.distanceTo(EXIT_POS) < 1.3) return { kind: 'exit' };
      return null;
    }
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
    TREE_SPOTS.forEach((c, i) => {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 1.9 && d < bestD) { bestD = d; best = { kind: 'tree', index: i }; }
    });
    if (best) return best;
    if (p.distanceTo(DOOR_FRONT) < 1.6) return { kind: 'door' };
    if (p.distanceTo(COOP_FRONT) < 2.0) return { kind: 'coop' };
    if (p.distanceTo(MARKET_FRONT) < 2.4) return { kind: 'market' };
    if (p.distanceTo(SHOP_FRONT) < 2.4) return { kind: 'shop' };
    return null;
  };

  const coopActions = (ph: CoopPhase): { title: string; actions: Action[] } => {
    if (ph.kind === 'unbuilt') {
      if (!game.coopUnlocked()) return { title: `Tavuk Kümesi · Seviye ${COOP_UNLOCK_LEVEL}'te açılır`, actions: [] };
      return { title: 'Tavuk Kümesi', actions: [{ id: 'coop-panel', icon: ICONS.coop, label: 'Kümesi kur', style: 'pink', run: openCoop }] };
    }
    const lvl = game.state.coop.level;
    const panel: Action = { id: 'coop-panel', icon: ICONS.coop, label: 'Kümesi geliştir', sub: lvl >= COOP_MAX_LEVEL ? 'MAKS' : `Sv ${lvl}`, style: 'pink', run: openCoop };
    if (ph.kind === 'ready') {
      return { title: '', actions: [panel, { id: 'collect', icon: ICONS.egg, label: 'Yumurtaları topla', sub: `${ph.eggs}`, style: 'gold', run: collectEggs }] };
    }
    return { title: `${ph.eggs} yumurta · ${formatDuration(ph.secondsLeft)}`, actions: [panel] };
  };

  const actionsFor = (t: Target, plotPh: PlotPhase | null, treePh: TreePhase | null, coopPh: CoopPhase): { title: string; actions: Action[] } => {
    const s = game.state;
    if (!t) return { title: '', actions: [] };
    switch (t.kind) {
      case 'market': {
        const value = Object.entries(s.basket).reduce((a, [id, n]) => a + n * itemPrice(id), 0);
        return {
          title: `Pazar · ${basketCount(s)} ürün`,
          actions: [{ id: 'sell', icon: ICONS.coin, label: 'Sat', sub: value ? `+${value}` : undefined, style: 'gold', disabled: value === 0, run: sell }],
        };
      }
      case 'coop':
        return coopActions(coopPh);
      case 'shop':
        return { title: 'Güçlendirme Dükkanı', actions: [{ id: 'shop', icon: ICONS.shop, label: 'Dükkanı aç', style: 'blue', run: openShop }] };
      case 'door':
        return { title: 'Mantar Ev', actions: [{ id: 'enter', icon: ICONS.door, label: 'Gir', style: 'pink', run: enterHouse }] };
      case 'exit':
        return { title: '', actions: [{ id: 'exit', icon: ICONS.exit, label: 'Dışarı çık', style: 'blue', run: exitHouse }] };
      case 'nine': {
        const st = s.quest.status;
        return { title: 'Nane Nine', actions: [{ id: 'talk', icon: st === 'ready' ? ICONS.gift : ICONS.talk, label: 'Konuş', style: 'gold', run: () => void talk() }] };
      }
      case 'tree': {
        if (!treePh) return { title: '', actions: [] };
        if (treePh.kind === 'stump') return { title: `Fidan büyüyor · ${formatDuration(treePh.secondsLeft)}`, actions: [] };
        return {
          title: '',
          actions: [{ id: `chop${t.index}`, icon: ICONS.axe, label: 'Kes', sub: treePh.hits ? `${treePh.hits}/${CHOP_HITS}` : undefined, style: 'gold', run: () => chop(t.index) }],
        };
      }
      case 'plot':
        break;
    }
    const i = t.index;
    const phase = plotPh;
    if (!phase) return { title: '', actions: [] };
    switch (phase.kind) {
      case 'locked': {
        const next = game.nextLockedPlot() === i;
        const cost = PLOT_UNLOCK_COSTS[i];
        const wood = PLOT_UNLOCK_WOOD[i];
        return {
          title: next ? 'Kilitli tarla · çit için odun gerekir' : 'Önce yandaki tarlayı aç',
          actions: next ? [{
            id: `unlock${i}`, icon: ICONS.unlock, label: 'Tarlayı aç', sub: `${coinChip(cost)} ${ICONS.wood}${wood}`, style: 'gold',
            disabled: s.coins < cost || s.wood < wood, run: () => unlockPlot(i),
          }] : [],
        };
      }
      case 'empty': {
        const crops = game.availableCrops().sort((a, b) => (a.id === lastCrop ? 1 : 0) - (b.id === lastCrop ? 1 : 0));
        return {
          title: '',
          actions: crops.map((c) => ({
            id: `plant-${c.id}`, icon: cropIcon(c.id), label: `${c.name} ek`, sub: coinChip(c.seedCost),
            disabled: s.coins < c.seedCost, run: () => plant(i, c.id),
          })),
        };
      }
      case 'growing': {
        const c = CROP_BY_ID[phase.cropId];
        return {
          title: `${c.name} · ${formatDuration(phase.secondsLeft)}`,
          actions: [{ id: `speed${i}`, icon: ICONS.bolt, label: 'Hızlandır', sub: gemChip(SPEED_UP_GEMS), style: 'blue', disabled: s.gems < SPEED_UP_GEMS, run: () => speedUp(i) }],
        };
      }
      case 'ripe':
        return { title: '', actions: [{ id: `harvest${i}`, icon: ICONS.harvest, label: 'Hasat', style: 'gold', run: () => harvest(i) }] };
    }
  };

  // --- Görev rehberi: ok + ilk görevlerde kısa ipucu ---
  const nearestTree = (phases: TreePhase[]) => {
    let best: THREE.Vector3 | null = null, bd = Infinity;
    phases.forEach((ph, i) => {
      if (ph.kind !== 'standing') return;
      const d = TREE_SPOTS[i].distanceTo(player.position);
      if (d < bd) { bd = d; best = TREE_SPOTS[i]; }
    });
    return best as THREE.Vector3 | null;
  };

  /**
   * Görev rehberi. dest: şu an gidilmesi gereken yer (karakterin yanındaki yön oku bunu gösterir).
   * marker: hedefin üstünde zıplayan işaret (ilk görevlerde). text: ilk görevlerde kısa ipucu.
   */
  const guide = (plotPh: PlotPhase[], treePh: TreePhase[]): { text: string; dest: THREE.Vector3 | null; marker: boolean; y: number } => {
    const s = game.state;
    const st = s.quest;
    const q = game.quest();
    const idx = st.index;
    const g = q.goal;
    const locked = st.status === 'new' && game.questLocked();
    const deliverable = st.status === 'active' && (g.type === 'deliver' || g.type === 'deliverWood') && game.questProgress().progress >= g.count;
    const needNine = (st.status === 'new' && !locked) || st.status === 'ready' || deliverable;
    if (inside) {
      if (needNine) return { text: idx === 0 && st.status === 'new' ? 'Nane Nine ile konuş' : '', dest: NINE_POS, marker: true, y: 2.5 };
      return { text: idx <= 2 && st.status === 'active' ? 'Görevi yapmak için dışarı çık' : '', dest: EXIT_POS, marker: idx < 6, y: 1.6 };
    }
    // Sepet doluysa önce pazara.
    if (basketCount(s) >= basketCapacity(s)) return { text: idx <= 3 ? 'Sepetin doldu! Pazarda sat' : '', dest: MARKET_POS, marker: true, y: 4.6 };
    if (needNine) {
      const text = idx === 0 && st.status === 'new'
        ? (isTouch ? 'Alttan sürükleyerek yürü, mantar eve gir!' : 'WASD ile yürü, mantar eve gir!')
        : idx <= 2 && (st.status === 'ready' || deliverable) ? 'Mantar eve dön, Nine seni bekliyor' : '';
      return { text, dest: DOOR_FRONT, marker: true, y: 2.6 };
    }
    if (st.status !== 'active') return { text: '', dest: null, marker: false, y: 0 };
    const ripe = plotPh.findIndex((p) => p.kind === 'ripe');
    const empty = plotPh.findIndex((p) => p.kind === 'empty');
    const plotTarget = ripe >= 0 ? PLOT_POSITIONS[ripe] : empty >= 0 ? PLOT_POSITIONS[empty] : null;
    let dest: THREE.Vector3 | null = null;
    let y = 2.4;
    switch (g.type) {
      case 'plant': dest = empty >= 0 ? PLOT_POSITIONS[empty] : null; break;
      case 'harvest': case 'deliver': dest = plotTarget; break;
      case 'earn': if (basketCount(s) > 0 && ripe < 0) { dest = MARKET_POS; y = 4.6; } else dest = plotTarget; break;
      case 'chop': case 'deliverWood': dest = nearestTree(treePh); y = 3.9; break;
      case 'unlock': {
        const n = game.nextLockedPlot();
        if (n < 0) break;
        if (s.wood < PLOT_UNLOCK_WOOD[n]) { dest = nearestTree(treePh); y = 3.9; }
        else if (s.coins >= PLOT_UNLOCK_COSTS[n]) dest = PLOT_POSITIONS[n];
        else dest = plotTarget;
        break;
      }
      case 'build': {
        const need = COOP_LEVELS[0];
        if (s.coop.level > 0) break;
        if (s.wood < need.wood) { dest = nearestTree(treePh); y = 3.9; }
        else if (s.coins < need.coins) dest = basketCount(s) > 0 && ripe < 0 ? MARKET_POS : plotTarget;
        else { dest = COOP_FRONT; y = 4.4; }
        break;
      }
      case 'collect': dest = COOP_FRONT; y = 4.4; break;
      case 'upgrade': {
        const cheapest = Math.min(...UPGRADES.map((u) => upgradeCost(u.id, s.upgrades[u.id])));
        if (s.coins >= cheapest) { dest = SHOP_POS; y = 4.6; } else dest = basketCount(s) > 0 ? MARKET_POS : plotTarget;
        break;
      }
    }
    const texts: Record<number, string> = {
      0: 'Tarlanın üstündeki butonla buğday ek',
      1: 'Olgun buğdayın üstüne git, hasat et',
      2: 'Batıdaki ağaçların yanına git, baltayla kes!',
    };
    return { text: texts[idx] ?? '', dest, marker: idx < 6, y };
  };

  if (wasReset) setTimeout(() => hud.toast('Yeni sürüm! Test için oyun sıfırdan başladı', true), 600);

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
    trees: TREE_SPOTS,
    market: MARKET_FRONT,
    shop: SHOP_FRONT,
    coop: COOP_FRONT,
    door: DOOR_FRONT,
    exit: EXIT_POS,
    ninePos: NINE_POS,
    get inside() { return inside; },
    get switching() { return switching; },
    get dialogOpen() { return dialog.isOpen; },
    get compassVisible() { return compass.group.visible; },
    get hasChoices() { return dialog.hasChoices; },
    advance: () => dialog.advance(),
    choose: (i: number) => dialog.choose(i),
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
  const tmpFollow = new THREE.Vector3();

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

  const pushOut = (obs: { x: number; z: number; r: number }[]) => {
    const p = player.position;
    for (const o of obs) {
      const dx = p.x - o.x, dz = p.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + 0.35;
      if (d < min && d > 0.0001) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
    }
  };

  const frame = () => {
    timer.update();
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.05);
    time += dt;
    const nowMs = now();
    chopCooldown = Math.max(0, chopCooldown - dt);

    input.poll();
    const inp = input.consume();
    if (inp.zoom !== 1) rig.zoom(inp.zoom);
    const frozen = hud.shopOpen || dialog.isOpen || switching || talkWalk;

    // Hareket: joystick/klavye kamera yönüne göre, yoksa otomatik yürüme (test botu).
    const { forward, right } = rig.basis();
    move.set(0, 0, 0).addScaledVector(right, input.moveX).addScaledVector(forward, input.moveY);
    if (move.lengthSq() > 0.0001 || frozen) autoWalk = null;
    if (autoWalk) {
      move.subVectors(autoWalk, player.position).setY(0);
      const d = move.length();
      if (d < 0.25) { autoWalk = null; move.set(0, 0, 0); } else move.multiplyScalar(Math.min(1, d) / d);
    }
    if (frozen) move.set(0, 0, 0);
    player.update(dt, move, moveSpeed(game.state), time);

    // Çarpışma: engellerden it, alan sınırında tut.
    const p = player.position;
    if (inside) {
      pushOut(interior.obstacles);
      const r = Math.hypot(p.x, p.z);
      if (r > ROOM_WALK_R && p.z < 4) { p.x *= ROOM_WALK_R / r; p.z *= ROOM_WALK_R / r; }
      p.x = THREE.MathUtils.clamp(p.x, -ROOM_WALK_R, ROOM_WALK_R);
      p.z = Math.min(p.z, 5.4);
      if (p.z > 4 && Math.abs(p.x) > 3.2) p.x = Math.sign(p.x) * 3.2;
    } else {
      pushOut(outsideObstacles);
      const r = Math.hypot(p.x, p.z);
      if (r > WALK_RADIUS) { p.x *= WALK_RADIUS / r; p.z *= WALK_RADIUS / r; }
    }

    // Kamerayı önce güncelle: ekrana bağlı butonlar aynı karede doğru yerde dursun.
    rig.lookAhead = inside ? 0 : window.innerWidth > window.innerHeight ? 2.4 : 0.8;
    // Konuşurken kamera oyuncu ile Nine'nin ortasına bakar.
    const follow = inside && (dialog.isOpen || talkWalk) ? tmpFollow.copy(p).lerp(NINE_POS, 0.5).setZ(Math.max(p.z, NINE_POS.z) + 0.6) : p;
    rig.update(dt, follow);
    rig.camera.updateMatrixWorld();

    const plotPh = game.state.plots.map((pl) => plotPhase(game.state, pl, nowMs));
    const treePh = game.state.trees.map((t) => treePhase(t, nowMs));
    const target = frozen ? null : findTarget();
    const coopPh = coopPhase(game.state.coop, nowMs);

    if (!inside) {
      plotPh.forEach((ph, i) => {
        plots[i].update(ph, time);
        const isTarget = target?.kind === 'plot' && target.index === i;
        plots[i].setHighlighted(isTarget, time);
        const top = PLOT_POSITIONS[i].clone().setY(ph.kind === 'ripe' ? 1.5 : 1.1);
        if (isTarget) labels.remove(`p${i}`); // eylem butonları zaten orada
        else if (ph.kind === 'ripe') labels.set(`p${i}`, top, `<div class="bubble icon-bubble">${cropIcon(ph.cropId)}</div>`, 'ripe');
        else if (ph.kind === 'growing') labels.set(`p${i}`, top, `<div class="bubble"><span class="timer-bar"><i style="width:${(ph.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
        else if (ph.kind === 'locked' && game.nextLockedPlot() === i) labels.set(`p${i}`, PLOT_POSITIONS[i].clone().setY(1.6), `<div class="bubble">${ICONS.lock}${ICONS.coin}${PLOT_UNLOCK_COSTS[i]} ${ICONS.wood}${PLOT_UNLOCK_WOOD[i]}</div>`, 'lock');
        else labels.remove(`p${i}`);
      });
      coop.setLevel(game.state.coop.level);
      coop.update(coopPh, time, dt, p);
      coop.setHighlighted(target?.kind === 'coop', time);
      const coopTop = COOP_POS.clone().setY(4.1);
      if (target?.kind === 'coop') labels.remove('coop');
      else if (coopPh.kind === 'ready') labels.set('coop', coopTop, `<div class="bubble icon-bubble">${ICONS.egg}</div>`, 'ripe');
      else if (coopPh.kind === 'producing') labels.set('coop', coopTop, `<div class="bubble">${ICONS.egg}<span class="timer-bar"><i style="width:${(coopPh.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
      else if (!game.coopUnlocked()) labels.set('coop', COOP_POS.clone().setY(2.2), `<div class="bubble">${ICONS.lock}Sv ${COOP_UNLOCK_LEVEL}</div>`, 'lock');
      else labels.set('coop', COOP_POS.clone().setY(2.2), `<div class="bubble icon-bubble">${ICONS.coop}</div>`, 'ripe');
      treePh.forEach((ph, i) => {
        trees[i].update(ph, time);
        trees[i].setHighlighted(target?.kind === 'tree' && target.index === i && ph.kind === 'standing', time);
      });
      // Mantar evin üstünde: Nine'nin seni beklediğini gösteren balon
      const st = game.state.quest;
      const waiting = (st.status === 'new' && !game.questLocked()) || st.status === 'ready';
      if (waiting && target?.kind !== 'door') {
        labels.set('house', HOUSE_POS.clone().setY(6.4), `<div class="bubble icon-bubble">${st.status === 'ready' ? ICONS.gift : ICONS.talk}</div>`, 'ripe');
      } else labels.remove('house');
    } else {
      const st = game.state.quest;
      const g = game.quest().goal;
      const deliverable = st.status === 'active' && (g.type === 'deliver' || g.type === 'deliverWood') && game.questProgress().progress >= g.count;
      if (!dialog.isOpen && ((st.status === 'new' && !game.questLocked()) || st.status === 'ready' || deliverable)) {
        labels.set('nine', NINE_POS.clone().setY(2.0), `<div class="bubble icon-bubble">${st.status === 'ready' || deliverable ? ICONS.gift : '<b class="exclaim">!</b>'}</div>`, 'ripe');
      } else labels.remove('nine');
      // Nine konuşmuyorken oyuncuyu gözüyle takip eder
      if (!dialog.isOpen) nine.lookAt(player.position.distanceTo(NINE_POS) < 5 ? player.position : NINE_POS.clone().setZ(NINE_POS.z + 3));
    }

    const ctx = actionsFor(
      target,
      target?.kind === 'plot' ? plotPh[target.index] : null,
      target?.kind === 'tree' ? treePh[target.index] : null,
      coopPh,
    );
    hud.setActions(frozen ? '' : ctx.title, frozen ? [] : ctx.actions);
    if (target) {
      let anchor: THREE.Vector3;
      switch (target.kind) {
        case 'plot': anchor = PLOT_POSITIONS[target.index].clone().setY(2.1); break;
        case 'tree': anchor = TREE_SPOTS[target.index].clone().setY(treePh[target.index].kind === 'standing' ? 3.9 : 1.4); break;
        case 'market': anchor = MARKET_POS.clone().setY(4.4); break;
        case 'shop': anchor = SHOP_POS.clone().setY(4.4); break;
        case 'coop': anchor = COOP_POS.clone().setY(3.9); break;
        case 'door': anchor = HOUSE_POS.clone().setZ(HOUSE_POS.z + 2.4).setY(3.0); break;
        case 'exit': anchor = EXIT_POS.clone().setY(1.8); break;
        case 'nine': anchor = NINE_POS.clone().setY(2.2); break;
      }
      const a = toScreen(anchor);
      hud.placeActions(a.x, a.y);
    }
    if (inp.action) {
      if (dialog.isOpen) {
        if (dialog.hasChoices) dialog.choose(0);
        else dialog.advance();
      } else if (!frozen) hud.runPrimary();
    }

    const gd = frozen ? { text: '', dest: null, marker: false, y: 0 } : guide(plotPh, treePh);
    hud.hint(gd.text);
    const destDist = gd.dest ? Math.hypot(gd.dest.x - p.x, gd.dest.z - p.z) : 0;
    if (gd.dest && gd.marker && gd.y > 0 && !(target && destDist < 2.2)) {
      labels.set('arrow', tmpArrow.copy(gd.dest).setY(gd.y), `<div class="arrow-ic">${ICONS.pointer}</div>`, 'arrow');
    } else labels.remove('arrow');
    // Karakterin yanındaki yön oku: yeni oyuncu tüm yerleri öğrenene kadar.
    if (compass.group.parent !== activeScene()) activeScene().add(compass.group);
    compass.update(dt, time, p, gd.dest, !game.knowsAllPlaces() && !frozen && destDist > (inside ? 1.6 : 2.6));

    // Işık oyuncuyu takip eder (gölge haritası küçük kalır).
    if (!inside) {
      sun.position.set(p.x + 9, 18, p.z + 7);
      sun.target.position.set(p.x, 0, p.z);
    }

    updateTweens(dt);
    particlesOut.update(dt);
    particlesIn.update(dt);
    if (inside) interior.update(time, dt);
    else {
      env.update(time, dt);
      house.update(time, dt);
    }
    hud.update();
    renderer.render(activeScene(), rig.camera);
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

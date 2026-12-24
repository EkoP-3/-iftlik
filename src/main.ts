import './ui/styles.css';
import * as THREE from 'three';
import { surfUniforms, timeUniform } from './render/surfaces';
import { setOutlineResolution } from './render/outline';
import { cycleQuality, qualityTier, TIER_NAMES, TIER_RATIO, watchQuality } from './render/quality';
import { BUILD_ID, RESET_ON_UPDATE } from './config';
import { clearSave, clockOffsetFor, getSlot, loadState, resetIfNewBuild, saveState, setSlot, type Slot } from './core/save';
import { harvestStep, isMuted, resumeAudio, setMuted, sfx, unlockAudio } from './core/sfx';
import { formatDuration, getOffset, now, setOffset, skipTime } from './core/time';
import { numLoc } from './core/tr';
import { activeTweenCount, ease, tween, updateTweens } from './core/tween';
import { COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL, COWS, DAIRY_UNLOCK_LEVEL } from './data/animals';
import { CROP_BY_ID } from './data/crops';
import { FACTORIES, FACTORY_BY_ID, RECIPE_BY_ID, recipeFor, type FactoryId } from './data/factories';
import { HEART_LEVEL, ROOT_MAX, ROOTS_DEF } from './data/heart';
import { levelUnlocks } from './data/levels';
import { GUEST_BY_ID } from './data/guests';
import { BOARD_UNLOCK_LEVEL, DAILY_ORDER_GOAL } from './data/orders';
import { CHAPTERS, chapterStartingAt, type ChapterDef } from './data/chapters';
import { ALBUM_ITEM, SET_BY_ID } from './data/collections';
import { TRADER_LOOK, TRADER_NAME } from './data/daily';
import { BADGES, masteryPerks } from './data/mastery';
import * as meta from './game/meta';
import * as friends from './game/friends';
import { FRIEND_IDS, FRIENDS, HELP, heartRewardText, heartScene, isFriend, tasteOf, type FriendId, type Taste } from './data/friends';
import * as admin from './game/admin';
import { giverName } from './data/names';
import {
  dative, durationWords, isDeliver, itemLabel, rewardWords, STORY_QUESTS, type Line, type QuestDef, type Reward,
} from './data/quests';
import type { Mood } from './data/quests';
import { HATS } from './data/seasons';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_LEVELS, PLOT_UNLOCK_WOOD, UPGRADE_BY_ID } from './data/upgrades';
import { Game, SPEED_UP_GEMS, type FailReason, type GiverId } from './game/game';
import {
  basketCapacity, basketCount, cheapestUpgrade, CHOP_HITS, coopPhase, cowPhase, dayKey, factorySlots, factoryStatus, harvestYield, herdMultiplier, itemName, moveSpeed, plotPhase, seasonDef, secondsToNextDay, seedCost, sellPrice, treePhase, upgradeLevelNeed,
  type CoopPhase, type CowPhase, type PlotPhase, type TreePhase,
} from './game/rules';
import { G, vcMesh } from './render/build';
import { Particles } from './render/particles';
import { toon } from './render/toon';
import { addDaylight } from './render/daylight';
import { watchPeek } from './render/peek';
import { installPortraits, portraitCache } from './render/portrait';
import { installStage } from './render/stage';
import { Dialog, portraitState, type Choice } from './ui/dialog';
import { capFirst, dayPart, voiceOf } from './data/voices';
import { wearableOf, type Wearable } from './data/wearables';
import { Hud, type Action } from './ui/hud';
import { chooseSlot } from './ui/start';
import { itemIcon, type BookTab } from './ui/book';
import { cropIcon, ICONS } from './ui/icons';
import { Input } from './ui/input';
import { WorldLabels } from './ui/labels';
import { CameraRig, type RoomFrame } from './world/camera';
import { Compass } from './world/compass';
import { CoopView } from './world/coop';
import { Critter } from './world/critter';
import { cropFruitColor } from './world/crops3d';
import { BASEMENT_ENTRY, BASEMENT_EXIT, BASEMENT_WALK_R, buildBasement, buildTrapdoor, HEART_FRONT, HEART_POS, TRAPDOOR_POS } from './world/basement';
import { AISLE, buildDairy, COW_FRONT, COW_SPOTS, DAIRY_ENTRY, DAIRY_EXIT } from './world/dairy';
import { BoardView, type NoteState } from './world/board';
import { buildEnvironment, flowerField } from './world/environment';
import { buildAmbient } from './world/ambient';
import { buildFestivalTent } from './world/festival';
import { setSeasonLook, Weather } from './world/season';
import { buildInterior, EXIT_POS, INTERIOR_ENTRY, NINE_POS, ROOM_WALK_R, TALK_SPOT } from './world/interior';
import {
  BARN_POS, BOARD_FRONT, BOARD_POS, BRIDGE_FRONT, clampWalk, groundAt, COOP_FRONT, COOP_POS, DAIRY_FRONT, DOOR_FRONT, FACTORY_POS, factoryFront,
  FARM_PLOT_COUNT, FEST_FRONT, FEST_POS, HOUSE_POS, MARKET_FRONT, MARKET_POS, PLOT_POSITIONS, SHOP_FRONT, SHOP_POS, SPAWN, TRADER_POS, TREE_SPOTS,
  VALLEY_FIELD_BOUNDS,
} from './world/layout';
import { FactoryView } from './world/factories';
import { ValleyView } from './world/valley';
import { loadModels, modelGeo, modelNames } from './render/models';
import { buildMushroomHouse } from './world/mushroomHouse';
import { Player } from './world/player';
import { PlotView } from './world/plots';
import { TreeView } from './world/trees';

/** Oyuncunun bulunduğu sahne. */
type Where = 'out' | 'house' | 'dairy' | 'basement';

type Target =
  | { kind: 'plot'; index: number }
  | { kind: 'tree'; index: number }
  | { kind: 'cow'; index: number }
  | { kind: 'guest'; id: string }
  | { kind: 'factory'; id: FactoryId }
  | { kind: 'market' | 'shop' | 'coop' | 'door' | 'exit' | 'nine' | 'dairy' | 'dexit' | 'board' | 'trapdoor' | 'heart' | 'bexit' | 'bridge' | 'trader' | 'tent' }
  | null;

/** Konuşan figür: Nine ya da bir misafir. */
interface Npc {
  lookAt(p: THREE.Vector3): void;
  setWorn(items: readonly Wearable[]): void;
  setTalking(on: boolean): void;
  emote(mood: Mood): void;
}

/** sow: rehber boş tarlaya bu ekini ektirmek istiyor (ekim düğmelerinde öne geçer). */
interface Guide { text: string; dest: THREE.Vector3 | null; marker: boolean; y: number; sow?: string }
/** Görev hedefinin yeri ve sahnesi. */
interface Route { dest: THREE.Vector3 | null; y: number; in: Where; tip?: string; sow?: string }
const NO_GUIDE: Guide = { text: '', dest: null, marker: false, y: 0 };
/** Yeni bir yeri ya da işi ilk kez tanıtan görev türleri. */
const OPENS = new Set<QuestDef['goal']['type']>(['unlock', 'build', 'cows', 'offer', 'workshop', 'craft', 'orders']);

const FAIL_TEXT: Record<FailReason, string> = {
  no_coins: 'Yeterli altının yok',
  no_gems: 'Yeterli elmasın yok',
  basket_full: 'Sepetin dolu! Önce pazarda sat',
  locked: 'Bu henüz kilitli',
  not_ready: 'Henüz hazır değil',
  busy: 'Burada yer yok, biraz bekle',
  max_level: 'En yüksek seviyede',
  empty: 'Burada bir şey kalmamış',
  not_enough: 'Gerekenler sepetinde yok',
  no_wood: 'Yeterli odunun yok, ağaç kes',
  need_level: 'Biraz daha seviye atlaman gerek',
};

const coinChip = (n: number) => `${ICONS.coin}${n}`;
const gemChip = (n: number) => `${ICONS.gem}${n}`;
const nameOf = (g: GiverId) => giverName(g);

async function boot(): Promise<void> {
  try {
    await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* yazı tipi yüklenemezse sistem yazı tipi kullanılır */ }

  const params = new URLSearchParams(location.search);
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui')!;
  // Yeni sürümde yalnızca test kaydı sıfırlanır; "Oyunum" hiç silinmez.
  const testReset = RESET_ON_UPDATE && resetIfNewBuild(BUILD_ID);
  const forced = params.get('slot');
  const curtain = document.getElementById('boot')!;
  curtain.hidden = !forced;
  const pick = forced === 'main' || forced === 'test' ? { slot: forced as Slot, fresh: false } : await chooseSlot(uiRoot, testReset);
  setSlot(pick.slot);
  curtain.hidden = false;
  /**
   * Test araçları (admin paneli, "Yarına atla", FPS göstergesi, ?reset) yalnız Test kaydında vardır;
   * "Oyunum"da hiçbir yoldan açılmaz.
   */
  const testSlot = pick.slot === 'test';
  if (testSlot && (params.has('reset') || pick.fresh)) clearSave();
  const wasReset = pick.slot === 'test' && testReset;
  const debug = testSlot && params.has('debug');
  if (testSlot) uiRoot.insertAdjacentHTML('beforeend', '<div class="slot-tag">TEST</div>');

  const labelLayer = document.createElement('div');
  const hudRoot = document.createElement('div');
  uiRoot.append(labelLayer, hudRoot);

  const loaded = loadState(now());
  if (!testSlot) admin.clearOverrides(loaded); // eskiden asıl kayıtta da admin vardı: zorlanmış mevsim vb. takılı kalmasın
  // İleri sarılmış oyun saati kayıtla gelir: oyundan çıkıp girince bekleme süreleri geri gitmez.
  setOffset(clockOffsetFor(loaded, Date.now()));
  const game = new Game(loaded);
  // Mevsim: dünya kurulmadan önce renkler seçilir (çim, yaprak, çiçek, gökyüzü).
  const season = seasonDef(game.state, now());
  setSeasonLook(season);
  document.body.style.background = `linear-gradient(${season.sky[0]} 0%, ${season.sky[1]} 70%)`;
  const noPopups = params.has('nopop');
  /** Yerel saat (0–24); ?saat= ile denenebilir. */
  const localHour = () => (params.has('saat') ? Number(params.get('saat')) : new Date(now()).getHours());

  await loadModels();
  // Dünya kurulurken ana iş parçacığı doludur: perde önce ekrana çizilsin.
  await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  // --- Görüntü ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // 2x ekranda 2 kat çözünürlük = 4 kat piksel; sınırı kalite kademesi belirler (render/quality.ts).
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, TIER_RATIO[qualityTier()]));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  installStage(renderer);
  installPortraits(renderer);

  // Dış dünya
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(season.fog, 38, 85);
  const weather = season.fall ? new Weather(season.fall) : null;
  if (weather) scene.add(weather.points);
  const sun = addDaylight(scene, season.id);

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
  const board = new BoardView();
  board.setUnlocked(game.boardUnlocked());
  scene.add(board.group);
  // Arka Vadi, köprü ve atölyeler
  const valley = new ValleyView();
  valley.setOpen(game.bridgeOpen());
  scene.add(valley.group);
  const workshops = Object.fromEntries(FACTORIES.map((d) => {
    const v = new FactoryView(d.id, d.name, `${d.name} · Sv ${d.level}`);
    v.setBuilt(game.state.factories[d.id].built);
    scene.add(v.root);
    return [d.id, v];
  })) as Record<FactoryId, FactoryView>;
  // Festival çadırı (festival günlerinde) ve gezgin tüccar Çıngıl
  const tent = buildFestivalTent(season.festival.colors);
  tent.group.visible = false;
  scene.add(tent.group);
  const trader = new Critter(TRADER_LOOK);
  trader.root.position.copy(TRADER_POS);
  trader.root.visible = false;
  scene.add(trader.root);
  const outsideObstacles = [
    ...env.obstacles, ...house.obstacles, ...coop.obstacles, ...valley.obstacles, ...FACTORIES.flatMap((d) => workshops[d.id].obstacles),
    { x: BOARD_POS.x - 0.8, z: BOARD_POS.z, r: 0.7 }, { x: BOARD_POS.x + 0.8, z: BOARD_POS.z, r: 0.7 },
    ...TREE_SPOTS.map((p) => ({ x: p.x, z: p.z, r: 0.55 })),
  ];

  // Çevre canlılığı: kuş, kelebek, böcek, balık, toz, yaprak. Ekin, çimen ve çiçek oyuncudan yana eğilir.
  const ambient = buildAmbient({
    flowers: flowerField(),
    perches: env.perches,
    obstacles: outsideObstacles,
    treeUp: (i) => treePhase(game.state, game.state.trees[i], now()).kind === 'standing',
    hour: params.has('saat') ? localHour : undefined,
    onSound: (kind, at) => {
      const near = 1 - Math.hypot(at.x - player.position.x, at.z - player.position.z) / 16;
      if (near > 0) sfx[kind](near);
    },
  });
  scene.add(ambient.group);

  // İç mekânlar: mantar ev (Nane Nine) ve mandıra (inekler)
  const interior = buildInterior();
  const nine = interior.nine;
  nine.setWorn(game.state.worn.nine ?? []);
  // Konuşma portreleri: kimin ne giydiği ve oyuncunun şapkası oyun durumundan okunur.
  portraitState.worn = (who) => game.state.worn[who] ?? [];
  portraitState.hat = () => game.state.hat;
  const trapdoor = buildTrapdoor();
  trapdoor.root.visible = game.heartUnlocked();
  trapdoor.setOpen(game.state.heart.visited);
  interior.scene.add(trapdoor.root);
  const basement = buildBasement();
  basement.setRoots(game.state.heart.roots, game.bridgeOpen());
  const dairy = buildDairy();
  dairy.cows.forEach((c, i) => c.setOwned(i < game.state.dairy.cows.length));

  const player = new Player();
  player.setHat(game.state.hat);
  player.position.copy(SPAWN);
  player.facing = Math.PI; // eve (kuzeye) bakar
  player.root.rotation.y = Math.PI;
  scene.add(player.root);
  // Bina ya da ağaç oyuncunun önünü kapatınca noktalı açıklık belirir.
  watchPeek(scene, player.position, () => (talking ? npcPos(talking) : null));

  const rig = new CameraRig(window.innerWidth / window.innerHeight);
  // Hareket azaltma tercihi olanlarda kamera sarsıntısı kapalı.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) rig.shakeStrength = 0;
  const particlesOut = new Particles(scene);
  const compass = new Compass();
  const particlesIn = new Particles(interior.scene);
  const particlesDairy = new Particles(dairy.scene);
  const particlesCellar = new Particles(basement.scene);

  let where: Where = 'out';
  let switching = false;
  let outsideZoom = rig.distance;
  /** Odaların kadrajı: dik telefonda iki yandaki inekler, isim tahtaları, köşedeki kişiler de görünür. */
  const ROOM_FRAME: Record<Exclude<Where, 'out'>, RoomFrame> = {
    house: { half: 4.9, walk: ROOM_WALK_R, mid: -0.8, near: 14.5 },
    dairy: { half: 6, walk: AISLE.maxX, mid: -0.8, near: 14.5, far: 24.5 },
    basement: { half: 5, walk: BASEMENT_WALK_R, mid: -0.6, near: 13 },
  };
  const sceneOf = (w: Where) => (w === 'house' ? interior.scene : w === 'dairy' ? dairy.scene : w === 'basement' ? basement.scene : scene);
  const fxOf = (w: Where) => (w === 'house' ? particlesIn : w === 'dairy' ? particlesDairy : w === 'basement' ? particlesCellar : particlesOut);
  const fx = () => fxOf(where);
  const activeScene = () => sceneOf(where);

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
    player.setBasket(items);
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
    const cost = seedCost(game.state, cropId);
    const r = game.plant(i, cropId);
    if (!r.ok) return fail(r.reason);
    lastCrop = cropId;
    player.doAction();
    plots[i].plantFx();
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.4), { color: 0x9b6a43, count: 10, speed: 2.2, up: 2.5 });
    sfx.plant();
    feedback('small');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1));
    hud.floater(s.x, s.y, cost ? `-${cost} ${ICONS.coin}` : 'Nine\'den tohum');
  };

  /** Sepet dolu uyarısı oturumda bir kez; sıradaki Büyük Sepet kademesi seviyeyle açıldıysa dükkânı hatırlatır. */
  let toldFull = false;
  const biggerBasketReady = () => {
    const lvl = game.state.upgrades.basket;
    const need = upgradeLevelNeed('basket', lvl);
    return need !== null && need <= game.state.level;
  };
  const harvest = (i: number) => {
    const r = game.harvest(i);
    if (!r.ok) return fail(r.reason);
    player.doAction();
    plots[i].harvestFx(r.left > 0);
    const c = cropFruitColor(r.cropId);
    particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.6), { color: c, count: 8, speed: 2, up: 4, size: 0.1 });
    flyItems(PLOT_POSITIONS[i], basketWorld, Array(Math.min(r.amount, 6)).fill(c), () => {
      refreshBasket();
      player.bounceBasket();
    });
    sfx.harvest(harvestStep(performance.now())); // art arda tarlalarda perde yükselir
    feedback('medium');
    const s = toScreen(PLOT_POSITIONS[i].clone().setY(1.4));
    hud.floater(s.x, s.y, `+${r.amount} ${cropIcon(r.cropId)}`);
    if (r.left > 0) {
      hud.shakeBasket();
      const tip = !toldFull && biggerBasketReady() ? ' · Dükkânda <b>Büyük Sepet</b> var' : '';
      toldFull = true;
      hud.toast(`Sepet doldu! Tarlada ${r.left} ${cropIcon(r.cropId)} kaldı, satıp geri gel${tip}`);
    }
  };

  /** Satış görseli: ürünler oyuncudan tezgâha uçar, altın çıkar. */
  const sellFx = (colors: number[], coins: number) => {
    refreshBasket();
    player.doAction();
    const stall = MARKET_POS.clone().setY(1.4);
    flyItems(player.position.clone().setY(1), () => stall, colors.slice(0, 10), () => {
      sfx.coin();
      feedback('medium');
      particlesOut.burst(stall, { color: 0xffc93c, count: 14, speed: 3, up: 4, size: 0.12 });
      const s = toScreen(stall.clone().setY(2.6));
      hud.floater(s.x, s.y, `+${coins} ${ICONS.coin}`);
    });
  };
  const sell = () => {
    const keep = game.promised();
    const colors = Object.entries(game.state.basket).flatMap(([id, n]) => Array(Math.max(0, Math.min(n - (keep[id] ?? 0), 4))).fill(cropFruitColor(id)));
    const r = game.sellSurplus();
    if (!r.ok) {
      sfx.error();
      return hud.toast(basketCount(game.state) ? 'Hepsi ricalara ayrıldı. Yine de satmak için <b>Seç</b>' : 'Satacak ürün yok');
    }
    sellFx(colors, r.coins);
  };
  const sellOne = (id: string, n?: number) => {
    const r = game.sellItem(id, n);
    if (!r.ok) return fail(r.reason);
    sellFx(Array(Math.min(r.amount, 6)).fill(cropFruitColor(id)), r.coins);
  };
  const openBag = () => {
    sfx.tap();
    hud.openBag({ sell: sellOne, sellAll: sell, shop: () => { hud.closeShop(); openShop(); } });
  };
  hud.onBag = openBag;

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

  // --- Sipariş panosu ---
  const boardTop = () => BOARD_POS.clone().setY(2.2).setZ(BOARD_POS.z + 0.3);
  const deliverOrder = (slot: number) => {
    const r = game.deliverOrder(slot);
    if (!r.ok) return fail(r.reason);
    const o = r.order;
    refreshBasket();
    player.faceTo(BOARD_POS);
    player.doAction();
    board.deliverFx();
    const colors = Object.entries(o.items).flatMap(([id, n]) => Array(Math.min(n, 4)).fill(id === 'wood' ? 0xd9a066 : cropFruitColor(id)));
    flyItems(player.position.clone().setY(1), boardTop, colors.slice(0, 10));
    sfx.coin();
    feedback('medium');
    hud.bumpOrder(slot);
    particlesOut.burst(boardTop(), { color: 0xffc93c, count: 14, speed: 3, up: 4, size: 0.11 });
    const sp = toScreen(boardTop().setY(3));
    hud.floater(sp.x, sp.y, `+${o.coins} ${ICONS.coin}${o.gems ? ` +${o.gems} ${ICONS.gem}` : ''}`);
    hud.flyToPill('coins', sp.x, sp.y, Math.min(6, Math.ceil(o.coins / 25)));
    if (o.gems) hud.flyToPill('gems', sp.x, sp.y, o.gems);
    const done = game.state.board.done;
    if (r.chest) {
      setTimeout(() => {
        sfx.levelUp();
        feedback('large');
        player.celebrate();
        for (let k = 0; k < 4; k++) particlesOut.burst(boardTop(), { color: [0xff8fa3, 0xffc93c, 0x9be7ff, 0x7be07c][k], count: 10, speed: 3.5, up: 5, size: 0.11, life: 1.3 });
        hud.toast(`${ICONS.chest} <b>Günün sandığı!</b> +${r.chest!.coins} ${ICONS.coin} +${r.chest!.gems} ${ICONS.gem}`, true);
        hud.flyToPill('gems', sp.x, sp.y, r.chest!.gems ?? 0);
      }, 500);
    } else if (done < DAILY_ORDER_GOAL) {
      hud.toast(`Sipariş teslim edildi! Sandığa ${DAILY_ORDER_GOAL - done} kaldı`);
    } else hud.toast('Sipariş teslim edildi!');
  };
  const discardOrder = (slot: number) => {
    const r = game.discardOrder(slot);
    if (!r.ok) return fail(r.reason);
    sfx.tap();
    hud.toast('Sipariş değişti, yenisi birazdan gelir');
  };
  const openBoard = () => {
    if (!game.boardUnlocked()) return fail('locked');
    sfx.tap();
    game.learn('board');
    hud.openBoard(deliverOrder, discardOrder);
  };

  // --- Mandıra: inek al, süt sağ ---
  /** İneğin başının üstü (koridora yakın, dar ekranda da görünsün). */
  const cowTop = (i: number, y = 2.35) => new THREE.Vector3(COW_SPOTS[i].side * 3.2, y, COW_SPOTS[i].z);

  const buyCow = () => {
    const r = game.buyCow();
    if (!r.ok) return fail(r.reason);
    const i = r.index;
    dairy.cows[i].setOwned(true, true);
    player.faceTo(dairy.cows[i].root.position);
    sfx.buy();
    setTimeout(() => sfx.moo(), 380);
    feedback('large');
    player.celebrate();
    for (let k = 0; k < 4; k++) {
      particlesDairy.burst(cowTop(i, 1.4), { color: [0xff8fa3, 0xffc93c, 0xffffff, 0x9be7ff][k], count: 10, speed: 3, up: 5, size: 0.1, life: 1.3 });
    }
    const s = toScreen(cowTop(i, 1.8));
    hud.floater(s.x, s.y, `-${COWS[i].price} ${ICONS.coin}`);
    hud.toast(`${ICONS.cow} <b>${COWS[i].name}</b> mandıraya geldi!`, true);
  };

  const milkCow = (i: number) => {
    const r = game.collectMilk(i);
    if (!r.ok) return fail(r.reason);
    const cv = dairy.cows[i];
    player.faceTo(cv.root.position);
    player.doAction();
    cv.milkFx();
    sfx.squirt();
    setTimeout(() => sfx.moo(), 260);
    const from = cv.udderWorld();
    particlesDairy.burst(from, { color: 0xffffff, count: 10, speed: 1.8, up: 3, size: 0.07, life: 0.9 });
    flyItems(from, basketWorld, Array(Math.min(r.amount, 6)).fill(0xf4fbff), () => {
      sfx.harvest();
      refreshBasket();
      player.bounceBasket();
    });
    feedback('medium');
    const sp = toScreen(cowTop(i, 1.6));
    hud.floater(sp.x, sp.y, `+${r.amount} ${ICONS.milk}`);
    if (r.left > 0) hud.toast(`Sepetin doldu! ${r.left} ${ICONS.milk} bekliyor`);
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

  // --- Sahne geçişleri: mantar ev, mandıra ---
  let autoWalk: THREE.Vector3 | null = null;
  const switchScene = (to: Where, pos: THREE.Vector3, facing: number) => {
    switching = true;
    sfx.door();
    hud.setActions('', []);
    return hud.fade(() => {
      if (where === 'out') outsideZoom = rig.distance;
      where = to;
      labels.clear();
      sceneOf(to).add(player.root);
      player.position.copy(pos);
      player.velocity.set(0, 0, 0);
      player.facing = facing;
      player.root.rotation.y = facing;
      if (to === 'out') rig.distance = outsideZoom;
      rig.frameRoom(to === 'out' ? null : ROOM_FRAME[to]);
      rig.snap();
      autoWalk = null;
      // Mantar evde (ve bodrumda) Nine zaten yakında: sol üstteki görev kartları gizlenir.
      hud.setQuestsVisible(to !== 'house' && to !== 'basement');
    }).then(() => {
      switching = false;
      if (to === 'out' && bridgeReveal) revealBridge();
    });
  };

  const enterHouse = () => {
    if (switching || where !== 'out') return;
    game.learn('house');
    house.openDoor();
    player.faceTo(HOUSE_POS);
    void switchScene('house', INTERIOR_ENTRY, Math.PI);
  };
  const exitHouse = () => {
    if (switching || where !== 'house') return;
    void switchScene('out', DOOR_FRONT.clone().setZ(DOOR_FRONT.z + 0.4), 0);
  };
  const enterDairy = () => {
    if (switching || where !== 'out') return;
    if (!game.dairyUnlocked()) return fail('locked');
    game.learn('dairy');
    player.faceTo(BARN_POS);
    void switchScene('dairy', DAIRY_ENTRY, Math.PI).then(() => { if (game.state.dairy.cows.length) sfx.moo(); });
  };
  const exitDairy = () => {
    if (switching || where !== 'dairy') return;
    void switchScene('out', DAIRY_FRONT.clone().setZ(DAIRY_FRONT.z + 0.4), 0);
  };
  const enterBasement = () => {
    if (switching || where !== 'house') return;
    if (!game.heartUnlocked()) return fail('locked');
    player.faceTo(TRAPDOOR_POS);
    trapdoor.setOpen(true, true);
    const first = !game.state.heart.visited;
    game.visitHeart();
    void switchScene('basement', BASEMENT_ENTRY, Math.PI).then(async () => {
      sfx.heart();
      basement.pulse();
      if (!first) return;
      // İlk iniş: Nine merdivenin başından seslenir.
      await dialog.play([
        { who: 'nine', mood: 'surprised', text: 'Yavaş in evladım, basamaklar kaygan! … Duyuyor musun? İşte o kalp!' },
        { who: 'you', text: 'Nine, kökler ışıldıyor!' },
        { who: 'nine', mood: 'happy', text: 'Kalp, ona getirdiğin ürünlerle güçlenir. İstediklerini tek tek bırakabilirsin, acele yok.' },
        { who: 'nine', mood: 'love', text: 'Benim verdiğim kalpleri de ikram edebilirsin. Aramızdaki sevgi azalmaz, merak etme.' },
      ], dlgOpts('nine'));
    });
  };
  const exitBasement = () => {
    if (switching || where !== 'basement') return;
    void switchScene('house', TRAPDOOR_POS.clone().add(new THREE.Vector3(-1.4, 0, 0.5)), 0);
  };

  // --- Köprü: kalp uyanınca onarılır (dışarı çıkınca gösterilir) ---
  let bridgeReveal = false;
  const revealBridge = () => {
    bridgeReveal = false;
    valley.setOpen(true, true);
    const mid = new THREE.Vector3(BRIDGE_FRONT.x, 1, BRIDGE_FRONT.z - 3);
    sfx.levelUp();
    feedback('large');
    for (let k = 0; k < 4; k++) particlesOut.burst(mid, { color: [0xff8fa3, 0x8fd16a, 0xffc93c, 0xffffff][k], count: 12, speed: 3.5, up: 5, size: 0.12, life: 1.5 });
    hud.toast(`${ICONS.root} <b>Köprü onarıldı!</b> Kuzeydeki Arka Vadi'ye geçebilirsin`, true);
  };

  // --- Adanın Kalbi: ikram ---
  const heartTop = () => HEART_POS.clone().setY(2.0);
  const offerItem = (key: string, id: string, all = false) => {
    const r = all ? game.offerAll(key) : game.offer(key, id);
    if (!r.ok) return fail(r.reason);
    refreshBasket();
    player.faceTo(HEART_POS);
    player.doAction();
    if (id !== 'heart' && id !== 'wood') {
      flyItems(player.position.clone().setY(1), heartTop, Array(Math.min(r.amount, 6)).fill(cropFruitColor(id)));
    }
    if (!r.done) {
      sfx.heart();
      basement.pulse();
      particlesCellar.burst(heartTop(), { color: 0xff8fa3, count: 8, speed: 1.6, up: 3, size: 0.09, life: 1.1 });
    }
  };
  const openHeart = () => {
    if (!game.heartUnlocked()) return fail('locked');
    sfx.tap();
    game.visitHeart();
    hud.openHeart({ offer: (k, id) => offerItem(k, id), offerAll: (k) => offerItem(k, '', true) });
  };

  // --- Atölyeler ---
  const workshopTop = (id: FactoryId) => FACTORY_POS[id].clone().setY(3.4);
  const buildWorkshop = (id: FactoryId) => {
    const r = game.buildFactory(id);
    if (!r.ok) return fail(r.reason);
    // Panel kapanır: bina gözünün önünde yükselsin.
    hud.closeShop();
    const d = FACTORY_BY_ID[id];
    workshops[id].setBuilt(true, true);
    sfx.levelUp();
    feedback('large');
    player.celebrate();
    for (let k = 0; k < 4; k++) particlesOut.burst(workshopTop(id), { color: [0xff8fa3, 0xffc93c, 0xffffff, 0x7be07c][k], count: 10, speed: 3.5, up: 5, size: 0.11, life: 1.3 });
    const sp = toScreen(workshopTop(id));
    hud.floater(sp.x, sp.y, `-${d.coins} ${ICONS.coin} -${d.wood} ${ICONS.wood}`);
    hud.toast(`${cropIcon(id)} <b>${d.name} kuruldu!</b> Tarif seç, üretime başla`, true);
  };
  const startCraft = (id: FactoryId, recipe: string) => {
    const r = game.startCraft(id, recipe);
    if (!r.ok) return fail(r.reason);
    const rc = RECIPE_BY_ID[recipe];
    refreshBasket();
    player.faceTo(FACTORY_POS[id]);
    player.doAction();
    const colors = Object.entries(rc.inputs).flatMap(([k, n]) => Array(Math.min(n, 3)).fill(cropFruitColor(k)));
    flyItems(player.position.clone().setY(1), () => workshopTop(id), colors, () => workshops[id].bump());
    sfx.plant();
    feedback('small');
  };
  const collectWorkshop = (id: FactoryId) => {
    const r = game.collectFactory(id);
    if (!r.ok) return fail(r.reason);
    player.faceTo(FACTORY_POS[id]);
    player.doAction();
    workshops[id].bump();
    const colors = Object.entries(r.items).flatMap(([k, n]) => Array(Math.min(n, 4)).fill(cropFruitColor(k)));
    flyItems(workshopTop(id), basketWorld, colors, () => {
      sfx.harvest();
      refreshBasket();
      player.bounceBasket();
    });
    feedback('medium');
    const sp = toScreen(workshopTop(id).setY(4));
    hud.floater(sp.x, sp.y, Object.entries(r.items).map(([k, n]) => `+${n} ${cropIcon(k)}`).join(' '));
    if (r.left > 0) hud.toast(`Sepetin doldu! ${r.left} ürün atölyede bekliyor`);
  };
  const openWorkshop = (id: FactoryId) => {
    sfx.tap();
    hud.openWorkshop(id, { build: () => buildWorkshop(id), start: (rc) => startCraft(id, rc), collect: () => collectWorkshop(id) });
  };

  // --- Misafirler (5. bölüm): seviye 26'dan sonra her 2 seviyede biri gelir ---
  const critters = new Map<string, Critter>();
  const guestHome = (id: string): Where => GUEST_BY_ID[id].where === 'house' ? 'house' : 'out';
  const guestPos = (id: string) => new THREE.Vector3(GUEST_BY_ID[id].pos[0], 0, GUEST_BY_ID[id].pos[1]);
  /** Misafirin boşta baktığı yön: hafifçe odanın / meydanın ortasına dönük, kameraya yakın. */
  const guestRestFacing = (id: string) => Math.atan2(-GUEST_BY_ID[id].pos[0] * 0.25, 3);
  const spawnGuest = (id: string, animate: boolean) => {
    if (critters.has(id)) return;
    const d = GUEST_BY_ID[id];
    if (!d) return;
    const c = new Critter(d.look);
    c.root.position.set(d.pos[0], d.y ?? 0, d.pos[1]);
    c.setFacing(guestRestFacing(id));
    sceneOf(guestHome(id)).add(c.root);
    if (d.where === 'out') outsideObstacles.push({ x: d.pos[0], z: d.pos[1], r: 0.55 });
    c.setWorn(game.state.worn[id] ?? []);
    if (animate) c.popIn();
    critters.set(id, c);
  };
  for (const id of game.arrivedGuests()) spawnGuest(id, false);

  const giverHome = (g: GiverId): Where => (g === 'nine' ? 'house' : guestHome(g));
  const npcOf = (g: string): Npc | undefined => (g === 'nine' ? nine : critters.get(g));
  const npcPos = (g: GiverId) => (g === 'nine' ? NINE_POS.clone() : guestPos(g));
  const npcTop = (g: GiverId) => {
    if (g === 'nine') return 1.7;
    const c = critters.get(g);
    return (GUEST_BY_ID[g].y ?? 0) + (c ? c.height : 1.2);
  };
  const npcHead = (g: GiverId) => npcPos(g).setY(npcTop(g));
  /**
   * Konuşurken oyuncunun durduğu yer: hep figürün yanı (kameranın tarafında dursa figürü örterdi).
   * Yakın yan doluysa öbür yan, ikisi de doluysa oyuncunun geldiği yön.
   */
  const talkSpot = (g: GiverId) => {
    if (g === 'nine') return TALK_SPOT.clone();
    const gp = guestPos(g), near = player.position.x < gp.x ? -1 : 1;
    const walls = guestHome(g) === 'house' ? interior.obstacles : outsideObstacles;
    for (const side of [near, -near]) {
      const spot = gp.clone().add(new THREE.Vector3(side * 1.5, 0, 0.35));
      if (walls.every((o) => Math.hypot(spot.x - o.x, spot.z - o.z) >= o.r + 0.35)) return spot;
    }
    const dir = player.position.clone().sub(gp).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    return gp.add(dir.normalize().multiplyScalar(1.3));
  };

  // --- Konuşmalar ve görevler (Nane Nine + misafirler) ---
  let talking: GiverId | null = null;
  /** Konuşma kutusu karakterleri örtmesin diye kameranın aşağı kayması (dünya birimi). */
  let talkShift = 0;
  /** Sıradaki cırcır böceğine kalan saniye. */
  let cricketIn = 4;
  const dlgOpts = (g: GiverId) => ({
    hearts: g === 'nine' ? game.state.hearts : 0,
    friend: isFriend(g) ? { who: g as string, hearts: friends.friendHearts(game.state, g) } : undefined,
  });

  dialog.onLine = (line: Line) => {
    if (line.who === 'you') { player.say(line.mood ?? 'neutral'); return; }
    if (where === 'basement') return; // Nine bodrumda değil: sesi yukarıdan gelir
    const npc = npcOf(line.who);
    if (!npc) return;
    const mood = line.mood ?? 'neutral';
    npc.emote(mood);
    if (mood === 'love') {
      sfx.heart();
      fx().burst(npcHead(line.who), { color: 0xff6b8a, count: 7, speed: 1.2, up: 2.5, size: 0.09, gravity: 1, life: 1.4 });
    }
  };

  const rewardText = (r: Reward, heart: boolean) => [
    r.coins ? `+${r.coins} ${ICONS.coin}` : '', r.gems ? `+${r.gems} ${ICONS.gem}` : '',
    r.wood ? `+${r.wood} ${ICONS.wood}` : '', r.xp ? `+${r.xp} XP` : '', heart ? `+1 ${ICONS.heart}` : '',
  ].filter(Boolean).join(' ');

  const rewardFx = (g: GiverId, rw: Reward, early: boolean, bonus = false, head = early ? 'Erken bitti!' : bonus ? 'Tam zamanında!' : 'Görev tamam!') => {
    sfx.reward();
    feedback('medium');
    npcOf(g)?.emote('love');
    player.celebrate();
    const at = npcHead(g);
    for (let k = 0; k < 3; k++) {
      fx().burst(at, { color: [0xff6b8a, 0xffc93c, 0xffb3c7][k], count: 8, speed: 2, up: 4, size: 0.1, gravity: 3, life: 1.3 });
    }
    const s = toScreen(at);
    if (rw.coins) hud.flyToPill('coins', s.x, s.y, Math.min(6, Math.ceil(rw.coins / 20)));
    if (rw.gems) hud.flyToPill('gems', s.x, s.y, rw.gems);
    if (rw.wood) hud.flyToPill('wood', s.x, s.y, Math.min(5, rw.wood));
    hud.toast(`<b>${head}</b> ${rewardText(rw, g === 'nine')}`, true);
  };

  const claimReward = (g: GiverId) => {
    const r = game.claimQuest(g);
    if (r.ok) rewardFx(g, r.reward, false, r.bonus);
  };

  /** Görev ipucu: hedefe göre kısa bir tarif. */
  const goalTip = (q: QuestDef): string => {
    const goal = q.goal;
    if (q.riddle) return `Bilmecemi hatırla: ${q.riddle.text} İpucu: ${q.riddle.hint}`;
    switch (goal.type) {
      case 'visit': return `${capFirst(goal.gift)} ${dative(giverName(goal.who))} gidecek. Onu bul, konuş; sonra bana dön.`;
      case 'orders': return 'Pazarın yanındaki panoya bak. İstenenleri topla, "Teslim et"e dokun.';
      case 'plant': return 'Tarlanın üstündeki butona dokunup ekebilirsin.';
      case 'earn': return 'Sepetini doldur, pazara götür, sat!';
      case 'chop': return 'Batıdaki koruda ağaçların yanına git, balta çıkar.';
      case 'unlock': return 'Otlu alanlardaki tabelalara bak, altınla açılıyor.';
      case 'upgrade': return 'Mavi tenteli dükkâna uğra.';
      case 'deliverWood': return 'Ağaç kesip odun biriktir, sonra bana getir.';
      case 'build': return 'Tarlanın kuzeyindeki boş yere git. Altın ve odunla kümesi kurabilirsin.';
      case 'cows': return 'Kuzeybatıdaki kırmızı mandıraya gir, bir bölmeye inek al.';
      case 'offer': return 'Mantar evdeki kapaktan bodruma in. Kalbin istediklerini sepetinde getir, tek tek bırak.';
      case 'workshop': return `Köprüden Arka Vadi'ye geç. ${FACTORY_BY_ID[goal.id].name} arsasında altın ve odunla kurabilirsin.`;
      case 'craft': return `Arka Vadi'deki atölyede ${goal.item ? itemLabel(goal.item) : 'ürün'} tarifini başlat, bitince "Topla"ya dokun.`;
      case 'deliver':
        if (goal.alt) return `İkisinden biri yeter: ${goal.count} ${itemLabel(goal.crop)} ya da ${goal.alt.count} ${itemLabel(goal.alt.crop)}. Sepette biriktir, bana getir.`;
        if (goal.crop === 'egg') return 'Kümesteki yuvadan yumurta topla, sonra bana getir.';
        if (goal.crop === 'milk') return 'Mandıradaki ineklerin her birinden süt sağ, sonra bana getir.';
        return 'Hasat edip sepetinde biriktir. Pazarda satarsan sayılmaz, bana getir!';
    }
  };

  const remindLine = (g: GiverId): Line => {
    const q = game.quest(g);
    const { progress, count } = game.questProgress(g);
    const left = count - progress;
    const b = game.bonusLeft(g);
    const hurry = b !== null && q.bonus ? ` Acele et: ${durationWords(b)} içinde bitirirsen ${rewardWords(q.bonus.reward)} daha!` : '';
    const head = q.riddle ? `${progress}/${count}.` : q.goal.type === 'visit' ? '' : `${q.title}: ${progress}/${count}.`;
    return { who: g, mood: left <= Math.ceil(count / 3) ? 'happy' : 'neutral', text: `${head} ${goalTip(q)}${hurry}`.trim() };
  };

  /** Görev verilmeden önce zaten yapılmış günlük rica için tek, kısa cümle (ödül doğrudan verilir). */
  const earlyLine = (g: GiverId, q: QuestDef): Line => {
    const goal = q.goal;
    const { take, bravo } = voiceOf(g);
    let text: string;
    if (goal.type === 'deliver') {
      const pick = game.deliveryPick(g) ?? { crop: goal.crop, count: goal.count };
      text = q.riddle
        ? `Bilmecemin cevabı ${itemLabel(pick.crop)}! Sepetinde zaten ${pick.count} tane var, sorulmadan bilmişsin. ${take}`
        : `Sepetinde ${pick.count} ${itemLabel(pick.crop)} görüyorum, tam da istediğim! ${take}`;
    } else if (goal.type === 'deliverWood') {
      text = `${goal.count} odunun hazır, tam sobalık! ${take}`;
    } else {
      text = `Senden "${q.title}" isteyecektim ama çoktan yapmışsın! ${bravo}`;
    }
    return { who: g, mood: 'surprised', text };
  };

  /** Test için: yerel gece yarısına atlar, günlük ricalar yenilenir. */
  const skipDay = () => {
    skipTime(secondsToNextDay(now()) + 2);
    save();
    sfx.levelUp();
    hud.toast(`${ICONS.moon} <b>Yeni gün!</b> Ricalar yenilendi`, true);
  };

  const restLine = async (g: GiverId) => {
    if (g !== 'nine') {
      await dialog.play([{ who: g, mood: 'wink', text: voiceOf(g).rest }], dlgOpts(g));
      return;
    }
    const busy = game.arrivedGuests().some((id) => game.giverStatus(id) !== 'resting');
    const wait = game.pendingStory();
    const line: Line = {
      who: 'nine', mood: 'happy',
      text: `${voiceOf('nine').rest} ${busy ? 'Misafirlerimize de bir uğra. ' : ''}${wait?.minLevel ? `Seviye ${wait.minLevel} olunca sana anlatacağım bir şey var. ` : 'Yarın yine gel! '}Şimdilik ek, biç, keyfine bak.`,
    };
    const choices: Choice[] | undefined = testSlot
      ? [{ label: 'Tamam Nine', say: 'Tamam Nine, yarın görüşürüz!', icon: ICONS.heart, style: 'green' }, { label: 'Yarına atla (test)', say: null, icon: ICONS.moon, style: 'ghost' }]
      : undefined;
    const pick = await dialog.play([line], { ...dlgOpts(g), choices });
    if (pick === 1) skipDay();
  };

  const toldWait = new Set<string>();
  /** Sıradaki ricayı sunar. Erkenden yapılmışsa ödülü doğrudan verir ve bir sonrakine geçer. */
  const offer = async (g: GiverId) => {
    for (let guard = 0; guard < 6; guard++) {
      const status = game.giverStatus(g);
      if (status === 'resting') return restLine(g);
      if (status === 'locked') {
        const q = game.quest(g);
        await dialog.play([{ who: g, mood: 'wink', text: `Seviye ${q.minLevel} olunca sana yeni bir ricam olacak!` }], dlgOpts(g));
        return;
      }
      if (status !== 'new') return;
      const q = game.quest(g);
      const story = g === 'nine' && game.inStory();
      if (game.doneEarly(g)) {
        // Hikâye görevi: kendi "fark etme" satırları; günlük rica: tek kısa cümle.
        await dialog.play(story && q.early ? q.early : [earlyLine(g, q)], dlgOpts(g));
        const r = game.completeEarly(g);
        if (!r.ok) return;
        refreshBasket();
        rewardFx(g, r.reward, true);
        continue;
      }
      // Hikâye seviye bekliyorsa Nine bunu bir kez söyler; o zamana kadar küçük ricalar.
      const wait = g === 'nine' ? game.pendingStory() : null;
      const waitLine: Line[] = wait?.minLevel && !toldWait.has(wait.id)
        ? [{ who: 'nine', mood: 'wink', text: `Seviye ${wait.minLevel} olunca sana anlatacağım bir şey var. O zamana kadar küçük ricalarım olsun, olur mu?` }]
        : [];
      if (wait && waitLine.length) toldWait.add(wait.id);
      // Süreli bonus varsa koşulu açıkça söyle.
      const intro = q.bonus
        ? [...waitLine, ...q.intro, { who: g, mood: 'wink' as const, text: `${durationWords(q.bonus.seconds)} içinde bitirirsen fazladan ${rewardWords(q.bonus.reward)} veririm!` }]
        : [...waitLine, ...q.intro];
      const pick = await dialog.play(intro, {
        ...dlgOpts(g),
        choices: [{ label: q.accept ?? 'Hallederim!', icon: ICONS.heart, style: 'green' }, { label: 'Biraz sonra', say: 'Şimdi biraz işim var, sonra gelsem olur mu?', style: 'ghost' }],
      });
      if (pick === 0) {
        game.acceptQuest(g);
        sfx.buy();
        npcOf(g)?.emote('happy');
        hud.toast(q.bonus ? `${ICONS.clock} Yeni görev: <b>${q.title}</b> · ${durationWords(q.bonus.seconds)}` : `Yeni görev: <b>${q.title}</b>`);
      } else {
        await dialog.play([{ who: g, mood: 'neutral', text: voiceOf(g).later }], dlgOpts(g));
      }
      return;
    }
  };

  // --- Faz 5: dostluk ---
  type HeartUp = { friend: FriendId; hearts: number; gems: number; hat: string | null };
  const heartQueue: HeartUp[] = [];
  game.events.on('friendHeart', (e) => {
    if (isFriend(e.friend)) heartQueue.push({ ...e, friend: e.friend });
  });
  game.events.on('friendPts', (e) => {
    dialog.bumpFriend(e.friend, friends.friendHearts(game.state, e.friend));
    hud.toast(`${ICONS.heart} ${nameOf(e.friend)} <b>+${e.pts}</b> dostluk`);
  });
  const youHeart = [
    'Ben de seninle tanıştığıma çok sevindim!',
    'Çok teşekkür ederim, her gün uğrayacağım!',
    'Çok güzelmiş, hemen takıyorum!',
    'Harikasın, çok işime yarayacak!',
    'Sen de benim can dostumsun! Her gün birbirimize yardım ederiz.',
  ];
  /** Bekleyen kalp sahnelerini oynatır: kutlama, sahne, ödül. */
  const playHearts = async () => {
    while (heartQueue.length) {
      const h = heartQueue.shift()!;
      const g = h.friend;
      sfx.levelUp();
      feedback('large');
      npcOf(g)?.emote('love');
      player.celebrate();
      const head = npcHead(g);
      for (let k = 0; k < 3; k++) fx().burst(head, { color: [0xff6b8a, 0xffb3c7, 0xffffff][k], count: 10, speed: 2.2, up: 4, size: 0.11, gravity: 3, life: 1.4 });
      hud.toast(`${ICONS.heart} <b>${nameOf(g)} ile ${h.hearts}. kalp!</b> ${heartRewardText(g, h.hearts)}`, true);
      const lines = [...heartScene(g, h.hearts)];
      const opts = { hearts: 0, friend: { who: g as string, hearts: h.hearts } };
      if (h.hat) {
        const pick = await dialog.play(lines, { ...opts, choices: [
          { label: 'Hemen tak', say: youHeart[2], icon: ICONS.heart, style: 'gold' },
          { label: 'Sonra', say: 'Çok teşekkür ederim, sonra takacağım!', style: 'ghost' },
        ] });
        if (pick === 0) meta.wearHat(game, h.hat);
        hud.toast(`${ICONS.gift} Yeni şapka: <b>${HATS[h.hat]?.name ?? h.hat}</b> · Defter > Albüm'den değiştirebilirsin`, true);
      } else {
        await dialog.play([...lines, { who: 'you', mood: 'love', text: youHeart[h.hearts - 1] ?? youHeart[0], auto: true }], opts);
      }
      if (h.gems) {
        const sc = toScreen(head);
        hud.flyToPill('gems', sc.x, sc.y, h.gems);
      }
    }
  };
  /** Günün ilk sohbeti: dostluk puanı ve (2. kalpten) küçük hediye. */
  const dailyChat = async (g: FriendId) => {
    friends.checkHearts(game, g);
    const d = friends.talkDaily(game, g);
    if (d?.gift) {
      await dialog.play([{ who: g, mood: 'happy', text: voiceOf(g).daily(Math.floor(now() / 86400000)) }], dlgOpts(g));
      rewardFx(g, d.gift, false, false, 'Günlük hediye!');
    }
    await playHearts();
  };
  /** Can dostları her gün bir kez işe yardım eder (yapacak iş çıkınca). */
  const helpTick = () => {
    if (dialog.isOpen || switching || talkWalk) return;
    for (const r of friends.runHelpers(game)) {
      const parts = Object.entries(r.items).map(([id, n]) => `+${n} ${cropIcon(id)}`);
      if (r.wood) parts.push(`+${r.wood} ${ICONS.wood}`);
      const extra = r.replanted ? ` · ${r.replanted} tarlayı yeniden ekti` : '';
      hud.toast(`${ICONS.heart} <b>${nameOf(r.friend)}</b> ${HELP[r.friend].done}! ${parts.join(' ')}${extra}`, true);
      sfx.reward();
      if (where === 'out') {
        for (const i of r.plots) particlesOut.burst(PLOT_POSITIONS[i].clone().setY(0.8), { color: [0xff8fb8, 0xffd45c][i % 2], count: 12, speed: 2, up: 4, size: 0.1 });
        for (const i of r.trees) {
          const t = TREE_SPOTS[i];
          if (t) particlesOut.burst(t.clone().setY(1.2), { color: 0xd9a066, count: 12, speed: 2.2, up: 3.5, size: 0.1 });
        }
      }
      refreshBasket();
    }
  };
  setInterval(helpTick, 12000);
  setTimeout(helpTick, 4000);

  const tasteMood: Record<Taste, Mood> = { loved: 'love', liked: 'happy', neutral: 'neutral', disliked: 'sad' };
  const tasteTag: Record<Taste, string> = { loved: ' · bayılır', liked: ' · sever', neutral: '', disliked: ' · sevmez' };
  /** Hediye seçimi: sepetten bir ürün (bildiği sevdikleri önde). */
  const giftPick = async (g: FriendId) => {
    const s = game.state;
    if (friends.giftedToday(s, g)) {
      await dialog.play([{ who: g, mood: 'wink', text: voiceOf(g).gifted }], dlgOpts(g));
      return;
    }
    const known = s.friends[g]?.known ?? [];
    const order: Taste[] = ['loved', 'liked', 'neutral', 'disliked'];
    const rank = (id: string) => (known.includes(id) ? order.indexOf(tasteOf(g, id)) : 1.5);
    const items = friends.giftable(s).sort((a, b) => rank(a) - rank(b) || (s.basket[b] ?? 0) - (s.basket[a] ?? 0)).slice(0, 7);
    if (!items.length) {
      await dialog.play([{ who: 'you', mood: 'sad', text: 'Sepetimde verecek bir şey kalmamış. Tarladan bir şeyler getireyim!', auto: true }], dlgOpts(g));
      return;
    }
    const cap = (t: string) => t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1);
    const choices: Choice[] = [
      ...items.map((id) => ({
        label: `${cap(itemLabel(id))}${known.includes(id) ? tasteTag[tasteOf(g, id)] : ''}`,
        say: null, icon: cropIcon(id), style: (known.includes(id) && tasteOf(g, id) === 'loved' ? 'gold' : 'green') as Choice['style'],
      })),
      { label: 'Vazgeç', say: null, style: 'ghost' },
    ];
    const pick = await dialog.play([{ who: 'you', mood: 'happy', text: 'Sana küçük bir hediyem var! Hangisini istersin?' }], { ...dlgOpts(g), choices });
    const item = items[pick];
    if (!item) return;
    const r = friends.giveGift(game, g, item);
    if (!r.ok) return;
    flyItems(basketWorld(), () => npcHead(g), [cropFruitColor(item)]);
    refreshBasket();
    if (r.taste === 'loved') { sfx.heart(); npcOf(g)?.emote('love'); } else sfx.tap();
    await dialog.play([
      { who: 'you', mood: 'happy', text: `Buyur, sana ${itemLabel(item)}!`, auto: true },
      { who: g, mood: tasteMood[r.taste], text: FRIENDS[g].react[r.taste] },
    ], dlgOpts(g));
    if (r.first) hud.toast(`${ICONS.book} Deftere yazdın · <b>${capFirst(itemLabel(item))}</b>: ${nameOf(g)} ${{ loved: 'buna bayılır', liked: 'bunu sever', neutral: 'bunu ne sever ne sevmez', disliked: 'bunu sevmez' }[r.taste]}`, true);
    await playHearts();
  };

  /** Saate göre selam: her karakter sabah, akşam ve gece birer kez selam verir (kendiliğinden geçen satır). */
  const greeted = new Map<GiverId, string>();
  const greeting = (g: GiverId): Line | null => {
    const part = dayPart(localHour());
    const key = `${dayKey(now())}:${part}`;
    // İlk iki görevde Nine'nin tanışma konuşması bölünmesin.
    if (!part || greeted.get(g) === key || (g === 'nine' && game.questState('nine').index < 2)) return null;
    greeted.set(g, key);
    return { who: g, mood: 'happy', text: voiceOf(g).greet[part], auto: true };
  };

  const talk = async (g: GiverId, mode: 'talk' | 'gift' = 'talk') => {
    const npc = npcOf(g);
    if (!npc || dialog.isOpen || switching || talkWalk) return;
    talkWalk = true;
    talking = g;
    hud.setActions('', []);
    // Figürün yanına geç: kamera ikisini birden göstersin, oyuncu figürü kapatmasın.
    const from = player.position.clone();
    const to = talkSpot(g);
    await new Promise<void>((res) => tween(0.3, (v) => player.position.lerpVectors(from, to, v), { ease: ease.inOutSine, done: res }));
    talkWalk = false;
    npc.lookAt(player.position);
    player.chatWith(npcPos(g));
    npc.setTalking(true);
    try {
      if (!game.hasMet(g)) {
        await dialog.play([...GUEST_BY_ID[g].hello, { who: 'you', mood: 'happy', text: 'Hoş geldin! Ben de buranın çiftçisiyim, tanıştığımıza çok sevindim.' }], dlgOpts(g));
        game.meet(g);
      }
      else if (mode === 'talk') {
        const hi = greeting(g);
        if (hi) await dialog.play([hi], dlgOpts(g));
      }
      if (isFriend(g)) await dailyChat(g);
      if (mode === 'gift' && isFriend(g)) {
        await giftPick(g);
        return;
      }
      // İyilik görevleri: başkasının gönderdiği hediye bu kişiye verilir.
      const senders = game.visitsTo(g);
      for (const from of senders) {
        const vq = game.quest(from);
        if (vq.goal.type !== 'visit') continue;
        const hand = vq.handover ?? [];
        const wear = wearableOf(vq.goal.gift);
        const had = !!wear && !!game.state.worn[g]?.includes(wear);
        // Giyilen hediye: önce şaşırır, sonra takar (portre ve 3B figür değişir), takınca söyler.
        await dialog.play([{ who: 'you', mood: 'happy', text: `${nameOf(from)} sana ${vq.goal.gift} gönderdi!` }, ...(wear ? hand.slice(0, 1) : hand)], dlgOpts(g));
        if (game.completeVisit(from).ok) {
          sfx.heart();
          npc.emote('love');
          fx().burst(npcHead(g), { color: 0xff8fb8, count: 10, speed: 2, up: 3.5, size: 0.1, life: 1.2 });
          if (wear) {
            await dialog.play([
              { who: g, mood: 'love', text: had ? voiceOf(g).again : voiceOf(g).wear[wear] ?? voiceOf(g).again },
              ...hand.slice(1),
              ...(had ? [] : [{ who: 'you', mood: 'love' as const, text: 'Çok yakıştı!', auto: true }]),
            ], dlgOpts(g));
          }
          hud.toast(`${ICONS.gift} ${capFirst(vq.goal.gift)} teslim edildi! Ödül için ${dative(nameOf(from))} dön`, true);
        }
      }
      if (senders.length && !game.needsVisit(g)) return;
      const status = game.giverStatus(g);
      const q = game.quest(g);
      if (status === 'ready') {
        await dialog.play(q.outro, dlgOpts(g));
        claimReward(g);
        await offer(g);
      } else if (status === 'active') {
        const goal = q.goal;
        if (game.deliverable(g) && isDeliver(goal)) {
          const give = game.deliveryPick(g)!;
          const wood = give.crop === 'wood';
          const what = wood ? `${give.count} odun` : `${give.count} ${itemLabel(give.crop)}`;
          const text = q.riddle
            ? `${what}! Evet, evet, bilmecemin cevabı tam da bu! Verir misin?`
            : voiceOf(g).deliver(what);
          const pick = await dialog.play([{ who: g, mood: 'surprised', text }], {
            ...dlgOpts(g),
            choices: [
              { label: g === 'nine' ? 'Buyur Nine' : 'Buyur', say: g === 'nine' ? 'Buyur Nine, al bakalım!' : 'Buyur, hepsi senin!', icon: wood ? ICONS.wood : cropIcon(give.crop), style: 'gold' },
              { label: 'Sonra', say: 'Biraz sonra getireyim.', style: 'ghost' },
            ],
          });
          if (pick === 0 && game.deliverQuest(g).ok) {
            const color = wood ? 0xd9a066 : cropFruitColor(give.crop);
            flyItems(basketWorld(), () => npcHead(g), Array(Math.min(give.count, 6)).fill(color));
            refreshBasket();
            sfx.harvest();
            await dialog.play(q.outro, dlgOpts(g));
            claimReward(g);
            await offer(g);
          }
        } else {
          const ask = g === 'nine' ? 'Nine, neye ihtiyacın vardı?' : 'Nasıl gidiyor, neye ihtiyacın vardı?';
          await dialog.play([{ who: 'you', text: ask, auto: true }, remindLine(g)], dlgOpts(g));
        }
      } else {
        await offer(g);
      }
      await playHearts();
    } finally {
      npc.setTalking(false);
      talking = null;
    }
  };

  /** Ekranda konuşma, panel ya da sahne geçişi var mı? Kartlar araya girmez, bitmesini bekler. */
  const busyNow = () => hud.shopOpen || dialog.isOpen || !!talking || talkWalk || switching;
  let freeFor = 0;
  const cardQueue: (() => void)[] = [];
  const whenFree = (show: () => void) => { cardQueue.push(show); };

  // --- Oyun olayları ---
  // Seviye atlayınca tek kart: açılanlar kısa satırlar olarak altında (misafir gelişi de eklenir).
  // Aynı anda birden çok seviye atlanırsa (admin) tek kart; bölüm başlarsa büyük bölüm kartı.
  type CardLine = { icon: string; text: string; major?: boolean };
  let levelCardLines: CardLine[] | null = null;
  let pendingLevel: { level: number; ups: number; chapter: ChapterDef | null } | null = null;
  game.events.on('levelUp', (e) => {
    sfx.levelUp();
    feedback('large');
    // Açılanların listesi tek yerden (src/data/levels.ts). Misafir gelişi ayrıca eklenir.
    const lines: CardLine[] = levelUnlocks(e.level)
      .filter((u) => !u.text.startsWith('Misafir:'))
      .map((u) => ({ icon: ICONS[u.icon], text: u.major ? `<b>${u.text}</b>` : u.text, major: u.major }));
    if (e.level === BOARD_UNLOCK_LEVEL) board.setUnlocked(true, true);
    if (e.level === HEART_LEVEL) {
      trapdoor.root.visible = true;
      lines.push({ icon: ICONS.heart, text: 'Mantar evin altından bir ses geliyor…' });
    }
    const nst = game.questState('nine');
    if (nst.status === 'new' && STORY_QUESTS[nst.index]?.minLevel === e.level) lines.push({ icon: ICONS.gift, text: "Nine'nin sana anlatacağı bir şey var" });
    const ch = chapterStartingAt(e.level);
    if (pendingLevel && levelCardLines) {
      pendingLevel.level = e.level;
      pendingLevel.ups += 1;
      if (ch) pendingLevel.chapter = ch;
      levelCardLines.push(...lines);
    } else {
      pendingLevel = { level: e.level, ups: 1, chapter: ch };
      levelCardLines = lines;
      setTimeout(() => {
        const p = pendingLevel!;
        const all = levelCardLines ?? [];
        pendingLevel = null;
        levelCardLines = null;
        // Bölüm kartı da açılacaksa seviye kartı, oyuncu onu okurken kaybolmasın.
        // Büyük yenilikler önce; fazlası için Defter'deki Yol sekmesine yönlendir.
        const sorted = [...all].sort((a, b) => Number(!!b.major) - Number(!!a.major));
        const shown = sorted.length > 4 ? [...sorted.slice(0, 3), { icon: ICONS.book, text: `+${sorted.length - 3} yenilik daha\u00a0· Defter'de <b>Yol</b>` }] : sorted;
        hud.levelCard(p.level, shown, p.chapter ? 9000 : 4200, p.ups);
        if (p.chapter) {
          const chap = p.chapter;
          // Konuşma ya da panel açıksa bitmesini bekler: kart cümlenin ortasına girmesin.
          whenFree(() => {
            sfx.reward();
            for (let k = 0; k < 4; k++) fx().burst(player.position.clone().setY(2.4), { color: [0xff6b8a, 0xffc93c, 0x5aa8ff, 0x7be07c][k], count: 12, speed: 3.5, up: 7, size: 0.1, life: 1.5 });
            hud.chapterCard(chap, () => sfx.tap());
          });
        }
      }, 0);
    }
    player.celebrate();
    for (let k = 0; k < 4; k++) {
      fx().burst(player.position.clone().setY(2), {
        color: [0xff6b6b, 0xffc93c, 0x5aa8ff, 0x7be07c][k], count: 8, speed: 3, up: 6, size: 0.09, life: 1.2,
      });
    }
  });
  game.events.on('offeringDone', (e) => {
    basement.setRoots(game.state.heart.roots, game.bridgeOpen());
    basement.pulse(true);
    sfx.levelUp();
    setTimeout(() => sfx.heart(), 350);
    feedback('large');
    player.celebrate();
    for (let k = 0; k < 4; k++) fx().burst(heartTop(), { color: [0xff6b8a, 0xffc93c, 0xffb3c7, 0x8fd16a][k], count: 12, speed: 3.2, up: 5, size: 0.11, life: 1.4 });
    if (e.total === 1) {
      bridgeReveal = true;
      hud.toast(`${ICONS.heart} <b>Kalp uyandı!</b> Köprü onarıldı, Arka Vadi açıldı`, true);
    } else {
      const def = e.root ? ROOTS_DEF[e.root] : null;
      const gives = def?.tiers[e.tier - 1]?.gives ?? '';
      const head = def ? (e.tier >= ROOT_MAX ? `${def.name} kökü tamamen büyüdü!` : `${def.name} kökü ${e.tier}. basamak`) : 'İkram kabul edildi!';
      hud.toast(`${ICONS.root} <b>${head}</b> ${gives}`, true);
      if (e.milestone) {
        const rw = e.milestone.reward;
        const got = `${rw?.gems ? ` +${rw.gems} ${ICONS.gem}` : ''}${rw?.coins ? ` +${rw.coins} ${ICONS.coin}` : ''}`;
        setTimeout(() => hud.toast(`${ICONS.star} <b>${e.milestone!.text}</b>${got}`, true), 900);
      }
    }
    for (const i of e.plots) plots[i].unlockFx();
    if (e.plots.length) setTimeout(() => hud.toast(`${ICONS.shore} Arka Vadi'de ${e.plots.length} yeni tarla açıldı!`, true), 1600);
  });
  game.events.on('xp', (e) => {
    const s = toScreen(player.position.clone().setY(2.2));
    setTimeout(() => hud.floater(s.x + 30, s.y, `+${e.amount} XP`), 250);
  });
  game.events.on('questReady', (e) => {
    // Teslim ederken zaten onunla konuşuluyor: "dön" demek saçma olur.
    if (dialog.isOpen || talking) return;
    sfx.heart();
    fx().burst(player.position.clone().setY(2), { color: 0xffc93c, count: 12, speed: 2.4, up: 4, size: 0.09, life: 1 });
    // Aynı cümle hem kartta hem bildirimde durmasın.
    if (!hud.cheerCard(e.giver)) hud.toast(`${ICONS.gift} İş bitti! Ödül için ${dative(nameOf(e.giver))} dön`, true);
  });
  game.events.on('guestArrived', (e) => {
    spawnGuest(e.guest, true);
    const d = GUEST_BY_ID[e.guest];
    if (giverHome(e.guest) === where) {
      fx().burst(guestPos(e.guest).setY((d.y ?? 0) + 0.6), { color: 0xffc93c, count: 16, speed: 3, up: 5, size: 0.1, life: 1.3 });
    }
    const where2 = d.where === 'house' ? 'Mantar evde' : 'Çiftlikte';
    if (levelCardLines) {
      levelCardLines.push({ icon: ICONS.heart, text: `<b>${d.name}</b> geldi! ${where2} bekliyor`, major: true });
      setTimeout(() => sfx.heart(), 1200);
      return;
    }
    setTimeout(() => {
      sfx.heart();
      hud.toast(`<b>${d.name}</b> geldi! ${where2} seni bekliyor`);
    }, 1200);
  });

  // --- Faz 4: Defter, albüm, ustalık, rozet, takvim, tüccar, festival ---
  const albumLine = (id: string) => {
    const set = SET_BY_ID[ALBUM_ITEM[id].set];
    return `${set.name} · ${set.items.filter((i) => game.state.album.items[i.id]).length}/${set.items.length}`;
  };
  game.events.on('albumFound', (e) => {
    const it = ALBUM_ITEM[e.item];
    if (!it) return;
    sfx.reward();
    if (e.first) fx().burst(player.position.clone().setY(1.8), { color: new THREE.Color(it.color).getHex(), count: 14, speed: 2.6, up: 5, size: 0.1, life: 1.2 });
    hud.rareToast(itemIcon(e.item), e.first ? `Nadir buluntu: ${it.name}` : `${it.name} (bir tane daha)`, albumLine(e.item));
    if (e.setDone) {
      const set = SET_BY_ID[e.setDone];
      setTimeout(() => {
        sfx.levelUp();
        player.celebrate();
        feedback('large');
        hud.rareToast(ICONS.book, `${set.name} tamamlandı!`, `+${e.gems} elmas${set.bonusText ? ` · ${set.bonusText}` : ''}`, 'gold');
      }, 1300);
    }
  });
  game.events.on('masteryStar', (e) => {
    sfx.levelUp();
    const perk = masteryPerks(e.id)[e.stars - 1];
    hud.rareToast(itemIcon(e.id), `${itemName(e.id)} ustalığı ${'★'.repeat(e.stars)}`, `${perk} · +${e.gems} elmas`, 'gold');
  });
  // Eski kayıtlarda birden çok rozet aynı anda gelebilir: tek bildirimde topla.
  let badgeBatch: string[] = [];
  game.events.on('badgeEarned', (e) => {
    badgeBatch.push(e.id);
    if (badgeBatch.length > 1) return;
    setTimeout(() => {
      const list = badgeBatch;
      badgeBatch = [];
      const gems = list.reduce((a, id) => a + (BADGES.find((b) => b.id === id)?.gems ?? 0), 0);
      const first = BADGES.find((b) => b.id === list[0])!;
      sfx.heart();
      if (list.length === 1) hud.rareToast(ICONS.medal, `Rozet: ${first.name}`, `${first.desc} · +${gems} elmas`, 'badge');
      else hud.rareToast(ICONS.medal, `${list.length} yeni rozet!`, `${first.name} ve diğerleri · +${gems} elmas`, 'badge');
    }, 400);
  });
  game.events.on('weekChest', () => { sfx.levelUp(); feedback('medium'); });
  game.events.on('festTokens', (e) => {
    const sc = toScreen(player.position.clone().setY(2.4));
    hud.floater(sc.x - 20, sc.y, `+${e.amount} ${ICONS.token}`);
  });
  game.events.on('festBought', () => sfx.buy());
  game.events.on('traderBought', () => { sfx.buy(); refreshBasket(); });
  game.events.on('hatChanged', (e) => { player.setHat(e.hat); sfx.tap(); });
  game.events.on('wearableOn', (e) => {
    const npc = npcOf(e.who);
    if (!npc) return;
    npc.setWorn(game.state.worn[e.who] ?? []);
    if (giverHome(e.who) === where) {
      sfx.reward();
      for (let k = 0; k < 2; k++) fx().burst(npcHead(e.who), { color: [0xffffff, 0xffc93c][k], count: 10, speed: 2.2, up: 3, size: 0.09, life: 1.1 });
    }
  });

  const openBook = (tab: BookTab = 'fest') => {
    sfx.tap();
    hud.openBook({
      chest: (i) => {
        const r = meta.claimWeekChest(game, i);
        if (!r.ok) { sfx.error(); return; }
        const rw = r.reward;
        hud.toast(`${ICONS.chest} <b>Sandık açıldı!</b> ${rw.coins ? `+${rw.coins} ${ICONS.coin} ` : ''}${rw.gems ? `+${rw.gems} ${ICONS.gem} ` : ''}${rw.xp ? `+${rw.xp} XP` : ''}`, true);
      },
      festTask: (i) => { if (meta.claimFestTask(game, i)) sfx.reward(); else sfx.error(); },
      festBuy: (id) => {
        const r = meta.buyFest(game, id);
        if (!r.ok) { sfx.error(); hud.toast(r.reason === 'no_tokens' ? `${ICONS.token} Jeton yetmiyor` : 'Bu tezgâhta tükendi'); }
      },
      hat: (id) => { meta.wearHat(game, id); },
    }, tab);
  };
  hud.muted = isMuted();
  hud.onMute = (m) => { setMuted(m); if (!m) sfx.tap(); };
  hud.onBook = () => openBook(meta.festival(game) ? 'fest' : 'road');
  const openTrader = () => {
    sfx.tap();
    hud.openTrader((i) => {
      const r = meta.buyTrader(game, i);
      if (!r.ok) {
        sfx.error();
        hud.toast(r.reason === 'no_coins' ? `${ICONS.coin} Altın yetmiyor` : r.reason === 'basket_full' ? 'Sepet dolu' : 'Bu teklif kalmadı');
      }
    });
  };

  /** Açılış kartları: önce giriş takvimi, sonra yeni mevsim. Ekranda başka bir şey yokken. */
  let popupBusy = false;
  const autoPopups = (force = false) => {
    if (popupBusy || busyNow() || levelCardLines) return;
    if (!force && game.state.level < meta.LOGIN_LEVEL) return;
    if (meta.loginReady(game)) {
      popupBusy = true;
      hud.loginCard(() => {
        const r = meta.claimLogin(game);
        if (r.ok) { sfx.reward(); feedback('medium'); refreshBasket(); }
      });
      setTimeout(() => { popupBusy = false; }, 900);
      return;
    }
    const sd = seasonDef(game.state, now());
    if (game.state.cal.seen !== sd.id) {
      popupBusy = true;
      sfx.reward();
      hud.seasonCard(sd, () => {
        game.state.cal.seen = sd.id;
        game.touch();
        popupBusy = false;
        // Kayıttaki mevsim ile ekrandaki dünya farklıysa (gece yarısı geçişi) dünya yenilenir.
        if (sd.id !== season.id) { save(); reloadTo(location.search.slice(1).replace(/(^|&)reset(&|$)/, '$1')); }
      });
    }
  };

  // Teslim görevi hazır olunca (sepette yeterince ürün) bir kez haber ver.
  const wasDeliverable = new Set(game.givers().filter((g) => game.deliverable(g)));
  const watchDeliveries = () => {
    for (const g of game.givers()) {
      const d = game.deliverable(g);
      if (d && !wasDeliverable.has(g)) {
        wasDeliverable.add(g);
        if (!dialog.isOpen) {
          sfx.heart();
          if (!hud.cheerCard(g)) hud.toast(`${ICONS.gift} Hazır! ${dative(nameOf(g))} götür`, true);
        }
      } else if (!d) wasDeliverable.delete(g);
    }
  };

  // --- Hedef ve eylem listesi ---
  const findTarget = (): Target => {
    const p = player.position;
    if (where === 'house') {
      if (p.distanceTo(NINE_POS) < 2.1) return { kind: 'nine' };
      for (const id of critters.keys()) {
        if (guestHome(id) === 'house' && Math.hypot(p.x - GUEST_BY_ID[id].pos[0], p.z - GUEST_BY_ID[id].pos[1]) < 1.9) return { kind: 'guest', id };
      }
      if (p.distanceTo(EXIT_POS) < 1.3) return { kind: 'exit' };
      if (game.heartUnlocked() && p.distanceTo(TRAPDOOR_POS) < 1.35) return { kind: 'trapdoor' };
      return null;
    }
    if (where === 'basement') {
      if (p.distanceTo(BASEMENT_EXIT) < 1.3) return { kind: 'bexit' };
      if (p.distanceTo(HEART_FRONT) < 1.9) return { kind: 'heart' };
      return null;
    }
    if (where === 'dairy') {
      if (p.distanceTo(DAIRY_EXIT) < 1.2) return { kind: 'dexit' };
      let best: Target = null, bd = 1.45;
      COW_FRONT.forEach((c, i) => {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < bd) { bd = d; best = { kind: 'cow', index: i }; }
      });
      return best;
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
    for (const id of critters.keys()) {
      if (guestHome(id) !== 'out') continue;
      const d = Math.hypot(p.x - GUEST_BY_ID[id].pos[0], p.z - GUEST_BY_ID[id].pos[1]);
      if (d < 1.9 && d < bestD) { bestD = d; best = { kind: 'guest', id }; }
    }
    if (best) return best;
    TREE_SPOTS.forEach((c, i) => {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 1.9 && d < bestD) { bestD = d; best = { kind: 'tree', index: i }; }
    });
    if (best) return best;
    if (trader.root.visible && p.distanceTo(TRADER_POS) < 1.9) return { kind: 'trader' };
    if (tent.group.visible && p.distanceTo(FEST_FRONT) < 2.2) return { kind: 'tent' };
    if (p.distanceTo(DOOR_FRONT) < 1.6) return { kind: 'door' };
    if (p.distanceTo(DAIRY_FRONT) < 1.7) return { kind: 'dairy' };
    if (p.distanceTo(COOP_FRONT) < 2.0) return { kind: 'coop' };
    // Tezgâh, pano ve atölye: önünden de arkasından da kullanılır (tarladan gelen oyuncu arkalarına varır).
    let stand: Target = null, near = 1;
    const reach = (t: Target, front: THREE.Vector3, r: number, at: THREE.Vector3, around: number) => {
      const d = Math.min(p.distanceTo(front) / r, p.distanceTo(at) / around);
      if (d < near) { near = d; stand = t; }
    };
    reach({ kind: 'board' }, BOARD_FRONT, 1.7, BOARD_POS, 2.2);
    reach({ kind: 'market' }, MARKET_FRONT, 2.4, MARKET_POS, 2.9);
    reach({ kind: 'shop' }, SHOP_FRONT, 2.4, SHOP_POS, 2.9);
    for (const d of FACTORIES) reach({ kind: 'factory', id: d.id }, factoryFront(d.id), 2.2, FACTORY_POS[d.id], 3.2);
    if (stand) return stand;
    if (!game.bridgeOpen() && p.distanceTo(BRIDGE_FRONT) < 2.0) return { kind: 'bridge' };
    return null;
  };

  const coopActions = (ph: CoopPhase): { title: string; actions: Action[] } => {
    if (ph.kind === 'unbuilt') {
      if (!game.coopUnlocked()) return { title: `Tavuk Kümesi · Seviye ${numLoc(COOP_UNLOCK_LEVEL)} açılır`, actions: [] };
      return { title: 'Tavuk Kümesi', actions: [{ id: 'coop-panel', icon: ICONS.coop, label: 'Kümesi kur', style: 'pink', run: openCoop }] };
    }
    const lvl = game.state.coop.level;
    const panel: Action = { id: 'coop-panel', icon: ICONS.coop, label: 'Kümesi geliştir', sub: lvl >= COOP_MAX_LEVEL ? 'MAKS' : `Sv ${lvl}`, style: 'pink', run: openCoop };
    if (ph.kind === 'ready') {
      return { title: '', actions: [panel, { id: 'collect', icon: ICONS.egg, label: 'Yumurtaları topla', sub: `${ph.eggs}`, style: 'gold', run: collectEggs }] };
    }
    return { title: `${ph.eggs} yumurta · ${formatDuration(ph.secondsLeft)}`, actions: [panel] };
  };

  const cowActions = (i: number, ph: CowPhase | null): { title: string; actions: Action[] } => {
    const s = game.state;
    const def = COWS[i];
    if (ph) {
      if (ph.kind === 'ready') {
        return { title: def.name, actions: [{ id: `milk${i}`, icon: ICONS.milk, label: 'Süt sağ', sub: `${ph.milk}`, style: 'gold', run: () => milkCow(i) }] };
      }
      return { title: `${def.name} · ${formatDuration(ph.secondsLeft)}`, actions: [] };
    }
    const next = game.nextCow();
    if (i !== next) return { title: next >= 0 ? `Önce ${COWS[next].name} bölmesini doldur` : '', actions: [] };
    if (s.level < def.minLevel) return { title: `${def.name} · Seviye ${numLoc(def.minLevel)} gelir`, actions: [] };
    return {
      title: `Boş bölme · ${def.name} gelsin mi?`,
      actions: [{ id: 'buy-cow', icon: ICONS.cow, label: 'İnek al', sub: coinChip(def.price), style: 'pink', disabled: s.coins < def.price, run: buyCow }],
    };
  };

  const talkAction = (g: GiverId): { title: string; actions: Action[] } => {
    const gift = game.giverStatus(g) === 'ready' || game.deliverable(g) || game.doneEarly(g) || game.awaitsVisit(g);
    const actions: Action[] = [{ id: 'talk', icon: gift ? ICONS.gift : ICONS.talk, label: 'Konuş', style: 'gold', run: () => void talk(g) }];
    if (isFriend(g) && game.hasMet(g)) {
      const given = friends.giftedToday(game.state, g);
      // Ana eylem (E / Boşluk) sondaki olduğu için Konuş sonda kalır.
      actions.unshift({ id: 'gift', icon: ICONS.heart, label: 'Hediye', sub: given ? 'yarın' : undefined, style: 'green', disabled: given, run: () => void talk(g, 'gift') });
    }
    const h = isFriend(g) ? friends.friendHearts(game.state, g) : 0;
    return { title: isFriend(g) && game.hasMet(g) ? `${nameOf(g)} · ${'♥'.repeat(h)}${'♡'.repeat(5 - h)}` : nameOf(g), actions };
  };

  const actionsFor = (t: Target, plotPh: PlotPhase | null, treePh: TreePhase | null, coopPh: CoopPhase, cowPh: CowPhase | null): { title: string; actions: Action[] } => {
    const s = game.state;
    if (!t) return { title: '', actions: [] };
    switch (t.kind) {
      case 'market': {
        const keep = game.promised();
        const kept = Object.values(keep).reduce((a, n) => a + n, 0);
        const value = Object.entries(s.basket).reduce((a, [id, n]) => a + (n - (keep[id] ?? 0)) * sellPrice(s, id), 0);
        return {
          title: kept ? `${kept} ürün ricalara ayrıldı` : basketCount(s) ? `Pazar · ${basketCount(s)} ürün` : 'Pazar · sepetin boş',
          actions: [
            { id: 'bag', icon: ICONS.bag, label: 'Seç', style: 'green', disabled: basketCount(s) === 0, run: openBag },
            { id: 'sell', icon: ICONS.coin, label: kept ? 'Fazlasını sat' : 'Hepsini sat', sub: value ? `+${value.toLocaleString('tr-TR')}` : undefined, style: 'gold', disabled: value === 0, run: sell },
          ],
        };
      }
      case 'coop':
        return coopActions(coopPh);
      case 'shop':
        return { title: 'Güçlendirme Dükkânı', actions: [{ id: 'shop', icon: ICONS.shop, label: 'Dükkânı aç', style: 'blue', run: openShop }] };
      case 'board': {
        if (!game.boardUnlocked()) return { title: `Sipariş Panosu · Seviye ${numLoc(BOARD_UNLOCK_LEVEL)} açılır`, actions: [] };
        const ready = game.readyOrders();
        return {
          title: 'Sipariş Panosu',
          actions: [{ id: 'board', icon: ICONS.board, label: 'Panoya bak', sub: ready ? `✓${ready}` : undefined, style: ready ? 'gold' : 'green', run: openBoard }],
        };
      }
      case 'door':
        return { title: 'Mantar Ev', actions: [{ id: 'enter', icon: ICONS.door, label: 'Gir', style: 'pink', run: enterHouse }] };
      case 'dairy':
        if (!game.dairyUnlocked()) return { title: `Mandıra · Seviye ${numLoc(DAIRY_UNLOCK_LEVEL)} açılır`, actions: [] };
        return { title: 'Mandıra', actions: [{ id: 'enter-dairy', icon: ICONS.dairy, label: 'Gir', style: 'pink', run: enterDairy }] };
      case 'exit':
        return { title: '', actions: [{ id: 'exit', icon: ICONS.exit, label: 'Dışarı çık', style: 'blue', run: exitHouse }] };
      case 'dexit':
        return { title: '', actions: [{ id: 'exit', icon: ICONS.exit, label: 'Dışarı çık', style: 'blue', run: exitDairy }] };
      case 'trapdoor':
        return { title: 'Bodrum kapağı', actions: [{ id: 'cellar', icon: ICONS.cellar, label: 'Bodruma in', style: 'pink', run: enterBasement }] };
      case 'bexit':
        return { title: '', actions: [{ id: 'exit', icon: ICONS.exit, label: 'Yukarı çık', style: 'blue', run: exitBasement }] };
      case 'heart': {
        const fill = game.openBaskets().some((b) => (game.basketLines(b.key) ?? []).some((l) => game.canOffer(b.key, l.id)));
        return {
          title: 'Adanın Kalbi',
          actions: [{ id: 'heart', icon: ICONS.heart, label: game.bridgeOpen() ? 'İkram et' : 'Kalbi uyandır', sub: fill ? '✓' : undefined, style: fill ? 'gold' : 'pink', run: openHeart }],
        };
      }
      case 'trader':
        return { title: TRADER_NAME, actions: [{ id: 'trader', icon: ICONS.trader, label: 'Tezgâha bak', style: 'gold', run: openTrader }] };
      case 'tent': {
        const ready = meta.pendingRewards(game);
        return { title: meta.festivalDef(game).name, actions: [{ id: 'tent', icon: ICONS.tent, label: 'Festival', sub: ready ? `✓${ready}` : undefined, style: 'pink', run: () => openBook('fest') }] };
      }
      case 'bridge':
        return { title: game.heartUnlocked() ? "Kırık köprü · Bodrumdaki Kalp onarabilir" : `Kırık köprü · Seviye ${numLoc(HEART_LEVEL)} bir ipucu gelir`, actions: [] };
      case 'factory': {
        const d = FACTORY_BY_ID[t.id];
        const f = s.factories[t.id];
        if (!f.built) {
          if (!game.factoryUnlocked(t.id)) return { title: `${d.name} · Seviye ${numLoc(d.level)} kurulur`, actions: [] };
          return { title: d.name, actions: [{ id: 'workshop', icon: cropIcon(t.id), label: 'Kur', sub: `${coinChip(d.coins)} ${ICONS.wood}${d.wood}`, style: 'pink', run: () => openWorkshop(t.id) }] };
        }
        const st = factoryStatus(f, now());
        const panel: Action = { id: 'workshop', icon: cropIcon(t.id), label: 'Atölye', sub: `${f.queue.length}/${factorySlots(s, t.id)}`, style: 'blue', run: () => openWorkshop(t.id) };
        const cur = f.queue.find((j) => j.endsAt > now());
        const title = cur ? `${d.name} · ${RECIPE_BY_ID[cur.recipe] ? itemLabel(RECIPE_BY_ID[cur.recipe].output) : ''} ${formatDuration(st.secondsLeft)}` : d.name;
        if (st.ready) return { title, actions: [panel, { id: 'collect', icon: ICONS.basket, label: 'Topla', sub: `${st.ready}`, style: 'gold', run: () => collectWorkshop(t.id) }] };
        return { title, actions: [panel] };
      }
      case 'nine':
        return talkAction('nine');
      case 'guest':
        return talkAction(t.id);
      case 'cow':
        return cowActions(t.index, cowPh);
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
        if (i >= FARM_PLOT_COUNT) return { title: 'Vadi tarlası · Kalbin Kıyı kökü açar', actions: [] };
        const next = game.nextLockedPlot() === i;
        const cost = PLOT_UNLOCK_COSTS[i];
        const wood = PLOT_UNLOCK_WOOD[i];
        const lv = PLOT_UNLOCK_LEVELS[i] ?? 1;
        if (next && s.level < lv) return { title: `Kilitli tarla · seviye ${numLoc(lv)} açılır`, actions: [] };
        return {
          title: next ? 'Kilitli tarla · çit için odun gerekir' : 'Önce yandaki tarlayı aç',
          actions: next ? [{
            id: `unlock${i}`, icon: ICONS.unlock, label: 'Tarlayı aç', sub: `${coinChip(cost)} ${ICONS.wood}${wood}`, style: 'gold',
            disabled: s.coins < cost || s.wood < wood, run: () => unlockPlot(i),
          }] : [],
        };
      }
      case 'empty': {
        // En sağdaki büyük düğme: görevin ya da siparişin istediği ekin, yoksa son ekilen.
        const rank = (id: string) => (id === shownGuide.sow ? 2 : id === lastCrop ? 1 : 0);
        const crops = game.availableCrops().sort((a, b) => rank(a.id) - rank(b.id));
        return {
          title: '',
          actions: crops.map((c) => ({
            id: `plant-${c.id}`, icon: cropIcon(c.id), label: `${c.name} ek`, name: c.name, sub: seedCost(s, c.id) ? coinChip(c.seedCost) : 'Bedava',
            disabled: s.coins < seedCost(s, c.id), run: () => plant(i, c.id),
          })),
        };
      }
      case 'growing': {
        const c = CROP_BY_ID[phase.cropId];
        return {
          title: `${c.name} · ${formatDuration(phase.secondsLeft)}`,
          actions: [{ id: `speed${i}`, icon: ICONS.bolt, label: 'Hızlandır', sub: gemChip(SPEED_UP_GEMS), style: 'blue', costly: true, disabled: s.gems < SPEED_UP_GEMS, run: () => speedUp(i) }],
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
  const exitOf = (w: Where) => (w === 'dairy' ? DAIRY_EXIT : w === 'basement' ? BASEMENT_EXIT : EXIT_POS);

  /** Bodrumdaki Kalbe giden yol: dışarıdan eve, evden kapağa, bodrumda kalbe. */
  const heartRoute = (): { dest: THREE.Vector3 | null; y: number; in: Where } => {
    if (where === 'basement') return { dest: HEART_POS, y: 3.4, in: 'basement' };
    if (where === 'house') return { dest: TRAPDOOR_POS, y: 1.7, in: 'house' };
    if (where === 'out') return { dest: DOOR_FRONT, y: 2.6, in: 'out' };
    return { dest: exitOf(where), y: 1.6, in: where };
  };

  /** Bir görev verenin yanına giden ilk adım (bulunulan sahneye göre). */
  const giverDest = (g: GiverId): { dest: THREE.Vector3; y: number } => {
    const home = giverHome(g);
    if (where === home) return g === 'nine' ? { dest: NINE_POS, y: 2.5 } : { dest: guestPos(g), y: npcTop(g) + 0.7 };
    if (where !== 'out') return { dest: exitOf(where), y: 1.6 };
    return home === 'house' ? { dest: DOOR_FRONT, y: 2.6 } : { dest: guestPos(g), y: npcTop(g) + 0.7 };
  };

  /** Görev hedefinin yeri ve hangi sahnede olduğu. */
  const goalDest = (q: QuestDef, plotPh: PlotPhase[], treePh: TreePhase[], nowMs: number): Route => {
    const s = game.state;
    const goal = q.goal;
    /** İlk olgunlaşacak tarla (crop verilirse yalnız o ekin). */
    const soonest = (crop?: string) => {
      let best = -1, left = Infinity;
      plotPh.forEach((p, i) => { if (p.kind === 'growing' && (!crop || p.cropId === crop) && p.secondsLeft < left) { best = i; left = p.secondsLeft; } });
      return best < 0 ? null : { i: best, text: formatDuration(left) };
    };
    /** İstenen ekinin tarlası: önce olgun (hasat); ekili olan yetmeyecekse boş tarla (ek); yetecekse büyüyen (bekle). */
    const cropPlot = (crop: string, need = 0): Route => {
      const name = CROP_BY_ID[crop]?.name ?? itemLabel(crop);
      const r = plotPh.findIndex((p) => p.kind === 'ripe' && p.cropId === crop);
      if (r >= 0) return { dest: PLOT_POSITIONS[r], y: 2.4, in: 'out', tip: `${name} hasat et, sepette biriktir` };
      const g = soonest(crop);
      const coming = plotPh.filter((p) => p.kind === 'growing' && p.cropId === crop).length * (CROP_BY_ID[crop] ? harvestYield(s, crop) : 0);
      const enough = (s.basket[crop] ?? 0) + coming >= need;
      const sow: Route = { dest: empty >= 0 ? PLOT_POSITIONS[empty] : null, y: 2.4, in: 'out', tip: `Boş tarlaya ${name.toLocaleLowerCase('tr')} ek`, sow: crop };
      if (!enough && empty >= 0) return sow;
      // Yer yok ama başka bir ekin olgun: onu topla ki tarla boşalsın.
      if (ripe >= 0 && (!enough || (!g && empty < 0))) return { dest: plotTarget, y: 2.4, in: 'out', tip: 'Olgun ekini hasat et, tarla boşalsın' };
      if (g) return { dest: PLOT_POSITIONS[g.i], y: 2.4, in: 'out', tip: `${name} büyüyor · ${g.text} sonra hasat et` };
      if (empty >= 0) return sow;
      const f = soonest();
      return { dest: f ? PLOT_POSITIONS[f.i] : null, y: 2.4, in: 'out', tip: f ? `Tarlalar dolu · ${f.text} sonra hasat et` : undefined };
    };
    const ripe = plotPh.findIndex((p) => p.kind === 'ripe');
    const empty = plotPh.findIndex((p) => p.kind === 'empty');
    const plotTarget = ripe >= 0 ? PLOT_POSITIONS[ripe] : empty >= 0 ? PLOT_POSITIONS[empty] : null;
    const money = (): Route => {
      if (basketCount(s) > 0 && ripe < 0) return { dest: MARKET_POS, y: 4.6, in: 'out', tip: 'Kırmızı tenteli pazara git, ürünlerini sat' };
      if (ripe >= 0) return { dest: plotTarget, y: 2.4, in: 'out', tip: 'Olgun ekinleri hasat et, sonra pazarda sat' };
      if (empty >= 0) return { dest: plotTarget, y: 2.4, in: 'out', tip: 'Boş tarlalara tohum ek' };
      const g = soonest();
      return { dest: g ? PLOT_POSITIONS[g.i] : null, y: 2.4, in: 'out', tip: g ? `Ekinler büyüyor · ${g.text} sonra hasat et` : undefined };
    };
    const wood = (need = 0) => ({ dest: nearestTree(treePh), y: 3.9, in: 'out' as Where, tip: need > s.wood ? `${need - s.wood} odun daha lazım: koruda ağaç kes` : 'Batıdaki koruda ağaçları baltayla kes' });
    const atFactory = (id: FactoryId, tip = `${FACTORY_BY_ID[id].name}: tarif seç, üretimi başlat`) => ({ dest: FACTORY_POS[id], y: 5.2, in: 'out' as Where, tip });
    /** Ham ürünün kaynağı: yumurta kümeste, süt mandırada, ekin tarlada. */
    const rawRoute = (id: string): Route => {
      if (id === 'egg') return { dest: COOP_FRONT, y: 4.4, in: 'out' };
      if (id === 'milk') {
        if (where !== 'dairy') return { dest: DAIRY_FRONT, y: 5.8, in: 'out' };
        const i = s.dairy.cows.findIndex((c) => cowPhase(c, nowMs, herdMultiplier(s, 'milk')).kind === 'ready');
        return { dest: i >= 0 ? cowTop(i, 0) : null, y: 2.9, in: 'dairy' };
      }
      return cropPlot(id);
    };
    /**
     * Atölye ürününe giden yol: atölye kurulmadıysa arsası; iş bitti, sürüyor ya da başlatılabiliyorsa atölye;
     * değilse eksik girdinin kaynağı (girdi de bir atölye ürünüyse, örn. kurabiye için tereyağı, o atölye).
     */
    const craftRoute = (recipe: string, depth = 0): Route => {
      const rc = RECIPE_BY_ID[recipe];
      const f = s.factories[rc.factory];
      if (!f.built) return atFactory(rc.factory);
      const st = factoryStatus(f, nowMs);
      const miss = game.missingFor(recipe);
      if (st.ready || st.working || !miss.length) return atFactory(rc.factory);
      const sub = recipeFor(miss[0].id);
      if (sub && depth < 3) return craftRoute(sub.id, depth + 1);
      return rawRoute(miss[0].id);
    };
    switch (goal.type) {
      case 'plant': {
        if (empty >= 0) return { dest: PLOT_POSITIONS[empty], y: 2.4, in: 'out', tip: 'Boş tarlaya git, üstündeki butonla ek' };
        // Boş tarla yok: önce olgunu topla, o da yoksa ilk olgunlaşacağı bekle.
        const g = soonest();
        return { dest: ripe >= 0 ? plotTarget : g ? PLOT_POSITIONS[g.i] : null, y: 2.4, in: 'out', tip: ripe >= 0 ? 'Olgun ekini hasat et, yerine yenisini ek' : g ? `Tarlalar dolu · ${g.text} sonra hasat et` : undefined };
      }
      case 'earn': return money();
      case 'chop': case 'deliverWood': return { ...wood(), tip: 'Batıdaki koruda ağaçları baltayla kes' };
      case 'visit': {
        const gd = giverDest(goal.who);
        return { dest: gd.dest, y: gd.y, in: where === giverHome(goal.who) ? where : 'out' };
      }
      case 'orders': {
        // Hazır sipariş yoksa pano bir işe yaramaz: en kolay siparişin eksiğine götür.
        const gap = game.orderGap();
        if (!gap) return { dest: BOARD_POS, y: 3.6, in: 'out', tip: 'Panoya git, hazır siparişi teslim et' };
        const rc = recipeFor(gap.id);
        const to = gap.id === 'wood' ? wood(gap.need) : rc ? craftRoute(rc.id) : gap.id in CROP_BY_ID ? cropPlot(gap.id, gap.need) : rawRoute(gap.id);
        return { ...to, tip: to.tip && gap.id in CROP_BY_ID ? `Sipariş için: ${to.tip.charAt(0).toLocaleLowerCase('tr')}${to.tip.slice(1)}` : `Sipariş için ${gap.need - gap.have} ${itemLabel(gap.id)} lazım` };
      }
      case 'deliver':
        // Bilmecede cevap ok ile verilmesin.
        if (q.riddle) return { dest: plotTarget, y: 2.4, in: 'out', tip: `Bilmecenin cevabını ek, ${goal.count} tane topla` };
      {
        // Seçmeli görevde eksiği az olan seçenek.
        let crop = goal.crop;
        if (goal.alt) {
          const miss = (c: string, n: number) => (n - (s.basket[c] ?? 0)) / n;
          if (miss(goal.alt.crop, goal.alt.count) < miss(goal.crop, goal.count)) crop = goal.alt.crop;
        }
        if (crop === 'egg') return { dest: COOP_FRONT, y: 4.4, in: 'out' };
        if (crop === 'milk') {
          if (where !== 'dairy') return { dest: DAIRY_FRONT, y: 5.8, in: 'out' };
          const i = s.dairy.cows.findIndex((c) => cowPhase(c, nowMs, herdMultiplier(s, 'milk')).kind === 'ready');
          return { dest: i >= 0 ? cowTop(i, 0) : null, y: 2.9, in: 'dairy' };
        }
        const rc = recipeFor(crop);
        if (rc) return craftRoute(rc.id);
        return cropPlot(crop, crop === goal.crop ? goal.count : goal.alt?.count ?? 0);
      }
      case 'unlock': {
        const n = game.nextLockedPlot();
        if (n < 0 || s.level < (PLOT_UNLOCK_LEVELS[n] ?? 1)) return { dest: null, y: 0, in: 'out' };
        if (s.wood < PLOT_UNLOCK_WOOD[n]) return wood(PLOT_UNLOCK_WOOD[n]);
        if (s.coins >= PLOT_UNLOCK_COSTS[n]) return { dest: PLOT_POSITIONS[n], y: 2.4, in: 'out', tip: 'Tabelalı alana git, yeni tarlanı aç' };
        return money();
      }
      case 'build': {
        const need = COOP_LEVELS[0];
        if (s.coop.level > 0) return { dest: null, y: 0, in: 'out' };
        if (s.wood < need.wood) return wood(need.wood);
        if (s.coins < need.coins) return money();
        return { dest: COOP_FRONT, y: 4.4, in: 'out', tip: 'Kümes arsasına git, tavuk kümesini kur' };
      }
      case 'cows': {
        const i = game.nextCow();
        if (i < 0 || s.level < COWS[i].minLevel) return { dest: null, y: 0, in: 'out' };
        if (s.coins < COWS[i].price && where !== 'dairy') return money();
        if (where === 'dairy') return { dest: cowTop(i, 0), y: 2.6, in: 'dairy' };
        return { dest: DAIRY_FRONT, y: 5.8, in: 'out', tip: 'Kırmızı mandıraya gir, bir inek al' };
      }
      case 'upgrade': {
        const cheapest = cheapestUpgrade(s);
        return cheapest !== null && s.coins >= cheapest ? { dest: SHOP_POS, y: 4.6, in: 'out', tip: 'Mavi tenteli dükkâna git, bir güçlendirme al' } : money();
      }
      case 'offer': return { ...heartRoute(), tip: where === 'out' ? 'Mantar eve gir, kapaktan bodruma in' : where === 'house' ? 'Kapaktan bodruma in' : undefined };
      case 'workshop': {
        const d = FACTORY_BY_ID[goal.id];
        if (s.factories[goal.id].built) return { dest: null, y: 0, in: 'out' };
        if (!game.bridgeOpen()) return heartRoute();
        if (s.wood < d.wood) return wood(d.wood);
        if (s.coins < d.coins) return money();
        return { dest: FACTORY_POS[goal.id], y: 5.2, in: 'out', tip: `Köprüden Arka Vadi'ye geç, arsada ${d.name.toLocaleLowerCase('tr')} kur` };
      }
      case 'craft': {
        if (goal.item) {
          const rc = recipeFor(goal.item);
          return rc ? craftRoute(rc.id) : { dest: plotTarget, y: 2.4, in: 'out' };
        }
        // Herhangi bir ürün: önce toplanacak ya da çalışan atölye, yoksa başlatılabilen ilk tarif.
        for (const d of FACTORIES) {
          const f = s.factories[d.id];
          if (f.built && factoryStatus(f, nowMs).ready) return atFactory(d.id);
        }
        for (const d of FACTORIES) {
          if (!s.factories[d.id].built) continue;
          const rc = game.recipesOf(d.id).find((r) => game.missingFor(r.id).length === 0);
          if (rc || factoryStatus(s.factories[d.id], nowMs).working) return atFactory(d.id);
        }
        return craftRoute('flour');
      }
    }
  };

  /**
   * Görev rehberi. dest: şu an gidilmesi gereken yer (karakterin yanındaki yön oku bunu gösterir).
   * marker: hedefin üstünde zıplayan işaret (ilk görevlerde ve yeni misafirlerde). text: ilk görevlerde kısa ipucu.
   */
  const BOARD_STORY_INDEX = STORY_QUESTS.findIndex((q) => q.id === 'o1');
  const guide = (plotPh: PlotPhase[], treePh: TreePhase[], nowMs: number): Guide => {
    const s = game.state;
    const st = game.questState('nine');
    const idx = st.index;
    const givers = game.givers();
    const needs = givers.filter((g) => game.needsVisit(g));
    // Sepet doluysa (teslim edilecek bir şey yoksa) önce pazar.
    if (basketCount(s) >= basketCapacity(s) && !givers.some((g) => game.deliverable(g))) {
      if (where === 'out') return { text: idx < 11 && game.inStory() ? 'Sepetin doldu! Pazarda sat' : '', dest: MARKET_POS, marker: true, y: 4.6 };
      return { text: '', dest: exitOf(where), marker: false, y: 1.6 };
    }
    // Mandırada ilk adımlar: ilk inek, ilk sağım.
    if (where === 'dairy') {
      const next = game.nextCow();
      if (s.dairy.cows.length === 0 && next === 0 && s.level >= COWS[0].minLevel) {
        return { text: 'Bölmeye yaklaş, ilk ineğini al!', dest: cowTop(0, 0), marker: true, y: 2.6 };
      }
      const ready = s.dairy.cows.findIndex((c) => cowPhase(c, nowMs, herdMultiplier(s, 'milk')).kind === 'ready');
      if (s.stats.milk === 0 && ready >= 0) return { text: 'İneğin yanına git, süt sağ', dest: cowTop(ready, 0), marker: true, y: 2.9 };
    }
    // Ziyaret bekleyen biri: önce bu sahnedeki, sonra Nine, sonra misafirler.
    // Oyuncu görev kartından birini seçtiyse rehber onu izler.
    const picked = hud.pickedGiver;
    const visit = picked ? needs.find((g) => g === picked) : needs.find((g) => giverHome(g) === where) ?? (needs.includes('nine') ? 'nine' : needs[0]);
    if (visit) {
      const { dest, y } = giverDest(visit);
      const first = visit === 'nine' && idx === 0 && st.status === 'new';
      let text = '';
      if (visit === 'nine') {
        if (where === 'house') text = first ? 'Nane Nine ile konuş' : '';
        else if (where === 'out') {
          text = first ? (isTouch ? 'Alttan sürükleyerek yürü, mantar eve gir!' : 'WASD ile yürü, mantar eve gir!')
            : idx <= 2 && st.status !== 'new' ? 'Mantar eve dön, Nine seni bekliyor' : '';
        }
      }
      const marker = visit === 'nine' ? idx < 6 : !game.hasMet(visit);
      return { text, dest, marker, y };
    }
    // Pano yeni açıldıysa bir kez göster.
    if (game.boardUnlocked() && !s.learned.includes('board') && where === 'out' && idx > 2 && idx <= BOARD_STORY_INDEX) {
      return { text: 'Pazarın yanında sipariş panosu açıldı!', dest: BOARD_POS, marker: true, y: 3.6 };
    }
    // Aktif görev: önce Nine'ninki, sonra misafirlerinki.
    const active = givers.filter((g) => game.questState(g).status === 'active');
    const focus = picked && active.includes(picked) ? picked : active[0];
    if (!focus) return NO_GUIDE;
    const gd = goalDest(game.quest(focus), plotPh, treePh, nowMs);
    // İlk işlerde ve yeni bir yer açan işlerde ne yapılacağı yazıyla da söylenir.
    const story = focus === 'nine' && game.inStory() && (idx < 11 || OPENS.has(game.quest('nine').goal.type));
    if (gd.in !== where && where !== 'out') {
      return { text: story && idx <= 2 && where === 'house' ? 'Görevi yapmak için dışarı çık' : '', dest: exitOf(where), marker: story, y: 1.6 };
    }
    // İpucu metni yalnızca hikâye görevlerinde ve görev bitmemişken.
    const pr = game.questProgress(focus);
    const tip = story && game.inStory() && pr.progress < pr.count ? gd.tip ?? '' : '';
    return { text: tip, dest: gd.dest, marker: story, y: gd.y, sow: gd.sow };
  };
  if (wasReset) setTimeout(() => hud.toast('Yeni sürüm! Test kaydı sıfırdan başladı', true), 600);

  // --- Kayıt ---
  let noSave = false; // kayıt silinip sayfa yenilenirken eski durum geri yazılmasın
  const save = () => { if (!noSave) saveState(game.state); };
  setInterval(save, 15000);
  // Her değişiklikten kısa süre sonra kaydet (gömülü sayfada pagehide her zaman gelmez).
  let saveTimer = 0;
  game.events.on('changed', () => {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(save, 1000);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else resumeAudio(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hud.escape(); });
  window.addEventListener('pagehide', save);

  // --- Debug / test kancaları ---
  let debugEl: HTMLDivElement | null = null;
  const setFps = (on: boolean) => {
    if (on && !debugEl) {
      debugEl = document.createElement('div');
      debugEl.className = 'debug';
      uiRoot.appendChild(debugEl);
    } else if (!on && debugEl) {
      debugEl.remove();
      debugEl = null;
    }
  };
  setFps(debug);

  // --- Admin paneli (yalnız Test kaydında) ---
  const reloadTo = (q: string) => {
    const ps = new URLSearchParams(q);
    if (debug) ps.set('debug', '');
    if (noPopups) ps.set('nopop', '');
    const qs = ps.toString().replace(/=(&|$)/g, '$1');
    location.href = location.pathname + (qs ? `?${qs}` : '');
  };
  const adminSkip = (sec: number) => { skipTime(sec); save(); };
  const openAdmin = () => {
    sfx.tap();
    hud.openAdmin({
      slot: getSlot(),
      level: (n) => admin.levelTo(game, n),
      chapter: (n) => admin.levelTo(game, CHAPTERS[n - 1].level),
      coins100: () => admin.give(game, { coins: 100 }),
      coins1000: () => admin.give(game, { coins: 1000 }),
      gems: () => admin.give(game, { gems: 10 }),
      wood: () => admin.give(game, { wood: 20 }),
      hearts: () => admin.give(game, { hearts: 10 }),
      fill: () => { admin.fillBasket(game); refreshBasket(); },
      empty: () => { admin.emptyBasket(game); refreshBasket(); },
      skip: adminSkip,
      day: () => skipDay(),
      qready: () => { admin.questReady(game, 'nine'); },
      qskip: () => { admin.storySkip(game); },
      daily: () => admin.resetDaily(game),
      guests: () => { for (const g of game.givers()) if (g !== 'nine') admin.questReady(game, g); },
      fps: () => !!debugEl,
      toggleFps: () => setFps(!debugEl),
      gfx: () => TIER_NAMES[qualityTier()],
      toggleGfx: () => cycleQuality(),
      friendList: () => FRIEND_IDS.filter((id) => game.hasMet(id))
        .map((id) => ({ id, name: nameOf(id).split(' ').pop()!, hearts: friends.friendHearts(game.state, id) })),
      friendHeart: (id) => { friends.adminHeart(game, id); save(); hud.toast(`${ICONS.heart} ${nameOf(id)} ile yeni kalp! Sahnesi bir sonraki sohbette`, true); },
      giftReset: () => { friends.adminResetGifts(game); save(); hud.toast(`${ICONS.gift} Bugünkü sohbet ve hediye hakları yenilendi`); },
      clockText: () => (getOffset() < 60_000 ? 'gerçek saat' : `+${formatDuration(getOffset() / 1000)} ileri`),
      switchSlot: () => { save(); noSave = true; reloadTo(''); },
      resetSlot: () => { noSave = true; clearSave(); reloadTo(`slot=${getSlot()}`); },
      luck: () => admin.toggleLuck(game),
      mastery: () => admin.masteryUp(game),
      weekDone: () => admin.weekDone(game),
      newWeek: () => admin.newWeek(game),
      trader: () => admin.callTrader(game),
      login: () => { admin.resetLogin(game); hud.closeShop(); setTimeout(() => autoPopups(true), 200); },
      // Mevsim değişince dünyanın renkleri yeniden kurulur: kaydet ve yeniden yükle.
      season: () => { admin.cycleSeason(game); game.state.cal.seen = seasonDef(game.state, now()).id; save(); noSave = true; reloadTo(`slot=${getSlot()}`); },
      fest: () => { admin.cycleFestival(game); save(); noSave = true; reloadTo(`slot=${getSlot()}`); },
      festDone: () => admin.festDone(game),
      wear: () => admin.wearNext(game),
    });
  };
  if (testSlot) hud.onAdmin = openAdmin;
  else hud.removeAdmin();
  (window as unknown as { __farm: unknown }).__farm = {
    game,
    gfx: { scene, sun, surf: surfUniforms, renderer },
    portraits: portraitCache,
    /** Yapım aracı: modelleri oyunun ışığında, boş bir zeminde yan yana gösterir (tests/e2e/look.mjs). */
    showModels: (names: string[], gap = 0) => {
      for (const o of scene.children) if (!(o as THREE.Light).isLight && o !== sun.target) o.visible = false;
      const g = new THREE.Group();
      const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), toon(0x8fd16a));
      ground.receiveShadow = true;
      g.add(ground);
      let x = 0;
      const sizes = names.map((n) => modelGeo(n).boundingSphere!.radius);
      const total = sizes.reduce((a, b) => a + 2 * b + gap, 0);
      names.forEach((n, i) => {
        const m = vcMesh(modelGeo(n), toon(0xffffff, { vertexColors: true }));
        m.position.set(x + sizes[i] - total / 2, 0, 0);
        x += 2 * sizes[i] + gap;
        g.add(m);
      });
      scene.add(g);
      return total;
    },
    models: modelNames,
    /** Yapım aracı: kapıya yürümeden sahne değiştirir. */
    go: (to: Where) => switchScene(to, { out: SPAWN, house: INTERIOR_ENTRY, dairy: DAIRY_ENTRY, basement: BASEMENT_ENTRY }[to], Math.PI),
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
    dairy: DAIRY_FRONT,
    dairyExit: DAIRY_EXIT,
    board: BOARD_FRONT,
    get boardOpen() { return hud.boardOpen; },
    basketCap: () => basketCapacity(game.state),
    get panel() { return hud.livePanel; },
    tentPos: FEST_FRONT,
    traderPos: TRADER_POS,
    get traderHere() { return trader.root.visible; },
    get tentUp() { return tent.group.visible; },
    get modalOpen() { return hud.shopOpen; },
    popups: () => autoPopups(true),
    book: (tab: BookTab) => openBook(tab),
    trade: () => openTrader(),
    trapdoor: TRAPDOOR_POS,
    heartFront: HEART_FRONT,
    basementExit: BASEMENT_EXIT,
    bridge: BRIDGE_FRONT,
    factoryFront: (id: FactoryId) => factoryFront(id),
    get valleyOpen() { return valley.isOpen; },
    cowFront: COW_FRONT,
    guestPos: (id: string) => guestPos(id),
    get where() { return where; },
    get inside() { return where === 'house'; },
    get switching() { return switching; },
    get dialogOpen() { return dialog.isOpen; },
    get compassVisible() { return compass.group.visible; },
    get hasChoices() { return dialog.hasChoices; },
    get guests() { return [...critters.keys()]; },
    get questsHidden() { return hudRoot.querySelector('.quest-list')?.classList.contains('hidden') ?? false; },
    advance: () => dialog.advance(),
    choose: (i: number) => dialog.choose(i),
    walkTo: (x: number, z: number) => { autoWalk = new THREE.Vector3(x, 0, z); },
    get walking() { return autoWalk !== null; },
    /** Yeni oyuncuya o an gösterilen: ipucu yazısı ve okun hedefi (tests/e2e/ilk.mjs). */
    get guide() { return { text: shownGuide.text, dest: shownGuide.dest && { x: shownGuide.dest.x, z: shownGuide.dest.z } }; },
    skip: (sec: number) => { skipTime(sec); save(); },
    get clock() { return now(); },
    plotLeft: (i: number) => { const ph = plotPhase(game.state, game.state.plots[i], now()); return ph.kind === 'growing' ? ph.secondsLeft : -1; },
    skipDay,
    action: () => hud.runPrimary(),
    target: () => findTarget(),
    screenOf: (v: { x: number; y?: number; z: number }) => toScreen(new THREE.Vector3(v.x, v.y ?? 0, v.z)),
    save,
    renderer,
    scene,
    get activeScene() { return activeScene(); },
    tweens: () => activeTweenCount(),
    shaking: () => rig.shaking,
    /** Yapım aracı: döngüyü durdurup sabit adımla kare kare oynatır (null: olağan akışa döner). tests/e2e/gezi.mjs film */
    step: (dt: number | null) => {
      renderer.setAnimationLoop(dt === null ? frame : null);
      if (dt === null) return;
      stepDt = dt; frame(); stepDt = null;
    },
  };

  // --- Döngü ---
  // THREE.Clock r183'ten beri kullanımdan kalktı; Timer + sayfa görünürlüğü (sekme dönüşünde dev dt yok).
  const timer = new THREE.Timer();
  timer.connect(document);
  let time = 0;
  let fpsAcc = 0, fpsFrames = 0, fps = 0;
  let stepDt: number | null = null;
  let shownGuide: Guide = NO_GUIDE;
  const move = new THREE.Vector3();
  const tmpArrow = new THREE.Vector3();
  const tmpFollow = new THREE.Vector3();

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    setOutlineResolution(renderer);
    rig.camera.aspect = w / h;
    // Dikey telefonda biraz daha geniş görüş.
    rig.camera.fov = w < h ? 52 : 38;
    rig.camera.updateProjectionMatrix();
    if (where !== 'out') rig.frameRoom(ROOM_FRAME[where]);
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

  /** Görev verenin başında bekleme balonu (yeni rica ya da ödül). */
  const giverBubble = (g: GiverId) => {
    const gift = game.giverStatus(g) === 'ready' || game.deliverable(g) || game.doneEarly(g) || game.awaitsVisit(g);
    return `<div class="bubble icon-bubble">${gift ? ICONS.gift : '<b class="exclaim">!</b>'}</div>`;
  };

  let metaCheck = -10;
  const traderObstacle = [{ x: TRADER_POS.x, z: TRADER_POS.z, r: 0.55 }];
  const frame = () => {
    timer.update();
    const rawDt = stepDt ?? Math.max(timer.getDelta(), 0);
    watchQuality(rawDt);
    const dt = Math.min(rawDt, 0.05);
    time += dt;
    timeUniform.value = time;
    const nowMs = now();
    chopCooldown = Math.max(0, chopCooldown - dt);

    input.poll();
    const inp = input.consume();
    if (inp.zoom !== 1) rig.zoom(inp.zoom);
    const frozen = hud.shopOpen || dialog.isOpen || switching || talkWalk;
    if (!frozen) hud.setNearMarket(where === 'out' && Math.min(player.position.distanceTo(MARKET_FRONT), player.position.distanceTo(MARKET_POS)) < 3.2);
    // Sepet ilk kez dolunca bir kez: dükkândaki Büyük Sepet'i hatırlat (seviyesi yetiyorsa).
    if (!toldFull && basketCount(game.state) >= basketCapacity(game.state)) {
      toldFull = true;
      if (biggerBasketReady()) hud.toast(`${ICONS.basket} Sepet doldu! Dükkânda <b>Büyük Sepet</b> var`);
    }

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
    player.attentive = frozen;
    player.update(dt, move, moveSpeed(game.state), time);

    // Çarpışma: engellerden it, alan sınırında tut.
    const p = player.position;
    if (where === 'house') {
      pushOut(interior.obstacles);
      if (trapdoor.root.visible) pushOut(trapdoor.obstacles);
      // Alçak ön duvar da duvardır; yalnız kapı aralığında eşiğe kadar gidilir.
      const r = Math.hypot(p.x, p.z);
      if (r > ROOM_WALK_R && !(p.z > 0 && Math.abs(p.x) < 0.7)) { p.x *= ROOM_WALK_R / r; p.z *= ROOM_WALK_R / r; }
      p.z = Math.min(p.z, 5.5);
    } else if (where === 'dairy') {
      pushOut(dairy.obstacles);
      p.x = THREE.MathUtils.clamp(p.x, AISLE.minX, AISLE.maxX);
      p.z = THREE.MathUtils.clamp(p.z, AISLE.minZ, AISLE.maxZ);
    } else if (where === 'basement') {
      pushOut(basement.obstacles);
      const r = Math.hypot(p.x, p.z);
      if (r > BASEMENT_WALK_R) { p.x *= BASEMENT_WALK_R / r; p.z *= BASEMENT_WALK_R / r; }
    } else {
      pushOut(outsideObstacles);
      if (tent.group.visible) pushOut(tent.obstacles);
      if (trader.root.visible) pushOut(traderObstacle);
      clampWalk(p, game.bridgeOpen());
    }
    player.setGround(where === 'out' ? groundAt(p.x, p.z, (i) => !!game.state.plots[i]?.unlocked) : 0);

    // Kamerayı önce güncelle: ekrana bağlı butonlar aynı karede doğru yerde dursun.
    const chatting = !!talking && (dialog.isOpen || talkWalk);
    rig.lookAhead = where !== 'out' || chatting ? 0 : window.innerWidth > window.innerHeight ? 2.4 : 0.8;
    // Konuşurken kamera oyuncu ile konuşulanın ortasına bakar.
    // Konuşma kutusu onları örtüyorsa kamera biraz aşağı kayar, ikisi de kutunun üstünde kalır.
    let follow = p;
    if (chatting) {
      const np = npcPos(talking!);
      const front = p.z > np.z ? p : np, back = p.z > np.z ? np : p;
      if (dialog.isOpen) {
        const feet = toScreen(tmpArrow.copy(front).setY(0)).y, head = toScreen(tmpArrow.copy(back).setY(1.8)).y;
        const room = dialog.top() - feet;
        if (room < 6 && head > 24) talkShift = Math.min(6, talkShift + dt * 5);
        else if (room > 90) talkShift = Math.max(0, talkShift - dt * 3);
      }
      follow = tmpFollow.copy(p).lerp(np, 0.5).setZ(Math.max(p.z, np.z) + 0.6 + talkShift);
    } else talkShift = 0;
    rig.update(dt, follow, chatting);
    rig.camera.updateMatrixWorld();

    const s = game.state;
    const plotPh = s.plots.map((pl) => plotPhase(s, pl, nowMs));
    const treePh = s.trees.map((t) => treePhase(s, t, nowMs));
    const target = frozen ? null : findTarget();
    const coopPh = coopPhase(s.coop, nowMs, herdMultiplier(s, 'egg'));
    const milkK = herdMultiplier(s, 'milk');
    const cowPh = s.dairy.cows.map((c) => cowPhase(c, nowMs, milkK));

    if (where === 'out') {
      plotPh.forEach((ph, i) => {
        plots[i].update(ph, time);
        const isTarget = target?.kind === 'plot' && target.index === i;
        plots[i].setHighlighted(isTarget, time);
        const top = PLOT_POSITIONS[i].clone().setY(ph.kind === 'ripe' ? 1.5 : 1.1);
        if (isTarget) labels.remove(`p${i}`); // eylem butonları zaten orada
        else if (ph.kind === 'ripe') labels.set(`p${i}`, top, `<div class="bubble icon-bubble">${cropIcon(ph.cropId)}</div>`, 'ripe');
        else if (ph.kind === 'growing') labels.set(`p${i}`, top, `<div class="bubble"><span class="timer-bar"><i style="width:${(ph.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
        else if (ph.kind === 'locked' && i < FARM_PLOT_COUNT && game.nextLockedPlot() === i) {
          const lv = PLOT_UNLOCK_LEVELS[i] ?? 1;
          labels.set(`p${i}`, PLOT_POSITIONS[i].clone().setY(1.6), game.state.level < lv
            ? `<div class="bubble">${ICONS.lock}Sv ${lv}</div>`
            : `<div class="bubble">${ICONS.lock}${ICONS.coin}${PLOT_UNLOCK_COSTS[i]} ${ICONS.wood}${PLOT_UNLOCK_WOOD[i]}</div>`, 'lock');
        }
        else labels.remove(`p${i}`);
      });
      coop.setLevel(s.coop.level);
      coop.update(coopPh, time, dt, p);
      coop.setHighlighted(target?.kind === 'coop', time);
      const coopTop = COOP_POS.clone().setY(4.1);
      if (target?.kind === 'coop') labels.remove('coop');
      else if (coopPh.kind === 'ready') labels.set('coop', coopTop, `<div class="bubble icon-bubble">${ICONS.egg}</div>`, 'ripe');
      else if (coopPh.kind === 'producing') labels.set('coop', coopTop, `<div class="bubble">${ICONS.egg}<span class="timer-bar"><i style="width:${(coopPh.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
      else if (!game.coopUnlocked()) labels.set('coop', COOP_POS.clone().setY(2.2), `<div class="bubble">${ICONS.lock}Sv ${COOP_UNLOCK_LEVEL}</div>`, 'lock');
      else labels.set('coop', COOP_POS.clone().setY(2.2), `<div class="bubble icon-bubble">${ICONS.coop}</div>`, 'ripe');
      // Mandıra: kilit, ilk inek daveti ya da sağılmayı bekleyen inek sayısı
      const barnTop = BARN_POS.clone().setY(5.9);
      const readyCows = cowPh.filter((c) => c.kind === 'ready').length;
      if (target?.kind === 'dairy') labels.remove('barn');
      else if (!game.dairyUnlocked()) labels.set('barn', BARN_POS.clone().setY(4.4).setZ(BARN_POS.z + 2.4), `<div class="bubble">${ICONS.lock}Sv ${DAIRY_UNLOCK_LEVEL}</div>`, 'lock');
      else if (readyCows) labels.set('barn', barnTop, `<div class="bubble">${ICONS.milk}×${readyCows}</div>`, 'ripe');
      else if (s.dairy.cows.length === 0) labels.set('barn', barnTop, `<div class="bubble icon-bubble">${ICONS.cow}</div>`, 'ripe');
      else labels.remove('barn');
      // Sipariş panosu: kâğıtlar siparişleri gösterir; teslim edilebilen varsa balon
      if (game.boardUnlocked()) {
        const bs = game.board();
        board.setNotes(bs.slots.map((sl, i): NoteState => (!sl.order ? 'empty' : game.canDeliverOrder(i) ? 'ready' : sl.order.until ? 'urgent' : 'order')));
      }
      board.update(time);
      board.setHighlighted(target?.kind === 'board', time);
      const readyOrd = game.readyOrders();
      if (target?.kind === 'board') labels.remove('board');
      else if (!game.boardUnlocked()) labels.set('board', BOARD_POS.clone().setY(2.0).setZ(BOARD_POS.z + 0.4), `<div class="bubble">${ICONS.lock}Sv ${BOARD_UNLOCK_LEVEL}</div>`, 'lock');
      else if (readyOrd) labels.set('board', BOARD_POS.clone().setY(3.7), `<div class="bubble">${ICONS.board}✓${readyOrd}</div>`, 'ripe');
      else labels.remove('board');
      // Dükkân: alınabilecek bir güçlendirme varsa balon (ilk aşamalarda öne çıksın). İlk rica bitmeden çıkmaz:
      // başlangıç altını tohum içindir, balon oyuncuyu onu dükkânda harcamaya çağırmasın.
      const affordable = game.questState('nine').index > 0 && s.coins >= (cheapestUpgrade(s) ?? Infinity);
      if (target?.kind === 'shop' || !affordable) labels.remove('shop');
      else labels.set('shop', SHOP_POS.clone().setY(4.3), `<div class="bubble icon-bubble shop-bubble">${ICONS.shop}<b>↑</b></div>`, s.learned.includes('shop') ? 'timer' : 'ripe');
      // Arka Vadi: köprü kilidi, vadi tarlaları, atölyeler
      const bridgeOpen = game.bridgeOpen();
      if (!bridgeOpen && target?.kind !== 'bridge') {
        labels.set('bridge', BRIDGE_FRONT.clone().setY(2.3), `<div class="bubble">${ICONS.lock}${game.heartUnlocked() ? ICONS.heart : `Sv ${HEART_LEVEL}`}</div>`, 'lock');
      } else labels.remove('bridge');
      const lockedValley = bridgeOpen && s.plots.slice(FARM_PLOT_COUNT).some((pl) => !pl.unlocked);
      if (lockedValley) {
        const c = new THREE.Vector3((VALLEY_FIELD_BOUNDS.minX + VALLEY_FIELD_BOUNDS.maxX) / 2, 1.4, VALLEY_FIELD_BOUNDS.maxZ - 0.6);
        labels.set('vfield', c, `<div class="bubble">${ICONS.lock}${ICONS.shore}Kıyı kökü</div>`, 'lock');
      } else labels.remove('vfield');
      for (const d of FACTORIES) {
        const v = workshops[d.id];
        const f = s.factories[d.id];
        v.setBuilt(f.built);
        const st = f.built ? factoryStatus(f, nowMs) : null;
        v.setWorking(!!st?.working);
        const hl = target?.kind === 'factory' && target.id === d.id;
        v.setHighlighted(hl);
        v.update(time, dt);
        const key = `f-${d.id}`;
        const top = FACTORY_POS[d.id].clone().setY(v.top);
        const cur = f.queue.find((j) => j.endsAt > nowMs);
        if (hl || !bridgeOpen) labels.remove(key);
        else if (!f.built) {
          if (game.factoryUnlocked(d.id)) labels.set(key, FACTORY_POS[d.id].clone().setY(2.6), `<div class="bubble icon-bubble">${cropIcon(d.id)}</div>`, 'ripe');
          else labels.set(key, FACTORY_POS[d.id].clone().setY(2.2), `<div class="bubble">${ICONS.lock}Sv ${d.level}</div>`, 'lock');
        } else if (st!.ready) {
          const out = RECIPE_BY_ID[f.queue.find((j) => j.endsAt <= nowMs)!.recipe]?.output ?? '';
          labels.set(key, top, `<div class="bubble">${cropIcon(out)}×${st!.ready}</div>`, 'ripe');
        } else if (cur) {
          labels.set(key, top, `<div class="bubble">${cropIcon(RECIPE_BY_ID[cur.recipe]?.output ?? '')}<span class="timer-bar"><i style="width:${(st!.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
        } else labels.remove(key);
      }
      treePh.forEach((ph, i) => {
        trees[i].update(ph, time);
        trees[i].setHighlighted(target?.kind === 'tree' && target.index === i && ph.kind === 'standing', time);
      });
      // Mantar evin üstünde: içeride seni bekleyen biri varsa balon
      const inHouse = game.givers().filter((g) => giverHome(g) === 'house' && (game.needsVisit(g) || game.awaitsVisit(g)));
      if (inHouse.length && target?.kind !== 'door') {
        const gift = inHouse.some((g) => game.giverStatus(g) === 'ready' || game.deliverable(g) || game.doneEarly(g) || game.awaitsVisit(g));
        labels.set('house', HOUSE_POS.clone().setY(6.4), `<div class="bubble icon-bubble">${gift ? ICONS.gift : ICONS.talk}</div>`, 'ripe');
      } else labels.remove('house');
    } else if (where === 'house') {
      if (!dialog.isOpen && (game.needsVisit('nine') || game.awaitsVisit('nine'))) labels.set('nine', NINE_POS.clone().setY(2.0), giverBubble('nine'), 'ripe');
      else labels.remove('nine');
      // Nine konuşmuyorken oyuncuyu gözüyle takip eder
      if (!dialog.isOpen) nine.lookAt(player.position.distanceTo(NINE_POS) < 5 ? player.position : NINE_POS.clone().setZ(NINE_POS.z + 3));
      // Bodrum kapağı: henüz inilmediyse merak balonu
      trapdoor.root.visible = game.heartUnlocked();
      trapdoor.setHighlighted(target?.kind === 'trapdoor');
      if (game.heartUnlocked() && !s.heart.visited && target?.kind !== 'trapdoor') labels.set('trap', TRAPDOOR_POS.clone().setY(1.3), `<div class="bubble icon-bubble">${ICONS.cellar}</div>`, 'ripe');
      else labels.remove('trap');
    } else if (where === 'basement') {
      basement.setHighlighted(target?.kind === 'heart');
      const fill = game.openBaskets().some((b) => (game.basketLines(b.key) ?? []).some((l) => game.canOffer(b.key, l.id)));
      if (target?.kind !== 'heart' && fill) labels.set('heart', HEART_POS.clone().setY(3.3), `<div class="bubble icon-bubble">${ICONS.heart}</div>`, 'ripe');
      else labels.remove('heart');
    } else {
      dairy.cows.forEach((cv, i) => {
        const owned = i < s.dairy.cows.length;
        cv.setOwned(owned);
        const ph = owned ? cowPh[i] : null;
        cv.update(ph, time, dt, p);
        const key = `cow${i}`;
        const def = COWS[i];
        if (target?.kind === 'cow' && target.index === i) labels.remove(key);
        else if (ph?.kind === 'ready') labels.set(key, cowTop(i), `<div class="bubble icon-bubble">${ICONS.milk}</div>`, 'ripe');
        else if (ph?.kind === 'producing') labels.set(key, cowTop(i), `<div class="bubble">${ICONS.milk}<span class="timer-bar"><i style="width:${(ph.progress * 100).toFixed(0)}%"></i></span></div>`, 'timer');
        else if (!owned && s.level < def.minLevel) labels.set(key, cowTop(i, 1.3), `<div class="bubble">${ICONS.lock}Sv ${def.minLevel}</div>`, 'lock');
        else if (!owned && i === game.nextCow()) labels.set(key, cowTop(i, 1.3), `<div class="bubble">${ICONS.cow}${coinChip(def.price)}</div>`, 'lock');
        else labels.remove(key);
      });
    }

    // Gezgin tüccar ve festival çadırı (saniyede bir kontrol)
    if (time - metaCheck > 1) {
      metaCheck = time;
      const here = !!meta.traderVisit(game);
      if (here !== trader.root.visible) {
        trader.root.visible = here;
        if (here && where === 'out') { trader.popIn(); if (!noPopups) hud.toast(`${ICONS.trader} <b>${TRADER_NAME}</b> pazara geldi!`, true); }
      }
      tent.group.visible = !!meta.festival(game);
      if (!noPopups) autoPopups();
    }
    if (where === 'out' && trader.root.visible) {
      trader.update(dt, time);
      trader.lookAt(p.distanceTo(TRADER_POS) < 4.5 ? p : TRADER_POS.clone().setZ(TRADER_POS.z + 3));
      if (target?.kind !== 'trader') labels.set('trader', TRADER_POS.clone().setY(2.0), `<div class="bubble icon-bubble">${ICONS.trader}</div>`, 'ripe');
      else labels.remove('trader');
    } else labels.remove('trader');
    if (where === 'out' && tent.group.visible && target?.kind !== 'tent') {
      const ready = meta.pendingRewards(game);
      labels.set('tent', FEST_POS.clone().setY(4.3), `<div class="bubble">${ICONS.token}${ready ? `✓${ready}` : game.state.fest.tokens}</div>`, ready ? 'ripe' : 'timer');
    } else labels.remove('tent');
    if (weather && where === 'out') weather.update(dt, p, time);
    if (where === 'out') {
      ambient.update(time, dt, p);
      // Akşam ve gece uzaktan cırcır böceği (kışın susar).
      cricketIn -= dt;
      if (cricketIn <= 0) {
        cricketIn = 3 + Math.random() * 7;
        const h = localHour();
        if ((h >= 19 || h < 5) && season.id !== 'winter') sfx.cricket(0.5 + Math.random() * 0.5);
      }
    }

    // Misafirler: yakındaysa oyuncuya bakar; bir isteği varsa başında balon
    for (const [id, c] of critters) {
      const home = guestHome(id);
      c.update(dt, time);
      if (home !== where) continue;
      const gp = guestPos(id);
      if (talking !== id) c.lookAt(p.distanceTo(gp) < 4.5 ? p : gp.clone().add(new THREE.Vector3(Math.sin(guestRestFacing(id)), 0, Math.cos(guestRestFacing(id)))));
      const show = !dialog.isOpen && !(target?.kind === 'guest' && target.id === id) && (game.needsVisit(id) || !game.hasMet(id) || game.awaitsVisit(id));
      if (show) labels.set(`g-${id}`, gp.setY(npcTop(id) + 0.45), giverBubble(id), 'ripe');
      else labels.remove(`g-${id}`);
    }

    const ctx = actionsFor(
      target,
      target?.kind === 'plot' ? plotPh[target.index] : null,
      target?.kind === 'tree' ? treePh[target.index] : null,
      coopPh,
      target?.kind === 'cow' ? cowPh[target.index] ?? null : null,
    );
    hud.setActions(frozen ? '' : ctx.title, frozen ? [] : ctx.actions);
    if (target) {
      let anchor: THREE.Vector3;
      switch (target.kind) {
        case 'plot': anchor = PLOT_POSITIONS[target.index].clone().setY(2.1); break;
        case 'tree': anchor = TREE_SPOTS[target.index].clone().setY(treePh[target.index].kind === 'standing' ? 3.9 : 1.4); break;
        case 'market': anchor = MARKET_POS.clone().setY(4.4); break;
        case 'shop': anchor = SHOP_POS.clone().setY(4.4); break;
        case 'board': anchor = BOARD_POS.clone().setY(3.5); break;
        case 'coop': anchor = COOP_POS.clone().setY(3.9); break;
        case 'door': anchor = HOUSE_POS.clone().setZ(HOUSE_POS.z + 2.4).setY(3.0); break;
        case 'dairy': anchor = BARN_POS.clone().setZ(BARN_POS.z + 2.4).setY(4.2); break;
        case 'exit': anchor = EXIT_POS.clone().setY(1.8); break;
        case 'dexit': anchor = DAIRY_EXIT.clone().setY(1.8); break;
        case 'nine': anchor = NINE_POS.clone().setY(2.2); break;
        case 'guest': anchor = guestPos(target.id).setY(npcTop(target.id) + 0.4); break;
        case 'cow': anchor = cowTop(target.index, 2.2); break;
        case 'trapdoor': anchor = TRAPDOOR_POS.clone().setY(1.5); break;
        case 'bexit': anchor = BASEMENT_EXIT.clone().setY(1.8); break;
        case 'heart': anchor = HEART_POS.clone().setY(3.2); break;
        case 'bridge': anchor = BRIDGE_FRONT.clone().setY(2.4); break;
        case 'factory': anchor = FACTORY_POS[target.id].clone().setY(4.6); break;
        case 'trader': anchor = TRADER_POS.clone().setY(2.3); break;
        case 'tent': anchor = FEST_POS.clone().setY(4.4); break;
      }
      const a = toScreen(anchor);
      const head = toScreen(tmpArrow.copy(p).setY(1.75)), foot = toScreen(tmpArrow.copy(p).setY(-0.1));
      const half = Math.max(16, (foot.y - head.y) * 0.3);
      hud.placeActions(a.x, a.y, { left: head.x - half, right: head.x + half, top: head.y, bottom: foot.y });
    }
    if (inp.action) {
      if (dialog.isOpen) {
        if (dialog.hasChoices) dialog.tapChoice(0);
        else dialog.advance();
      } else if (!frozen) hud.pressPrimary();
    }
    if (!frozen) watchDeliveries();
    // Bekleyen kart: ortalık yarım saniye sakinse açılır.
    freeFor = busyNow() ? 0 : freeFor + dt;
    if (cardQueue.length && freeFor > 0.5) { freeFor = 0; cardQueue.shift()!(); }

    const gd = shownGuide = frozen ? NO_GUIDE : guide(plotPh, treePh, nowMs);
    hud.hint(gd.text);
    const destDist = gd.dest ? Math.hypot(gd.dest.x - p.x, gd.dest.z - p.z) : 0;
    if (gd.dest && gd.marker && gd.y > 0 && !(target && destDist < 2.2)) {
      labels.set('arrow', tmpArrow.copy(gd.dest).setY(gd.y), `<div class="arrow-ic">${ICONS.pointer}</div>`, 'arrow');
    } else labels.remove('arrow');
    // Karakterin yanındaki yön oku: yeni oyuncu tüm yerleri öğrenene kadar; sonra tanıtan görevde ve seçilen kartta.
    if (compass.group.parent !== activeScene()) activeScene().add(compass.group);
    compass.update(dt, time, p, gd.dest, (!game.knowsAllPlaces() || !!hud.pickedGiver || (gd.marker && game.inStory())) && !frozen && destDist > (where !== 'out' ? 1.6 : 3.2));

    updateTweens(dt);
    particlesOut.update(dt);
    particlesIn.update(dt);
    particlesDairy.update(dt);
    particlesCellar.update(dt);
    if (where === 'house') interior.update(time, dt);
    else if (where === 'dairy') dairy.update(time, dt);
    else if (where === 'basement') basement.update(time, dt);
    else {
      env.update(time, dt);
      house.update(time, dt);
    }
    hud.update();
    renderer.render(activeScene(), rig.camera);
    labels.update(rig.camera, window.innerWidth, window.innerHeight, hud.blocks());

    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
    if (debugEl) {
      const info = renderer.info.render;
      debugEl.textContent = `FPS ${fps.toFixed(0)}${` (${TIER_NAMES[qualityTier()]})`}\ndraw ${info.calls}\ntris ${(info.triangles / 1000).toFixed(1)}k`;
    }
  };
  renderer.setAnimationLoop(frame);
  // İlk kareler çizilince perde açılır.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    curtain.classList.add('out');
    setTimeout(() => curtain.remove(), 400);
    void warmRooms();
  }));
  /** İç mekânların gölgelendiricileri oyun oynanırken arkada derlenir: kapıdan ilk girişte ekran donmaz. */
  async function warmRooms(): Promise<void> {
    for (const w of ['house', 'dairy', 'basement'] as const) {
      await new Promise((r) => setTimeout(r, 500));
      if (where === w) continue;
      await renderer.compileAsync(sceneOf(w), rig.camera).catch(() => { /* ilk girişte derlenir */ });
    }
  }
}

boot().catch((e) => {
  console.error(e);
  const curtain = document.getElementById('boot');
  if (!curtain) return;
  curtain.hidden = false;
  curtain.innerHTML = '<p>Oyun açılamadı. Kaydın duruyor.</p><button>Yeniden dene</button>';
  curtain.querySelector('button')!.addEventListener('click', () => location.reload());
});

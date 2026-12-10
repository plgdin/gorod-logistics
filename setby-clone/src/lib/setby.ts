import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText, Flip, CustomEase);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) =>
  scope.querySelector(sel) as T | null;

const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) =>
  Array.from(scope.querySelectorAll(sel)) as T[];

const must = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) => {
  const el = $(sel, scope);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el as unknown as T;
};

const splitWords = (target: string | Element) =>
  new SplitText(target, { type: "words", mask: "words", wordsClass: "w" });

const splitChars = (target: string | Element) =>
  new SplitText(target, { type: "chars", mask: "chars", charsClass: "c" });

/** Ray-casting point-in-polygon test. */
function pointInPolygon(x: number, y: number, points: Array<[number, number]>) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function preloadImages(sources: string[], timeout: number) {
  const loads = sources.map(
    (src) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = src;
        img.decode?.().then(() => resolve(), () => resolve());
      }),
  );
  return Promise.race([Promise.all(loads), wait(timeout)]);
}

/* ------------------------------------------------------------------ */
/* Geometry constants measured from the reference                      */
/* ------------------------------------------------------------------ */

/** Silhouette of the cargo container + shadow, in 2564x1661 frame space. */
const SILHOUETTE: Array<[number, number]> = [
  [1555.5, 449.5],
  [1555.5, 466.5],
  [605.5, 650.5],
  [567.5, 642],
  [531.5, 645.5],
  [530, 650.5],
  [516.5, 1328.5],
  [570, 1328.5],
  [984.5, 1389],
  [2062.5, 1276.5],
  [2062.5, 1231.5],
  [2052, 562.5],
  [1601.5, 441],
];

/** Anchor inside the silhouette used when growing the worker cut-out. */
const ANCHOR: [number, number] = [1290, 915];

/** Cargo wrapper box relative to the frame. */
const CARGO_BOX = { left: -91, top: -138.4, width: 2762, height: 1841.6 };

/** Container proportions used to place the cargo on load. */
const STACK = { width: 2882, height: 1921.568, cx: 1230, cy: 0.421, stackTop: -0.015, bodyBottom: 0.83 };

const STACK_LAYOUT_MQ = "(max-width: 767px), (max-width: 1100px) and (orientation: portrait)";
const PREVIEW_MQ = "(max-width: 767px), (hover: none), (max-width: 1100px) and (orientation: portrait)";

const CARD_ROTATIONS = [1.08, -3.06, 2.83, -1.3];

const isStackLayout = () => window.matchMedia(STACK_LAYOUT_MQ).matches;
const hasFinePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ------------------------------------------------------------------ */
/* Context shared across the scene builders                            */
/* ------------------------------------------------------------------ */

type SiteContext = {
  lenis: Lenis | null;
  reduceMotion: boolean;
  lock: () => void;
  unlock: () => void;
};

/* ------------------------------------------------------------------ */
/* Loader                                                              */
/* ------------------------------------------------------------------ */

type LoaderIntro = { root: HTMLElement; minDuration: Promise<void> };

function playLoaderIn(reduceMotion: boolean): LoaderIntro {
  const root = must("[data-loader]");
  const logo = must(".loader__logo", root);
  const pieces = $$(".loader__piece", root);
  const tag = must(".loader__tag span", root);
  const unit = () => logo.offsetWidth / 888;

  if (reduceMotion) return { root, minDuration: Promise.resolve() };

  const canMerge = pieces.length >= 3;
  if (canMerge) {
    gsap.set(pieces[0], { x: () => -187 * unit() });
    gsap.set(pieces[2], { x: () => 117 * unit() });
  }

  const tl = gsap.timeline({ delay: 0.15 });
  tl.from(pieces, { yPercent: 105, duration: 0.95, ease: "reveal", stagger: 0.09 }, 0)
    .from(tag, { yPercent: 115, duration: 0.85, ease: "reveal" }, 0.3);
  if (canMerge) tl.to([pieces[0], pieces[2]], { x: 0, duration: 0.8, ease: "inout" }, 1.1);

  const minDuration = new Promise<void>((resolve) => {
    tl.eventCallback("onComplete", () => {
      gsap.delayedCall(0.35, resolve);
    });
  });

  return { root, minDuration };
}

function playLoaderOut(reduceMotion: boolean, root: HTMLElement) {
  const cols = $$(".loader__col", root);
  const brand = must("[data-loader-brand]", root);
  const remove = () => root.remove();

  if (reduceMotion) {
    return gsap.timeline({ onComplete: remove }).to(root, { opacity: 0, duration: 0.4 });
  }

  const tl = gsap.timeline();
  tl.to(cols, { yPercent: -100, duration: 1.05, ease: "inout", stagger: 0.075 }, 0)
    .to(brand, { y: () => -window.innerHeight * 0.62, duration: 1, ease: "inout" }, 0.1)
    .to(brand, { opacity: 0, duration: 0.35, ease: "power1.in" }, 0.65)
    .call(remove, undefined, 1.5);
  return tl;
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function splitHeroTitle() {
  return $$(".hero [data-split-chars]").map((el) => new SplitText(el, { type: "chars", mask: "lines" }).chars);
}

function playHeroIntro(reduceMotion: boolean, words: Element[][]) {
  const drop = must("[data-cargo-drop]");
  const sway = must("[data-cargo-sway]");
  const counters = $$("[data-count]");

  if (reduceMotion) return gsap.timeline();

  counters.forEach((el) => (el.textContent = "0"));

  const tl = gsap.timeline();
  tl.from(drop, { yPercent: -78, duration: 1.85, ease: "power2.out" }, 0.2)
    .from(sway, { rotation: -2.4, duration: 2.8, ease: "elastic.out(1, 0.42)" }, 0.55)
    .from("[data-hero-cta]", { opacity: 0, y: 24, duration: 1.1, ease: "out" }, 0.4)
    .from(
      ".nav__bar > *",
      { yPercent: -60, opacity: 0, duration: 1, ease: "out", stagger: 0.07, clearProps: "transform,opacity" },
      0.55,
    )
    .from(words[0], { yPercent: 112, duration: 1.3, ease: "reveal", stagger: 0.035 }, 0.8)
    .from(words[1], { yPercent: 112, duration: 1.3, ease: "reveal", stagger: 0.035 }, 1.05)
    .from("[data-hero-fade]", { opacity: 0, x: -24, duration: 1, ease: "out" }, 1.75)
    .from("[data-showreel]", { scale: 0, rotation: -140, duration: 1.3, ease: "out" }, 1.8)
    .from("[data-hero-card]", { scale: 0.06, opacity: 0, duration: 1.3, ease: "out" }, 1.85)
    .from("[data-hero-stats] li", { x: 70, opacity: 0, duration: 1.15, ease: "out", stagger: 0.1 }, 1.95);

  counters.forEach((el) => {
    const target = parseFloat((el as HTMLElement).dataset.count ?? "0");
    const decimals = Number((el as HTMLElement).dataset.decimals ?? 0);
    const proxy = { v: 0 };
    tl.to(
      proxy,
      {
        v: target,
        duration: 1.8,
        ease: "power2.out",
        onUpdate: () => (el.textContent = proxy.v.toFixed(decimals)),
      },
      2,
    );
  });

  tl.call(
    () => {
      const t = { t: 0 };
      gsap.to(t, {
        t: 1,
        duration: 7,
        ease: "none",
        repeat: -1,
        onUpdate: () => {
          const a = t.t * Math.PI * 2;
          gsap.set(sway, { rotation: Math.sin(a) * 0.55, y: Math.sin(a * 2) * 4 });
        },
      });
    },
    undefined,
    3.35,
  );

  return tl;
}

/* ------------------------------------------------------------------ */
/* Navigation + menu                                                   */
/* ------------------------------------------------------------------ */

function initNav(ctx: SiteContext) {
  const nav = must("[data-nav]");
  const bar = must("[data-nav-bar]");
  const parts = [bar, ...Array.from(bar.children)] as HTMLElement[];

  let isCompact = false;
  let flip: ReturnType<typeof Flip.from> | null = null;

  function setCompact(next: boolean) {
    if (next === isCompact) return;
    isCompact = next;
    const state = Flip.getState(parts, {
      props: "backgroundColor,paddingLeft,paddingRight,paddingTop,paddingBottom",
    });
    nav.classList.toggle("is-compact", next);
    flip?.progress(1).kill();
    flip = Flip.from(state, {
      duration: ctx.reduceMotion ? 0 : 0.95,
      ease: "inout",
      nested: true,
      onEnter: (el) =>
        gsap.fromTo(
          el,
          { opacity: 0, scale: 0.4 },
          { opacity: 1, scale: 1, duration: 0.6, delay: 0.35, ease: "out" },
        ),
      onLeave: (el) => gsap.to(el, { opacity: 0, duration: 0.25 }),
    });
  }

  ScrollTrigger.create({
    trigger: "[data-hero]",
    start: () => `top+=${Math.round(window.innerHeight * 0.18)} top`,
    onEnter: () => setCompact(true),
    onLeaveBack: () => setCompact(false),
  });

  const menu = must("[data-menu]");
  const panel = must("[data-menu-panel]");
  const inner = must("[data-menu-inner]");
  const dim = must(".menu__dim", menu);
  const menuLinks = $$(".menu__links [data-text]", menu);
  const menuFades = $$("[data-menu-fade]", menu);
  const burger = must("[data-menu-open]");

  let menuOpen = false;
  let menuTimeline: gsap.core.Timeline | null = null;

  const scrollToTarget = (hash: string) => {
    const target = hash === "#top" ? null : document.querySelector(hash);
    if (hash !== "#top" && !target) return;
    if (ctx.lenis) {
      ctx.lenis.scrollTo((target as HTMLElement) ?? 0, {
        duration: 1.9,
        easing: (v: number) => (v < 0.5 ? 8 * v ** 4 : 1 - (-2 * v + 2) ** 4 / 2),
      });
    } else {
      window.scrollTo({
        top: target ? (target as HTMLElement).getBoundingClientRect().top + window.scrollY : 0,
      });
    }
  };

  $$("[data-scroll-to]").forEach((el) => {
    el.addEventListener("click", (event) => {
      const href = el.getAttribute("href");
      if (!href?.startsWith("#")) return;
      event.preventDefault();
      if (menuOpen) closeMenu(() => scrollToTarget(href));
      else scrollToTarget(href);
    });
  });

  $$('a[href="#"]', menu).forEach((el) => el.addEventListener("click", (event) => event.preventDefault()));

  function openMenu() {
    if (menuOpen) return;
    menuOpen = true;
    menu.setAttribute("aria-hidden", "false");
    burger.setAttribute("aria-expanded", "true");
    burger.setAttribute("aria-label", "Close menu");
    nav.classList.add("is-menu-open");
    ctx.lock();
    menu.style.setProperty("--menu-top", `${Math.round(bar.getBoundingClientRect().bottom + 10)}px`);
    gsap.set(menu, { visibility: "visible" });

    const panelRect = panel.getBoundingClientRect();
    const burgerRect = burger.getBoundingClientRect();
    const width = Math.max(44, burgerRect.width);
    const startX = gsap.utils.clamp(
      0,
      panelRect.width - width,
      burgerRect.left + burgerRect.width / 2 - panelRect.left - width / 2,
    );
    const clip = `inset(0px ${panelRect.width - startX - width}px ${panelRect.height - width}px ${startX}px)`;

    menuTimeline?.kill();
    menuTimeline = gsap
      .timeline({ defaults: { overwrite: "auto" } })
      .fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 0.55, ease: "power2.out" }, 0)
      .fromTo(panel, { clipPath: clip }, { clipPath: "inset(0px 0px 0px 0px)", duration: 0.8, ease: "inout" }, 0)
      .fromTo(
        inner,
        { opacity: 0, filter: "blur(14px)" },
        { opacity: 1, filter: "blur(0px)", duration: 0.6, ease: "power2.out" },
        0.2,
      )
      .fromTo(
        menuLinks,
        { yPercent: 110 },
        { yPercent: 0, duration: 0.85, ease: "reveal", stagger: 0.06 },
        0.32,
      )
      .fromTo(
        menuFades,
        { opacity: 0, y: 10, filter: "blur(8px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "out", stagger: 0.08 },
        0.5,
      );

    menuTimeline.eventCallback("onComplete", () => {
      menu.querySelector<HTMLElement>(".menu__links a")?.focus({ preventScroll: true });
    });
  }

  function closeMenu(after?: () => void) {
    if (!menuOpen) return;
    menuOpen = false;
    menu.setAttribute("aria-hidden", "true");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Open menu");
    nav.classList.remove("is-menu-open");
    menuTimeline?.eventCallback("onComplete", null);
    menuTimeline?.eventCallback("onReverseComplete", () => {
      gsap.set(menu, { visibility: "hidden" });
      ctx.unlock();
      burger.focus({ preventScroll: true });
      after?.();
    });
    menuTimeline?.timeScale(1.7).reverse();
  }

  burger.addEventListener("click", () => (menuOpen ? closeMenu() : openMenu()));
  dim.addEventListener("click", () => closeMenu());
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen) closeMenu();
  });
}

/* ------------------------------------------------------------------ */
/* Stage: cargo transform, journey, projects, footer                   */
/* ------------------------------------------------------------------ */

function initStage(ctx: SiteContext, registerRefresh: (fn: () => void) => void) {
  const stage = must("[data-stage]");
  const frame = must(".frame", stage);
  const cargo = must("[data-cargo]");

  initCargoAndAbout(frame, cargo);
  initJourney(ctx, frame, cargo, registerRefresh);
  initProjectsScene(stage);
  initFooter();
}

function initCargoAndAbout(frame: HTMLElement, cargo: HTMLElement) {
  const about = must("[data-about]");
  const aboutWords = splitWords("[data-about-text]").words;

  const computeTransform = () => {
    // The Gorod container artwork is edge-to-edge while the reference art had
    // wide transparent margins, so the hero state is scaled down to keep the
    // title readable. The scroll target (frame identity) is untouched.
    const HERO_SCALE = 0.7;
    const rect = frame.getBoundingClientRect();
    const unit = frame.offsetWidth / 2564;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x: number;
    let y: number;
    let width: number;

    if (isStackLayout()) {
      const title = must(".hero__title");
      const titleBottom =
        title.offsetTop + parseFloat(getComputedStyle(title).fontSize) * 0.3;
      const stackTop = STACK.stackTop * vw;
      const available = ((titleBottom - 0.03 * vw - stackTop) / STACK.bodyBottom) * (STACK.width / STACK.height);
      width = gsap.utils.clamp(0.9 * vw, (vw < 768 ? 1.7 : 1.3) * vw, available) * HERO_SCALE;
      x = (vw - width) / 2 - rect.left;
      y = stackTop - rect.top;
    } else {
      const fit = Math.min(1, (vh / unit / 1661) * 1.04);
      width = STACK.width * fit * unit * HERO_SCALE;
      const height = STACK.height * fit * unit * HERO_SCALE;
      x = STACK.cx * unit - width / 2;
      // Lift the rig so the hook anchors against the top edge of the viewport.
      y = STACK.cy * vh - frame.offsetTop - height / 2 - vh * 0.13;
    }

    const result = {
      x: x - CARGO_BOX.left * unit,
      y: y - CARGO_BOX.top * unit,
      scale: width / (CARGO_BOX.width * unit),
    };

    // Keep the feature annotations glued to the container: the features frame
    // mirrors the cargo transform through these custom properties.
    const features = document.querySelector<HTMLElement>("[data-features]");
    if (features) {
      features.style.setProperty("--cargo-x", `${result.x.toFixed(2)}px`);
      features.style.setProperty("--cargo-y", `${result.y.toFixed(2)}px`);
      features.style.setProperty("--cargo-scale", `${result.scale.toFixed(5)}`);
    }

    return result;
  };

  gsap.fromTo(
    aboutWords,
    { yPercent: 120, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      ease: "power2.out",
      stagger: 0.12,
      scrollTrigger: { trigger: about, start: "top 80%", end: "top 12%", scrub: 0.6 },
    },
  );

  gsap.from(["[data-about-label]", "[data-about-btn]"], {
    y: 34,
    opacity: 0,
    duration: 1.1,
    ease: "out",
    stagger: 0.18,
    scrollTrigger: { trigger: about, start: "top 70%", toggleActions: "play none none reverse" },
  });

  gsap
    .timeline({
      scrollTrigger: { trigger: about, start: "top 18%", end: "top -6%", scrub: true },
    })
    .to("[data-cargo-orange]", { opacity: 1, ease: "none" }, 0)
    .to("[data-cargo-shadow-orange]", { opacity: 1, ease: "none" }, 0)
    .to("[data-cargo-shadow-white]", { opacity: 0, ease: "none" }, 0)
    // The white shell dissolves while the red rig fades in over it.
    .to("[data-cargo-white]", { opacity: 0, ease: "none" }, 0);

  // The container keeps its hero size and position while scrolling; the
  // tween exists only so the transform is (re)computed on resize.
  const heroTransform = () => computeTransform();
  gsap.fromTo(
    cargo,
    { x: () => heroTransform().x, y: () => heroTransform().y, scale: () => heroTransform().scale },
    {
      x: () => heroTransform().x,
      y: () => heroTransform().y,
      scale: () => heroTransform().scale,
      ease: "none",
      scrollTrigger: {
        trigger: about,
        start: "top 20%",
        end: "bottom top",
        scrub: true,
        invalidateOnRefresh: true,
      },
    },
  );
}

function initJourney(
  ctx: SiteContext,
  frame: HTMLElement,
  cargo: HTMLElement,
  registerRefresh: (fn: () => void) => void,
) {
  void ctx;
  const journey = must("[data-journey]");
  const worker = must("[data-worker]");
  const workerImg = must("img", worker);
  const features = $$("[data-feature]");
  const cards = $$("[data-card]");
  const railDots = $$("[data-rail-dot]");

  let frameRect = frame.getBoundingClientRect();
  let coverage = 4;
  const clipState = { k: 1 };

  const point = (x: number, y: number, grow: number): [number, number] => {
    const unit = frameRect.width / 2564;
    const baseX = frameRect.left + (ANCHOR[0] + (x - ANCHOR[0]) * grow) * unit;
    const baseY = frameRect.top + (ANCHOR[1] + (y - ANCHOR[1]) * grow) * unit;
    // Follow the cargo transform so the worker cut-out matches the container.
    const scale = Number(gsap.getProperty(cargo, "scale"));
    const tx = Number(gsap.getProperty(cargo, "x"));
    const ty = Number(gsap.getProperty(cargo, "y"));
    const cx = frameRect.left + (CARGO_BOX.left + CARGO_BOX.width / 2) * unit;
    const cy = frameRect.top + (CARGO_BOX.top + CARGO_BOX.height / 2) * unit;
    return [cx + (baseX - cx) * scale + tx, cy + (baseY - cy) * scale + ty];
  };

  const polygon = (grow: number) =>
    `polygon(${SILHOUETTE.map(([x, y]) =>
      point(x, y, grow)
        .map((v) => `${v.toFixed(1)}px`)
        .join(" "),
    ).join(",")})`;

  const applyClip = () => {
    worker.style.clipPath = polygon(clipState.k);
  };

  const measure = () => {
    frameRect = frame.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const corners: Array<[number, number]> = [
      [0, 0],
      [vw, 0],
      [vw, vh],
      [0, vh],
    ];
    coverage = 12;
    for (let grow = 1; grow < 12; grow += 0.05) {
      const shape = SILHOUETTE.map(([x, y]) => point(x, y, grow));
      if (corners.every(([x, y]) => pointInPolygon(x, y, shape))) {
        coverage = grow + 0.15;
        break;
      }
    }
    applyClip();
  };

  measure();
  registerRefresh(measure);

  let railCount = -1;
  const cardStarts = cards.map((_, index) => 4.4 + index * 1.25 + 0.55);
  const updateRail = (time: number) => {
    const active = cardStarts.filter((start) => time >= start).length;
    if (active === railCount) return;
    railCount = active;
    railDots.forEach((dot, index) => dot.classList.toggle("is-active", index < active));
  };

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    onUpdate: () => updateRail(tl.time()),
    scrollTrigger: {
      trigger: journey,
      start: "top top",
      end: () => `+=${window.innerHeight * 6}`,
      scrub: 0.7,
      invalidateOnRefresh: true,
    },
  });

  features.forEach((feature, index) => {
    const start = 0.15 + index * 0.28;
    tl.fromTo(
      must(".feature__glass", feature),
      { opacity: 0, scale: 0.4 },
      { opacity: 1, scale: 1, duration: 0.5, ease: "out" },
      start,
    )
      .fromTo(
        must(".feature__line img", feature),
        { clipPath: "inset(100% 100% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "power2.inOut" },
        start + 0.1,
      )
      .fromTo(
        must(".feature__label", feature),
        { opacity: 0, y: 16, filter: "blur(14px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "out" },
        start + 0.3,
      );
  });

  tl.to(features, { opacity: 0, filter: "blur(10px)", duration: 0.55 }, 2.3)
    .to(cargo, { opacity: 0, duration: 0.7 }, 2.35)
    .fromTo(worker, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.7 }, 2.35)
    .fromTo(workerImg, { scale: 1.12 }, { scale: 1, duration: 2.4, ease: "power1.out" }, 2.35)
    .to(clipState, { k: () => coverage, duration: 1.6, ease: "power2.inOut", onUpdate: applyClip }, 3)
    .fromTo("[data-slashes]", { opacity: 0, yPercent: 35 }, { opacity: 1, yPercent: 0, duration: 0.8, ease: "out" }, 4)
    .to("[data-mission-head]", { opacity: 0, y: -24, duration: 0.5 }, 4.1)
    .fromTo("[data-rail]", { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.6, ease: "out" }, 4.3)
    .fromTo("[data-rail-fill]", { scaleY: 0 }, { scaleY: 1, duration: 3.75 }, 4.95);

  cards.forEach((card, index) => {
    const start = 4.4 + index * 1.25;
    tl.fromTo(
      card,
      {
        y: () => window.innerHeight * 1.05,
        x: () => (index % 2 ? 1 : -1) * window.innerWidth * 0.04,
        rotation: CARD_ROTATIONS[index] + (index % 2 ? -10 : 10),
      },
      { y: 0, x: 0, rotation: CARD_ROTATIONS[index], duration: 1.15, ease: "power3.out" },
      start,
    ).fromTo(
      splitWords(must(".card__title", card)).words,
      { yPercent: 120 },
      { yPercent: 0, duration: 0.5, ease: "power2.out", stagger: 0.08 },
      start + 0.45,
    );
  });

  tl.to({}, { duration: 0.6 });
  updateRail(0);

  gsap.from(splitWords(".mission-head__text").words, {
    yPercent: 120,
    duration: 1,
    ease: "reveal",
    stagger: 0.035,
    scrollTrigger: {
      trigger: journey,
      start: "top 72%",
      toggleActions: "play none none reverse",
    },
  });
}

function initProjectsScene(stage: HTMLElement) {
  const projects = must("[data-projects]");

  ScrollTrigger.create({
    trigger: projects,
    start: "top top",
    onEnter: () => gsap.set(stage, { autoAlpha: 0 }),
    onLeaveBack: () => gsap.set(stage, { autoAlpha: 1 }),
  });

  gsap.from(splitWords("[data-split-lines]").words, {
    yPercent: 120,
    duration: 1.15,
    ease: "reveal",
    stagger: 0.045,
    scrollTrigger: { trigger: projects, start: "top 62%", toggleActions: "play none none reverse" },
  });

  gsap.from($$("[data-fade-up]", projects), {
    y: 30,
    opacity: 0,
    duration: 1,
    ease: "out",
    stagger: 0.15,
    scrollTrigger: { trigger: projects, start: "top 62%", toggleActions: "play none none reverse" },
  });

  const rows = $$("[data-prow]", projects);
  rows.forEach((row, index) => {
    const rule = document.createElement("span");
    rule.className = "prow__rule";
    row.prepend(rule);
    if (index === rows.length - 1) {
      const bottom = document.createElement("span");
      bottom.className = "prow__rule prow__rule--bottom";
      row.append(bottom);
    }
  });

  gsap.matchMedia().add(PREVIEW_MQ, () => {
    $$(".prow__media", projects).forEach((media) => {
      const trigger = { trigger: media, start: "top 88%", toggleActions: "play none none reverse" };
      gsap.fromTo(
        media,
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "inout", scrollTrigger: trigger },
      );
      gsap.fromTo(
        must("img", media),
        { scale: 1.25 },
        { scale: 1, duration: 1.6, ease: "out", scrollTrigger: trigger },
      );
    });
  });

  gsap
    .timeline({
      scrollTrigger: { trigger: "[data-plist]", start: "top 82%", toggleActions: "play none none reverse" },
    })
    .from($$(".prow__rule", projects), { scaleX: 0, duration: 1.4, ease: "inout", stagger: 0.09 }, 0)
    .from(
      rows.map((row) => must(".prow__title", row)),
      { yPercent: 60, opacity: 0, duration: 1.1, ease: "out", stagger: 0.09, clearProps: "transform,opacity" },
      0.25,
    )
    .from(
      rows.map((row) => must(".prow__meta", row)),
      { y: 24, opacity: 0, duration: 1.1, ease: "out", stagger: 0.09, clearProps: "transform,opacity" },
      0.35,
    );
}

function initFooter() {
  const footer = must("[data-footer]");

  gsap.from(splitChars("[data-footer-word]").chars, {
    yPercent: 115,
    duration: 1.3,
    ease: "reveal",
    stagger: 0.07,
    scrollTrigger: { trigger: footer, start: "top 62%", toggleActions: "play none none reverse" },
  });

  gsap
    .timeline({
      scrollTrigger: { trigger: footer, start: "top bottom", end: "bottom bottom", scrub: true },
    })
    .fromTo("[data-footer-word]", { yPercent: 40 }, { yPercent: 0, ease: "none" }, 0)
    .fromTo("[data-footer-front]", { yPercent: 14 }, { yPercent: 0, ease: "none" }, 0)
    .fromTo("[data-footer-sky] img", { scale: 1.2, yPercent: -6 }, { scale: 1, yPercent: 0, ease: "none" }, 0);
}

/* ------------------------------------------------------------------ */
/* Pointer interactions                                                */
/* ------------------------------------------------------------------ */

function initInteractions(ctx: SiteContext) {
  initShowreel(ctx);
  initCargoReveal(ctx);
  initProjectsPreview(ctx);
  $$("[data-talk], [data-showreel]").forEach((el) => makeMagnetic(el as HTMLElement));
}

function initShowreel(ctx: SiteContext) {
  if (ctx.reduceMotion) return;
  const ring = must("[data-showreel-ring]");
  const spin = gsap.to(ring, {
    rotation: 360,
    duration: 16,
    ease: "none",
    repeat: -1,
    transformOrigin: "50% 50%",
  });
  const showreel = must("[data-showreel]");
  showreel.addEventListener("pointerenter", () => gsap.to(spin, { timeScale: 4, duration: 0.6 }));
  showreel.addEventListener("pointerleave", () => gsap.to(spin, { timeScale: 1, duration: 0.9 }));
}

function initCargoReveal(ctx: SiteContext) {
  if (ctx.reduceMotion || !hasFinePointer()) return;
  const reveal = must("[data-cargo-reveal]");
  const state = { x: 0, y: 0, r: 0 };
  let hovered = false;
  let pointer: { x: number; y: number } | null = null;

  const radius = () => Math.min(window.innerWidth, window.innerHeight * 1.6) * 0.15;

  const render = () => {
    if (state.r < 0.5) {
      reveal.style.clipPath = "circle(0px at 50% 50%)";
      return;
    }
    const rect = reveal.getBoundingClientRect();
    const ratio = rect.width / reveal.offsetWidth;
    reveal.style.clipPath = `circle(${(state.r / ratio).toFixed(1)}px at ${((state.x - rect.left) / ratio).toFixed(1)}px ${((state.y - rect.top) / ratio).toFixed(1)}px)`;
  };

  gsap.ticker.add(() => {
    if (hovered || state.r > 0) render();
  });

  const moveX = gsap.quickTo(state, "x", { duration: 0.55, ease: "power3" });
  const moveY = gsap.quickTo(state, "y", { duration: 0.55, ease: "power3" });

  const setHovered = (next: boolean) => {
    if (next === hovered) return;
    hovered = next;
    gsap.to(state, {
      r: next ? radius() : 0,
      duration: next ? 0.75 : 0.45,
      ease: next ? "out" : "power3.in",
      overwrite: "auto",
    });
  };

  const check = () => {
    const p = pointer;
    const inside =
      p !== null &&
      !document.body.classList.contains("is-loading") &&
      window.scrollY < window.innerHeight * 0.35 &&
      pointInPolygon(p.x, p.y, scaledSilhouette(reveal.getBoundingClientRect()));
    if (inside && p && !hovered) gsap.set(state, { x: p.x, y: p.y });
    setHovered(inside);
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      moveX(pointer.x);
      moveY(pointer.y);
      check();
    },
    { passive: true },
  );
  window.addEventListener("scroll", check, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    pointer = null;
    setHovered(false);
  });
}

function scaledSilhouette(rect: DOMRect): Array<[number, number]> {
  return SILHOUETTE.map(([x, y]) => [
    rect.left + ((x - CARGO_BOX.left) / CARGO_BOX.width) * rect.width,
    rect.top + ((y - CARGO_BOX.top) / CARGO_BOX.height) * rect.height,
  ]);
}

function initProjectsPreview(ctx: SiteContext) {
  if (!hasFinePointer()) return;
  const projects = must("[data-projects]");
  const list = must("[data-plist]");
  const preview = must("[data-preview]");
  const previewCards = $$("[data-preview-card]", preview);
  const rows = $$("[data-prow]", list);

  const baseRotation = 2.78;
  gsap.set(preview, { rotation: baseRotation });

  const moveX = gsap.quickTo(preview, "x", { duration: 0.75, ease: "power3" });
  const moveY = gsap.quickTo(preview, "y", { duration: 0.75, ease: "power3" });
  const rotate = gsap.quickTo(preview, "rotation", { duration: 0.9, ease: "power3" });

  let pos = { x: 0, y: 0 };
  let lastX = 0;
  let active = -1;
  let z = 1;

  const settle = gsap.delayedCall(0.12, () => rotate(baseRotation)).pause();

  const place = (instant: boolean) => {
    const rect = projects.getBoundingClientRect();
    const x = pos.x - rect.left;
    const y = pos.y - rect.top;
    if (instant) gsap.set(preview, { x, y });
    else {
      moveX(x);
      moveY(y);
    }
  };

  const swap = (index: number) => {
    if (index === active) return;
    if (active >= 0) {
      gsap.to(previewCards[active], { scale: 0, duration: 0.55, ease: "power3.inOut", overwrite: true });
    }
    if (index >= 0) {
      previewCards[index].style.zIndex = String(++z);
      gsap.fromTo(
        previewCards[index],
        { scale: 0 },
        { scale: 1, duration: 0.7, ease: "out", overwrite: true },
      );
    }
    active = index;
  };

  list.addEventListener("pointermove", (event) => {
    pos = { x: event.clientX, y: event.clientY };
    const dx = event.clientX - lastX;
    lastX = event.clientX;
    rotate(baseRotation + gsap.utils.clamp(-14, 14, dx * 0.55));
    settle.restart(true);
    place(false);
  });

  rows.forEach((row) => {
    row.addEventListener("pointerenter", (event) => {
      pos = { x: event.clientX, y: event.clientY };
      lastX = event.clientX;
      if (active < 0) place(true);
      rows.forEach((other) => other.classList.toggle("is-active", other === row));
      swap(Number(row.dataset.img));
    });
  });

  list.addEventListener("pointerleave", () => {
    rows.forEach((row) => row.classList.remove("is-active"));
    swap(-1);
  });

  const onScroll = () => {
    if (active >= 0) place(false);
  };
  if (ctx.lenis) ctx.lenis.on("scroll", onScroll);
  else window.addEventListener("scroll", onScroll, { passive: true });
}

function makeMagnetic(el: HTMLElement, strength = 0.3) {
  if (!hasFinePointer()) return;
  const moveX = gsap.quickTo(el, "x", { duration: 0.9, ease: "elastic.out(1, 0.45)" });
  const moveY = gsap.quickTo(el, "y", { duration: 0.9, ease: "elastic.out(1, 0.45)" });
  el.addEventListener("pointermove", (event) => {
    const rect = el.getBoundingClientRect();
    moveX((event.clientX - (rect.left + rect.width / 2)) * strength);
    moveY((event.clientY - (rect.top + rect.height / 2)) * strength);
  });
  el.addEventListener("pointerleave", () => {
    moveX(0);
    moveY(0);
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

export function initSetby() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  CustomEase.create("out", "0.16, 1, 0.3, 1");
  CustomEase.create("inout", "0.76, 0, 0.24, 1");
  CustomEase.create("reveal", "0.22, 1, 0.36, 1");

  const lenis = reduceMotion
    ? null
    : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.35 });

  if (lenis) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  const ctx: SiteContext = {
    lenis,
    reduceMotion,
    lock() {
      lenis?.stop();
      document.body.style.overflow = "hidden";
    },
    unlock() {
      document.body.style.overflow = "";
      lenis?.start();
    },
  };

  let disposed = false;
  const refreshHandlers: Array<() => void> = [];
  ScrollTrigger.addEventListener("refreshInit", () => refreshHandlers.forEach((fn) => fn()));

  async function boot() {
    const loaderIntro = playLoaderIn(reduceMotion);

    await Promise.all([
      Promise.race([document.fonts.ready, wait(3000)]),
      preloadImages(
        [
          "/assets/container-white.webp",
          "/assets/container-red.webp",
          "/assets/delivery-worker.webp",
          "/assets/card-photo.webp",
        ],
        5000,
      ),
      loaderIntro.minDuration,
    ]);

    if (disposed) return;

    const heroWords = splitHeroTitle();
    initStage(ctx, (fn) => refreshHandlers.push(fn));
    initNav(ctx);
    initInteractions(ctx);
    ScrollTrigger.refresh();

    const loaderOut = playLoaderOut(reduceMotion, loaderIntro.root);
    const heroIntro = playHeroIntro(reduceMotion, heroWords);
    loaderOut.add(heroIntro, 0);
    // Safety net: never leave the page scroll-locked if a browser stalls
    // the loader timeline.
    const safety = window.setTimeout(() => {
      document.body.classList.remove("is-loading");
      ctx.unlock();
    }, 7000);
    loaderOut.call(
      () => {
        window.clearTimeout(safety);
        document.body.classList.remove("is-loading");
        ctx.unlock();
      },
      undefined,
      reduceMotion ? 0 : 1.6,
    );
  }

  boot();

  return () => {
    disposed = true;
    lenis?.destroy();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    gsap.globalTimeline.clear();
  };
}

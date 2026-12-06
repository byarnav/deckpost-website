(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* Hero: the PDF drops in, the slides come out */
  const launch = document.getElementById("launch");
  const endLaunch = () => launch.classList.remove("is-launching");
  if (!calm.matches && !location.hash) {
    launch.classList.add("is-launching");
    setTimeout(endLaunch, 3600);
  }

  // Runs once, when the element is properly on screen
  const whenSeen = (element, run) => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!calm.matches) run();
    }, { threshold: 0.65 });
    observer.observe(element);
  };

  /* iPhone: swipes twice, then it is yours */
  const track = document.getElementById("track");
  const prev = document.getElementById("prevSlide");
  const next = document.getElementById("nextSlide");
  let swipeTimers = [];
  let swipeTouched = false;
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (index) => track.scrollTo({ left: index * track.clientWidth, behavior: calm.matches ? "auto" : "smooth" });
  const syncArrows = () => {
    prev.disabled = current() <= 0;
    next.disabled = current() >= track.children.length - 1;
  };
  const stopSwipe = () => {
    swipeTouched = true;
    swipeTimers.forEach(clearTimeout);
  };
  prev.addEventListener("click", () => { stopSwipe(); go(current() - 1); });
  next.addEventListener("click", () => { stopSwipe(); go(current() + 1); });
  track.addEventListener("scroll", syncArrows, { passive: true });
  ["pointerdown", "keydown"].forEach((type) => track.addEventListener(type, stopSwipe));
  track.addEventListener("wheel", (event) => {
    // Scrolling down the page over the phone is not a swipe
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stopSwipe();
  }, { passive: true });
  prev.parentElement.hidden = false;
  syncArrows();
  whenSeen(track, () => {
    if (!swipeTouched) swipeTimers = [setTimeout(() => go(1), 700), setTimeout(() => go(2), 2100)];
  });

  /* Brands: shows each client once, then follows your click */
  const brandDemo = document.getElementById("brandDemo");
  const brandButtons = [...brandDemo.querySelectorAll("[data-brand]")];
  const brandEdits = [...brandDemo.querySelectorAll(".brand-edit")];
  const brandPosts = [...brandDemo.querySelectorAll(".brand-posts img")];
  let brandTimers = [];
  let brandTouched = false;
  const stopBrands = () => {
    brandTouched = true;
    brandTimers.forEach(clearTimeout);
  };
  const showBrand = (index) => {
    brandButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    [brandEdits, brandPosts].forEach((set) => set.forEach((el, i) => el.classList.toggle("is-on", i === index)));
  };
  brandButtons.forEach((button, i) => button.addEventListener("click", () => { stopBrands(); showBrand(i); }));
  whenSeen(brandDemo.querySelector(".mac"), () => {
    if (!brandTouched) brandTimers = [1, 2, 0].map((brand, i) => setTimeout(() => showBrand(brand), 900 + i * 1400));
  });

  /* A MacBook screen as a player: plays once when seen, click for pause, play or replay */
  const makePlayer = (button, { play, pause }) => {
    const verbs = { waiting: "Play", ready: "Play", playing: "Pause", paused: "Play", ended: "Replay" };
    let state;
    let resume = false;
    const set = (value) => {
      state = value;
      button.dataset.state = value;
      button.setAttribute("aria-label", `${verbs[value]} ${button.dataset.name}`);
    };
    const start = () => {
      const from = state;
      set("playing");
      play(from);
    };
    const stop = () => {
      set("paused");
      pause();
    };
    button.addEventListener("click", () => {
      resume = false;
      if (state === "playing") stop();
      else start();
    });
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        if (state === "playing") {
          resume = true;
          stop();
        }
      } else if (entry.intersectionRatio >= 0.6 && !calm.matches && (state === "waiting" || resume)) {
        resume = false;
        start();
      }
    }, { threshold: [0, 0.6] }).observe(button);
    set(calm.matches ? "ready" : "waiting");
    button.hidden = false;
    return { set, state: () => state, cancelResume: () => { resume = false; } };
  };

  /* Short recording */
  const demo = document.getElementById("demo");
  const clip = demo.querySelector("video");
  const clipPlayer = makePlayer(demo.querySelector(".player"), {
    play(from) {
      if (!clip.getAttribute("src")) clip.src = clip.dataset.src;
      if (from === "ended") clip.currentTime = 0;
      clip.play().catch(() => {
        // Refused, e.g. in Low Power Mode: show the play button
        if (clip.paused && clipPlayer.state() === "playing") clipPlayer.set("ready");
      });
    },
    pause() { clip.pause(); },
  });
  clip.addEventListener("playing", () => clip.classList.add("is-on"));
  clip.addEventListener("pause", () => {
    // Paused by the browser or the system
    if (clip.paused && !clip.ended && clipPlayer.state() === "playing") clipPlayer.set("paused");
  });
  clip.addEventListener("ended", () => clipPlayer.set("ended"));
  clip.addEventListener("error", () => {
    if (!clip.getAttribute("src")) return;
    clip.classList.remove("is-on");
    clip.removeAttribute("src");
    clipPlayer.set("ready");
  });

  /* Right-click > Convert > AirDrop > the slides arrive */
  const handoff = document.getElementById("handoff");
  const stepGaps = [300, 600, 900, 1200, 1300];
  let step = 0;
  let stepTimer;
  const nextStep = () => {
    stepTimer = setTimeout(() => {
      step += 1;
      handoff.dataset.step = String(step);
      if (step < stepGaps.length) nextStep();
      else handoffPlayer.set("ended");
    }, stepGaps[step]);
  };
  const handoffPlayer = makePlayer(handoff.querySelector(".player"), {
    play(from) {
      clearTimeout(stepTimer);
      if (from !== "paused") step = 0;
      handoff.dataset.step = String(step);
      nextStep();
    },
    pause() { clearTimeout(stepTimer); },
  });

  calm.addEventListener("change", () => {
    if (!calm.matches) return;
    endLaunch();
    stopSwipe();
    stopBrands();
    clip.pause();
    clip.classList.remove("is-on");
    clip.removeAttribute("src");
    clip.load();
    clearTimeout(stepTimer);
    delete handoff.dataset.step;
    [clipPlayer, handoffPlayer].forEach((player) => {
      player.cancelResume();
      player.set("ready");
    });
  });
})();

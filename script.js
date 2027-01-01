// ===== Countdown Timer =====
(function () {
  if (!document.getElementById('countdown')) return;

  const weddingDate = new Date('2027-04-02T00:00:00-07:00').getTime();

  function setDigit(id, value) {
    const el = document.getElementById(id);
    if (!el || el.textContent === value) return;
    el.textContent = value;
    el.classList.remove('tick');
    // Force reflow so the animation restarts even when the same class is re-added quickly.
    void el.offsetWidth;
    el.classList.add('tick');
  }

  function updateCountdown() {
    const now = Date.now();
    const diff = weddingDate - now;

    if (diff <= 0) {
      setDigit('days', '0');
      setDigit('hours', '0');
      setDigit('minutes', '0');
      setDigit('seconds', '0');
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    setDigit('days', String(days));
    setDigit('hours', String(hours).padStart(2, '0'));
    setDigit('minutes', String(minutes).padStart(2, '0'));
    setDigit('seconds', String(seconds).padStart(2, '0'));
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);
})();

// ===== Locket: opens by itself once its pictures are ready; tap to close or open it =====
(function () {
  const locket = document.getElementById('locket');
  if (!locket) return;

  const button = document.getElementById('locketButton');
  const images = Array.from(locket.querySelectorAll('img'));
  let touched = false;
  let openedAt = -Infinity;

  function setOpen(open) {
    locket.classList.add('is-ready');
    locket.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  }

  button.addEventListener('click', function () {
    // a tap just as it starts to open by itself means "open", so don't close it again
    if (performance.now() - openedAt < 500) return;
    touched = true;
    setOpen(!locket.classList.contains('is-open'));
  });

  // Keep the pieces hidden until they can all appear together (or 6 seconds at most)
  function show() {
    locket.classList.remove('is-loading');
  }
  locket.classList.add('is-loading');
  setTimeout(show, 6000);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Promise.all(images.map(function (img) {
    return img.decode().catch(function () {
      if (!img.naturalWidth) img.style.visibility = 'hidden'; // no broken-image icon
    });
  })).then(function () {
    show();
    setTimeout(function () {
      if (touched) return;
      openedAt = performance.now();
      setOpen(true);
    }, still ? 0 : 1600);
  });
})();

// ===== Header Scroll Effect =====
(function () {
  const header = document.getElementById('header');

  window.addEventListener('scroll', function () {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }, { passive: true });
})();

// ===== Mobile Menu =====
(function () {
  const hamburger = document.getElementById('hamburger');
  const nav = document.getElementById('mainNav');

  hamburger.addEventListener('click', function () {
    const isOpen = nav.classList.toggle('open');
    hamburger.classList.toggle('active', isOpen);
    hamburger.setAttribute('aria-expanded', String(isOpen));
  });

  // Close menu when clicking a nav link
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      hamburger.classList.remove('active');
      nav.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
    });
  });
})();

// ===== Scroll Reveal =====
(function () {
  const reveals = Array.from(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('visible'); });
    return;
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting && entry.boundingClientRect.top >= 0) return;
      // Reveal this element and everything above it, so sections skipped by an
      // instant jump (reload, End key, #anchor) don't stay hidden.
      const last = reveals.indexOf(entry.target);
      for (let i = 0; i <= last; i++) {
        reveals[i].classList.add('visible');
        observer.unobserve(reveals[i]);
      }
    });
  }, { rootMargin: '0px 0px -80px 0px' });

  reveals.forEach(function (el) { observer.observe(el); });
})();

// ===== Smooth Scroll for Nav Links =====
(function () {
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        const headerHeight = document.getElementById('header').offsetHeight;
        const gap = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        // Add up offsetTop, which ignores the 30px slide-in shift on .reveal elements
        let top = 0;
        for (let el = target; el; el = el.offsetParent) top += el.offsetTop;
        // Smooth or instant comes from scroll-behavior in styles.css (instant for reduced motion)
        window.scrollTo({ top: top - headerHeight - gap });
        // Move keyboard and screen reader focus along with the page
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    });
  });
})();

// ===== Engagement Photos Carousel =====
(function () {
  const track = document.getElementById('carouselTrack');
  if (!track) return;

  const slides = Array.from(track.children);
  const prevBtn = document.getElementById('carouselPrev');
  const nextBtn = document.getElementById('carouselNext');
  const dotsWrap = document.getElementById('carouselDots');
  let index = 0;

  // Build dot indicators
  const dots = slides.map(function (_, i) {
    const dot = document.createElement('button');
    dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', 'Go to photo ' + (i + 1));
    dot.addEventListener('click', function () { goTo(i); });
    dotsWrap.appendChild(dot);
    return dot;
  });

  // Slide photos ship with data-srcset/data-src so nothing downloads with the page
  // (competing with the header photo). Fill them in just before a slide is needed.
  // The <source> goes first so the browser picks the right WebP size, not the JPG.
  function warm(i) {
    const slide = slides[(i + slides.length) % slides.length];
    const source = slide.querySelector('source[data-srcset]');
    const img = slide.querySelector('img[data-src]');
    if (source) {
      source.srcset = source.dataset.srcset;
      source.removeAttribute('data-srcset');
    }
    if (img) {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    }
  }

  function goTo(i) {
    index = (i + slides.length) % slides.length;
    track.style.transform = 'translateX(' + (-index * 100) + '%)';
    dots.forEach(function (d, di) { d.classList.toggle('active', di === index); });
    warm(index);
    warm(index + 1);
    warm(index - 1);
  }

  prevBtn.addEventListener('click', function () { goTo(index - 1); });
  nextBtn.addEventListener('click', function () { goTo(index + 1); });

  // Load the first two photos once the carousel is within ~600px of the screen
  // (never on first load), and only let the arrow keys drive the carousel while
  // it's on screen.
  const carousel = document.getElementById('carousel');
  let onScreen = true;
  if ('IntersectionObserver' in window) {
    onScreen = false;
    const warmObserver = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        warm(index);
        warm(index + 1);
        warmObserver.disconnect();
      }
    }, { rootMargin: '0px 0px 600px 0px' });
    warmObserver.observe(carousel);

    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
    }).observe(carousel);
  } else {
    warm(index);
    warm(index + 1);
  }

  document.addEventListener('keydown', function (e) {
    if (!onScreen || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowLeft') goTo(index - 1);
    else if (e.key === 'ArrowRight') goTo(index + 1);
  });

  // Touch swipe support
  let startX = 0;
  let dragging = false;

  track.addEventListener('touchstart', function (e) {
    startX = e.touches[0].clientX;
    dragging = true;
  }, { passive: true });

  track.addEventListener('touchend', function (e) {
    if (!dragging) return;
    dragging = false;
    const delta = e.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 40) {
      goTo(delta < 0 ? index + 1 : index - 1);
    }
  }, { passive: true });
})();

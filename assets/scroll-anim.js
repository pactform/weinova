/* WEINOVA — Bidirectional Scroll Reveal Controller */
(function () {
  'use strict';

  function initScrollAnimations() {
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    document.documentElement.classList.add('sa-ready');

    const EXCLUDED_SELECTOR =
      '#site-header, #inquiry-modal, #download-toast, #mobile-menu, #color-card-lightbox, #fw-lightbox, #mb-dock, #mb-studio';

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target;
          if (entry.isIntersecting) {
            el.classList.add('sa-visible');
            el.classList.remove('sa-above');
          } else {
            el.classList.remove('sa-visible');
            if (entry.boundingClientRect.top < 0) {
              el.classList.add('sa-above');
            } else {
              el.classList.remove('sa-above');
            }
          }
        }
      },
      {
        root: null,
        rootMargin: '-4% 0px -6% 0px',
        threshold: 0.05,
      }
    );

    const registered = [];

    function isSticky(el) {
      if (
        el.classList.contains('sticky') ||
        el.classList.contains('lg:sticky')
      ) {
        return true;
      }
      const pos = window.getComputedStyle(el).position;
      return pos === 'sticky';
    }

    function hasAnimatedAncestor(el) {
      let parent = el.parentElement;
      while (parent) {
        if (parent.classList.contains('sa-item')) return true;
        parent = parent.parentElement;
      }
      return false;
    }

    function hasAnimatedDescendant(el) {
      return el.querySelector('.sa-item') !== null;
    }

    function registerElement(el, options) {
      if (!el || el.nodeType !== 1) return false;
      if (el.classList.contains('sa-item')) return false;
      if (el.closest(EXCLUDED_SELECTOR)) return false;
      if (isSticky(el)) return false;
      if (hasAnimatedAncestor(el) || hasAnimatedDescendant(el)) return false;

      const opts = options || {};
      el.classList.add('sa-item');
      if (opts.media) {
        el.classList.add('sa-media');
      }
      if (typeof opts.delay === 'number' && opts.delay > 0) {
        el.style.setProperty('--sa-delay', opts.delay + 'ms');
      }

      observer.observe(el);
      registered.push(el);
      return true;
    }

    function siblingGridIndex(el) {
      const parent = el.parentElement;
      if (!parent) return 0;
      const siblings = Array.from(parent.children);
      const idx = siblings.indexOf(el);
      return idx >= 0 ? idx : 0;
    }

    const main = document.querySelector('main');
    const footer = document.querySelector('footer');
    const heroSection = document.querySelector('#page-home > section:first-of-type');
    let heroBgImg = null;

    // 1. Hero section on index.html
    if (heroSection) {
      heroBgImg = heroSection.querySelector('img');
      if (heroBgImg) {
        heroBgImg.classList.add('sa-hero-img');
        let ticking = false;
        const updateHeroParallax = () => {
          ticking = false;
          const heroHeight = heroSection.offsetHeight || window.innerHeight;
          const y = Math.max(0, window.scrollY);
          const progress = Math.min(1, y / heroHeight);
          const scale = 1 + progress * 0.07;
          const translateY = progress * 45;
          const opacity = 1 - progress * 0.45;
          heroBgImg.style.transform =
            'translate3d(0, ' +
            translateY.toFixed(2) +
            'px, 0) scale(' +
            scale.toFixed(4) +
            ')';
          heroBgImg.style.opacity = opacity.toFixed(3);
        };
        window.addEventListener(
          'scroll',
          () => {
            if (!ticking) {
              ticking = true;
              window.requestAnimationFrame(updateHeroParallax);
            }
          },
          { passive: true }
        );
        updateHeroParallax();
      }

      const heroH1 = heroSection.querySelector('h1');
      const heroP = heroSection.querySelector('p');
      const heroCta = heroSection.querySelector('.mt-9');
      const heroMeta = heroSection.querySelector('.lg\\:col-span-4 > div');

      registerElement(heroH1, { delay: 0 });
      registerElement(heroP, { delay: 90 });
      registerElement(heroCta, { delay: 180 });
      registerElement(heroMeta, { delay: 240 });
    }

    if (main) {
      // 2. Finish swatch cards
      const finishCards = main.querySelectorAll('.finish-card');
      finishCards.forEach((card, i) => {
        registerElement(card, { media: true, delay: (i % 6) * 65 });
      });

      // 2b. Color card swatch plates grouped by series (finishes.html)
      const colorCardGroups = main.querySelector('#color-card-groups');
      const registerColorCards = () => {
        if (!colorCardGroups) return;
        colorCardGroups.querySelectorAll('.cc-group-header').forEach((hdr) => {
          registerElement(hdr, { delay: 0 });
        });
        colorCardGroups.querySelectorAll('.cc-card').forEach((card, i) => {
          registerElement(card, { media: true, delay: (i % 6) * 55 });
        });
      };
      registerColorCards();

      // 2c. Feature wall plates grouped by series (feature-walls.html)
      const fwGroups = main.querySelector('#fw-groups');
      const registerFwCards = () => {
        if (!fwGroups) return;
        fwGroups.querySelectorAll('.fw-group-header').forEach((hdr) => {
          registerElement(hdr, { delay: 0 });
        });
        fwGroups.querySelectorAll('.fw-card').forEach((card, i) => {
          registerElement(card, { media: true, delay: (i % 3) * 70 });
        });
      };
      registerFwCards();

      // 2d. Collection carousel on index.html (animate as one unified media block so slides aren't individually hidden)
      const collectionCarousel = main.querySelector('#collection-carousel');
      if (collectionCarousel) {
        registerElement(collectionCarousel, { media: true, delay: 60 });
      }

      // 3. Image frames (excluding hero bg image, finish card, color card, feature wall, and carousel images)
      const images = main.querySelectorAll('img');
      images.forEach((img) => {
        if (img === heroBgImg) return;
        if (img.closest('.finish-card')) return;
        if (img.closest('.cc-card')) return;
        if (img.closest('.fw-card')) return;
        if (img.closest('#collection-carousel')) return;

        let target = img;
        const overflowParent = img.closest('.overflow-hidden');
        if (
          overflowParent &&
          main.contains(overflowParent) &&
          overflowParent.tagName !== 'SECTION' &&
          !overflowParent.closest('.finish-card')
        ) {
          target = overflowParent;
        }

        const article = target.closest('article');
        const idx = article ? siblingGridIndex(article) : siblingGridIndex(target);
        registerElement(target, { media: true, delay: (idx % 3) * 80 });
      });

      // 4. 3D canvas stage hosts (no scale, preserve WebGL layout)
      main.querySelectorAll('#home-3d-host, #studio-3d-host').forEach((host) => {
        registerElement(host, { media: false });
      });

      // 5. Interactive rows, cards, and text blocks
      main.querySelectorAll('.craft-row').forEach((row, i) => {
        registerElement(row, { delay: (i % 4) * 70 });
      });

      const grilleGrid = main.querySelector('#grille-spec-grid');
      const registerGrilleChildren = () => {
        if (!grilleGrid) return;
        Array.from(grilleGrid.children).forEach((card, i) => {
          registerElement(card, { delay: (i % 3) * 65 });
        });
      };
      registerGrilleChildren();

      main.querySelectorAll('.profile-card').forEach((card, i) => {
        if (!card.querySelector('img')) {
          registerElement(card, { delay: (i % 3) * 75 });
        }
      });

      // Text containers beneath article images
      main
        .querySelectorAll(
          'article > div.mt-7, article > div.mt-6, article > a > div.mt-6, article > div.mt-5'
        )
        .forEach((block) => {
          registerElement(block, { delay: 100 });
        });

      // Catalog download rows
      document
        .querySelectorAll('#page-catalogs .lg\\:col-span-7 > div')
        .forEach((row, i) => {
          registerElement(row, { delay: (i % 4) * 65 });
        });

      // Panel size reference cards on custom-height page
      document
        .querySelectorAll('#page-elevation .mt-20 > div')
        .forEach((card, i) => {
          registerElement(card, { delay: (i % 2) * 80 });
        });

      // Trim color columns on finishes page
      document
        .querySelectorAll('#page-finishes .mt-16 > div')
        .forEach((col, i) => {
          registerElement(col, { delay: (i % 3) * 75 });
        });

      // Active finish detail strip on finishes page
      const finishStrip = document.querySelector('#page-finishes .mt-12.bg-concrete');
      if (finishStrip) {
        registerElement(finishStrip, { delay: 60 });
      }

      // Studio inspector panel on 3d-mockup page
      const studioPanel = document.querySelector('#page-mockup .lg\\:col-span-4');
      if (studioPanel) {
        registerElement(studioPanel, { delay: 100 });
      }

      // Remaining headings, paragraphs, and standalone CTA button containers
      main.querySelectorAll('h1, h2, h3').forEach((el) => {
        registerElement(el, { delay: 0 });
      });

      main.querySelectorAll('p').forEach((el) => {
        registerElement(el, { delay: 75 });
      });

      document
        .querySelectorAll(
          '#open-inquiry-export, #open-inquiry-catalogs, #page-home a[href="3d-mockup.html"]'
        )
        .forEach((el) => {
          registerElement(el, { delay: 120 });
        });

      // Subtle section eyebrows / stat blocks inside main
      document
        .querySelectorAll(
          '#page-home .bg-ink .grid.sm\\:grid-cols-2 > div, #page-home .bg-ink .grid.sm\\:grid-cols-3 > div'
        )
        .forEach((el, i) => {
          registerElement(el, { delay: (i % 3) * 75 });
        });

      document
        .querySelectorAll('#page-home section:nth-of-type(2) .lg\\:col-span-4 > p')
        .forEach((el) => {
          registerElement(el, { delay: 0 });
        });

      // Observe dynamic filter updates on profiles.html grille grid
      if (grilleGrid) {
        const mo = new MutationObserver(() => {
          registerGrilleChildren();
          window.requestAnimationFrame(checkInitialViewport);
        });
        mo.observe(grilleGrid, { childList: true });
      }

      // Observe dynamic series tab updates on finishes.html color card groups
      if (colorCardGroups) {
        const ccMo = new MutationObserver(() => {
          registerColorCards();
          window.requestAnimationFrame(checkInitialViewport);
        });
        ccMo.observe(colorCardGroups, { childList: true });
      }

      // Observe dynamic tab/filter updates on feature-walls.html
      if (fwGroups) {
        const fwMo = new MutationObserver(() => {
          registerFwCards();
          window.requestAnimationFrame(checkInitialViewport);
        });
        fwMo.observe(fwGroups, { childList: true });
      }
    }

    if (footer) {
      footer.querySelectorAll('.grid > div').forEach((col, i) => {
        registerElement(col, { delay: (i % 4) * 70 });
      });
      const wordmark = footer.querySelector('.tracking-\\[0\\.14em\\]');
      if (wordmark) {
        registerElement(wordmark, { delay: 80 });
      }
      const copyright = footer.querySelector('.pt-10 > div:last-child');
      if (copyright && copyright !== wordmark) {
        registerElement(copyright, { delay: 140 });
      }
    }

    function checkInitialViewport() {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      for (const el of registered) {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.94 && rect.bottom > vh * 0.04) {
          el.classList.add('sa-visible');
          el.classList.remove('sa-above');
        } else if (rect.bottom <= 0) {
          el.classList.remove('sa-visible');
          el.classList.add('sa-above');
        }
      }
    }

    window.requestAnimationFrame(checkInitialViewport);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollAnimations);
  } else {
    initScrollAnimations();
  }
})();

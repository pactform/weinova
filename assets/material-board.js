/* WEINOVA — Interactive Material Pairing Studio & Moodboard Exporter */
(function () {
  'use strict';

  const STORAGE_KEY = 'weinova_material_board_v1';
  const MAX_ITEMS = 4;

  function loadBoard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_ITEMS) : [];
    } catch (_) {
      return [];
    }
  }

  function saveBoard(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
    } catch (_) {}
  }

  let board = loadBoard();
  let activeLighting = 'daylight';
  let activeLayout = 'equal'; // 'equal' | 'feature' | 'stack'

  const LIGHTING_PRESETS = {
    daylight: {
      label: 'Daylight 5500K',
      filter: 'brightness(1) saturate(1)',
      overlay: 'linear-gradient(120deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.12) 100%)',
      canvasTint: 'rgba(255,255,255,0)',
    },
    warm: {
      label: 'Warm Gallery 3000K',
      filter: 'brightness(0.97) sepia(0.16) saturate(1.06)',
      overlay: 'linear-gradient(180deg, rgba(255,214,160,0.18) 0%, rgba(255,214,160,0.02) 55%, rgba(20,16,12,0.22) 100%)',
      canvasTint: 'rgba(255,205,140,0.10)',
    },
    evening: {
      label: 'Evening Cove 2400K',
      filter: 'brightness(0.82) contrast(1.08) sepia(0.24)',
      overlay: 'linear-gradient(180deg, rgba(255,190,120,0.24) 0%, rgba(15,12,10,0.18) 45%, rgba(10,10,10,0.45) 100%)',
      canvasTint: 'rgba(30,20,12,0.22)',
    },
  };

  function isPinned(src) {
    return board.some((item) => item.src === src);
  }

  function togglePin(item) {
    const idx = board.findIndex((x) => x.src === item.src);
    if (idx >= 0) {
      board.splice(idx, 1);
    } else {
      if (board.length >= MAX_ITEMS) {
        board.shift();
      }
      board.push(item);
    }
    saveBoard(board);
    syncUI();
  }

  // Inject minimal styles for pin buttons & studio overlay
  const style = document.createElement('style');
  style.textContent = `
    .mb-pin-btn {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 12;
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(246, 245, 241, 0.92);
      color: #141414;
      border: 1px solid #DFDDD6;
      font-size: 14px;
      line-height: 1;
      opacity: 0;
      transition: opacity 180ms ease, background-color 180ms ease, color 180ms ease;
      cursor: pointer;
    }
    .cc-card:hover .mb-pin-btn,
    .fw-card:hover .mb-pin-btn,
    .mb-pin-btn.pinned {
      opacity: 1;
    }
    .mb-pin-btn.pinned {
      background: #141414;
      color: #F6F5F1;
      border-color: #141414;
    }
    @media (hover: none) {
      .mb-pin-btn { opacity: 0.9; }
    }
  `;
  document.head.appendChild(style);

  // Floating bottom-right Material Board dock
  const dock = document.createElement('div');
  dock.id = 'mb-dock';
  dock.className = 'fixed bottom-5 right-5 z-40 hidden items-center gap-3 bg-ink text-paper border border-white/15 px-4 py-2.5 shadow-lg';
  dock.innerHTML = `
    <div class="flex items-center -space-x-1.5" id="mb-dock-thumbs"></div>
    <button class="text-[12px] tracking-[0.04em] hover:opacity-75 transition-opacity cursor-pointer" id="mb-open-studio" type="button">
      Material Board (<span id="mb-count">0</span>) →
    </button>
  `;
  document.body.appendChild(dock);

  // Full-Screen Material Pairing Studio Modal
  const studio = document.createElement('div');
  studio.id = 'mb-studio';
  studio.className = 'fixed inset-0 z-50 hidden bg-paper text-ink flex flex-col';
  studio.setAttribute('role', 'dialog');
  studio.setAttribute('aria-modal', 'true');
  studio.setAttribute('aria-label', 'Material Pairing Studio');
  studio.innerHTML = `
    <div class="border-b border-hairline px-5 md:px-10 h-[68px] flex items-center justify-between gap-4 shrink-0">
      <div class="flex items-center gap-4 min-w-0">
        <span class="font-display text-[17px] font-normal tracking-[-0.01em] truncate">Material Pairing Studio</span>
        <span class="hidden sm:inline text-[12px] text-muted" id="mb-studio-count">0 of 4 Pinned</span>
      </div>
      <div class="flex items-center gap-3 md:gap-5 text-[12px] shrink-0">
        <button class="hidden sm:inline-flex items-center gap-1.5 border border-ink px-3.5 py-2 hover:bg-ink hover:text-paper transition-colors cursor-pointer" id="mb-export-png" type="button">
          Export PNG
        </button>
        <button class="bg-ink text-paper px-3.5 py-2 hover:bg-ink/85 transition-colors cursor-pointer" id="mb-request-board" type="button">
          Request Samples
        </button>
        <button class="text-[13px] hover:opacity-60 cursor-pointer pl-1" id="mb-close-studio" type="button">Close ×</button>
      </div>
    </div>

    <div class="border-b border-hairline px-5 md:px-10 py-3 flex flex-wrap items-center justify-between gap-4 text-[12px] bg-concrete/50 shrink-0">
      <div class="flex flex-wrap items-center gap-2" id="mb-lighting-bar">
        <span class="text-muted mr-1">Lighting</span>
        <button class="mb-light-btn px-3 py-1.5 border border-ink bg-ink text-paper cursor-pointer transition-colors" data-light="daylight" type="button">Daylight 5500K</button>
        <button class="mb-light-btn px-3 py-1.5 border border-hairline bg-paper text-ink hover:border-ink cursor-pointer transition-colors" data-light="warm" type="button">Warm Gallery 3000K</button>
        <button class="mb-light-btn px-3 py-1.5 border border-hairline bg-paper text-ink hover:border-ink cursor-pointer transition-colors" data-light="evening" type="button">Evening Cove 2400K</button>
      </div>
      <div class="flex flex-wrap items-center gap-2" id="mb-layout-bar">
        <span class="text-muted mr-1">Proportion</span>
        <button class="mb-layout-btn px-3 py-1.5 border border-ink bg-ink text-paper cursor-pointer transition-colors" data-layout="equal" type="button">Equal Split</button>
        <button class="mb-layout-btn px-3 py-1.5 border border-hairline bg-paper text-ink hover:border-ink cursor-pointer transition-colors" data-layout="feature" type="button">70 : 30 Feature</button>
        <button class="mb-layout-btn px-3 py-1.5 border border-hairline bg-paper text-ink hover:border-ink cursor-pointer transition-colors" data-layout="stack" type="button">Horizontal</button>
        <button class="ml-2 text-muted hover:text-ink underline cursor-pointer" id="mb-clear-all" type="button">Clear</button>
      </div>
    </div>

    <div class="flex-1 min-h-0 relative overflow-hidden bg-concrete" id="mb-canvas-wrap">
      <div class="w-full h-full flex" id="mb-split-stage"></div>
      <div class="pointer-events-none absolute inset-0 transition-all duration-500" id="mb-light-overlay"></div>
    </div>

    <div class="sm:hidden border-t border-hairline px-5 py-3 flex items-center justify-between gap-3 bg-paper shrink-0">
      <button class="flex-1 border border-ink py-2.5 text-[12px] text-center cursor-pointer" id="mb-export-png-m" type="button">Export PNG</button>
      <button class="flex-1 bg-ink text-paper py-2.5 text-[12px] text-center cursor-pointer" id="mb-request-board-m" type="button">Request Samples</button>
    </div>
  `;
  document.body.appendChild(studio);

  function renderStudioStage() {
    const stage = document.getElementById('mb-split-stage');
    const overlay = document.getElementById('mb-light-overlay');
    const countLabel = document.getElementById('mb-studio-count');
    if (!stage) return;

    countLabel.textContent = board.length + ' of ' + MAX_ITEMS + ' Pinned';
    const preset = LIGHTING_PRESETS[activeLighting] || LIGHTING_PRESETS.daylight;
    overlay.style.background = preset.overlay;

    if (board.length === 0) {
      stage.className = 'w-full h-full flex items-center justify-center p-8 text-center';
      stage.innerHTML = `
        <div class="max-w-[360px]">
          <div class="font-display text-[22px] font-light text-ink">No materials pinned yet.</div>
          <p class="mt-2 text-[13px] text-muted leading-[1.6]">Click the + button on any Color Card swatch or Feature Wall mural to compare surfaces edge to edge.</p>
        </div>
      `;
      return;
    }

    const isStack = activeLayout === 'stack';
    stage.className = isStack ? 'w-full h-full flex flex-col' : 'w-full h-full flex flex-col sm:flex-row';

    stage.innerHTML = board.map((item, i) => {
      let flexVal = '1';
      if (activeLayout === 'feature' && board.length >= 2) {
        flexVal = i === 0 ? '2.2' : '1';
      }
      return `
        <div class="relative overflow-hidden min-h-0 min-w-0 group border-white/15 ${i > 0 ? (isStack ? 'border-t' : 'border-t sm:border-t-0 sm:border-l') : ''}" style="flex:${flexVal};">
          <img src="${item.src}" alt="${item.code}" class="w-full h-full object-cover transition-all duration-500" style="filter:${preset.filter};"/>
          <div class="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 bg-paper/92 text-ink border border-hairline px-3.5 py-2 text-[12px]">
            <div class="min-w-0 truncate">
              <span class="font-medium">${item.code}</span>
              <span class="text-muted ml-2">${item.series}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              ${i > 0 ? `<button class="mb-move-left text-muted hover:text-ink cursor-pointer" data-idx="${i}" title="Move left" type="button">←</button>` : ''}
              <button class="mb-remove text-muted hover:text-ink cursor-pointer" data-idx="${i}" title="Remove" type="button">×</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function exportMoodboardPng() {
    if (!board.length) return;
    const W = 1920, H = 1080, footerH = 110;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F6F5F1';
    ctx.fillRect(0, 0, W, H);

    const loads = board.map((item) => new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve({ item, img });
      img.onerror = () => resolve({ item, img: null });
      img.src = item.src;
    }));

    Promise.all(loads).then((results) => {
      const drawH = H - footerH;
      const n = results.length;
      let xCursor = 0;
      const preset = LIGHTING_PRESETS[activeLighting] || LIGHTING_PRESETS.daylight;

      results.forEach(({ item, img }, i) => {
        let colW = W / n;
        if (activeLayout === 'feature' && n >= 2) {
          const totalWeight = 2.2 + (n - 1);
          colW = W * ((i === 0 ? 2.2 : 1) / totalWeight);
        }
        const x = Math.round(xCursor);
        const w = i === n - 1 ? W - x : Math.round(colW);
        xCursor += colW;

        if (img) {
          const imgRatio = img.width / img.height;
          const boxRatio = w / drawH;
          let sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (imgRatio > boxRatio) {
            sw = img.height * boxRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / boxRatio;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, x, 0, w, drawH);
          if (preset.canvasTint) {
            ctx.fillStyle = preset.canvasTint;
            ctx.fillRect(x, 0, w, drawH);
          }
        }
        // Subtle label pill
        ctx.fillStyle = 'rgba(246,245,241,0.92)';
        ctx.fillRect(x + 24, drawH - 64, Math.min(w - 48, 300), 40);
        ctx.fillStyle = '#141414';
        ctx.font = '500 18px Inter, Arial, sans-serif';
        ctx.fillText(item.code + '  ' + item.series, x + 38, drawH - 38);
      });

      // Clean WEINOVA footer strip
      ctx.fillStyle = '#F6F5F1';
      ctx.fillRect(0, drawH, W, footerH);
      ctx.fillStyle = '#DFDDD6';
      ctx.fillRect(0, drawH, W, 1);
      ctx.fillStyle = '#141414';
      ctx.font = '400 28px Manrope, Arial, sans-serif';
      ctx.fillText('WEINOVA', 48, drawH + 64);
      ctx.fillStyle = '#6E6B65';
      ctx.font = '400 18px Inter, Arial, sans-serif';
      ctx.fillText('Material Pairing Specification · ' + preset.label + ' · ' + board.map((b) => b.code).join(', '), 230, drawH + 62);

      const link = document.createElement('a');
      link.download = 'WEINOVA_Material_Board.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  }

  function requestBoardSamples() {
    studio.classList.add('hidden');
    const modal = document.getElementById('inquiry-modal');
    if (modal) {
      modal.classList.remove('hidden');
      const heightInput = document.getElementById('inq-height');
      if (heightInput && board.length) {
        heightInput.value = 'Pinned: ' + board.map((b) => b.code).join(', ');
      }
    }
  }

  function decorateCards() {
    document.querySelectorAll('.cc-card, .fw-card').forEach((card) => {
      const imgWrap = card.querySelector('.overflow-hidden');
      const img = card.querySelector('img');
      if (!imgWrap || !img) return;
      if (!imgWrap.classList.contains('relative')) imgWrap.classList.add('relative');

      const src = img.getAttribute('src') || '';
      const alt = img.getAttribute('alt') || '';
      const codeSpan = card.querySelector('.mt-2\\.5 span:first-child');
      const code = codeSpan ? codeSpan.textContent.trim() : alt;
      const series = alt.replace(code, '').trim() || 'WEINOVA';

      let btn = imgWrap.querySelector('.mb-pin-btn');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mb-pin-btn';
        btn.title = 'Pin to Material Board';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          togglePin({ src, code, series });
        });
        imgWrap.appendChild(btn);
      }
      const pinned = isPinned(src);
      btn.classList.toggle('pinned', pinned);
      btn.textContent = pinned ? '✓' : '+';
      btn.setAttribute('aria-label', pinned ? 'Remove from Material Board' : 'Pin to Material Board');
    });
  }

  function syncUI() {
    decorateCards();
    const countEl = document.getElementById('mb-count');
    const thumbsEl = document.getElementById('mb-dock-thumbs');
    if (countEl) countEl.textContent = String(board.length);
    if (thumbsEl) {
      thumbsEl.innerHTML = board.map((item) => (
        '<img src="' + item.src + '" alt="" class="w-6 h-6 object-cover border border-white/40"/>'
      )).join('');
    }
    if (board.length > 0) {
      dock.classList.remove('hidden');
      dock.classList.add('flex');
    } else {
      dock.classList.add('hidden');
      dock.classList.remove('flex');
    }
    if (!studio.classList.contains('hidden')) {
      renderStudioStage();
    }
  }

  // Event listeners
  document.getElementById('mb-open-studio')?.addEventListener('click', () => {
    studio.classList.remove('hidden');
    renderStudioStage();
  });
  document.getElementById('mb-close-studio')?.addEventListener('click', () => {
    studio.classList.add('hidden');
  });
  document.getElementById('mb-clear-all')?.addEventListener('click', () => {
    board = [];
    saveBoard(board);
    syncUI();
  });
  document.getElementById('mb-export-png')?.addEventListener('click', exportMoodboardPng);
  document.getElementById('mb-export-png-m')?.addEventListener('click', exportMoodboardPng);
  document.getElementById('mb-request-board')?.addEventListener('click', requestBoardSamples);
  document.getElementById('mb-request-board-m')?.addEventListener('click', requestBoardSamples);

  studio.querySelectorAll('.mb-light-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLighting = btn.dataset.light;
      studio.querySelectorAll('.mb-light-btn').forEach((b) => {
        const active = b.dataset.light === activeLighting;
        b.classList.toggle('bg-ink', active);
        b.classList.toggle('text-paper', active);
        b.classList.toggle('border-ink', active);
        b.classList.toggle('bg-paper', !active);
        b.classList.toggle('text-ink', !active);
        b.classList.toggle('border-hairline', !active);
      });
      renderStudioStage();
    });
  });

  studio.querySelectorAll('.mb-layout-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLayout = btn.dataset.layout;
      studio.querySelectorAll('.mb-layout-btn').forEach((b) => {
        const active = b.dataset.layout === activeLayout;
        b.classList.toggle('bg-ink', active);
        b.classList.toggle('text-paper', active);
        b.classList.toggle('border-ink', active);
        b.classList.toggle('bg-paper', !active);
        b.classList.toggle('text-ink', !active);
        b.classList.toggle('border-hairline', !active);
      });
      renderStudioStage();
    });
  });

  document.getElementById('mb-split-stage')?.addEventListener('click', (e) => {
    const rm = e.target.closest('.mb-remove');
    if (rm) {
      const idx = parseInt(rm.dataset.idx, 10);
      if (!isNaN(idx)) {
        board.splice(idx, 1);
        saveBoard(board);
        syncUI();
      }
      return;
    }
    const mv = e.target.closest('.mb-move-left');
    if (mv) {
      const idx = parseInt(mv.dataset.idx, 10);
      if (!isNaN(idx) && idx > 0) {
        const tmp = board[idx - 1];
        board[idx - 1] = board[idx];
        board[idx] = tmp;
        saveBoard(board);
        syncUI();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !studio.classList.contains('hidden')) {
      studio.classList.add('hidden');
    }
  });

  // Watch dynamic grid re-renders on finishes, pet-marble-murals, artistic-murals
  function init() {
    syncUI();
    ['color-card-groups', 'fw-groups'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        new MutationObserver(() => decorateCards()).observe(el, { childList: true });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

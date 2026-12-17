/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   Оптимизация загрузки картинок на iOS/Android:
   - перерисовка при обновлении таблицы
   - lh3 (быстро) → Drive thumbnail (надёжно) → 2 ретрая
   - мгновенный лайтбокс из миниатюры + фоновая подгрузка full
   - предзагрузка при касании/наведении
   ========================================================= */

const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTX-6I2upryoFacmKoA8jaO1DrbMpbdNG_uGM-jNJsbJzzptfkI-YCQPkYZ2GCDFgNoL5NuEY0_tL7i/pub?output=csv";

const COVER_ALLOWED = ['чай', 'чай авторский', 'лимонады', 'напитки', 'пиво', 'кофе', 'снеки'];

const MENU_CACHE_KEY = 'spartaMenuCache_v9';

// Размеры под мобильные: меньше вес, выше скорость
const IMG_SIZES = { thumb: 240, cover: 700, full: 1200 };

let modalToken = 0;
let uiCleanups = [];

document.addEventListener('DOMContentLoaded', () => {
  const loadingDiv = document.getElementById('loading');
  const catsContainer = document.getElementById('catsContainer');
  const menuContainer = document.getElementById('menuContainer');

  if (!catsContainer || !menuContainer) return;

  // Чистим старые ключи кэша
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('spartaMenuCache') && k !== MENU_CACHE_KEY) {
        localStorage.removeItem(k);
      }
    });
  } catch (e) {}

  // Единый перехват ошибок картинок внутри меню
  menuContainer.addEventListener('error', handleMenuImageError, true);

  const cachedRaw = localStorage.getItem(MENU_CACHE_KEY);
  if (cachedRaw) {
    try {
      renderMenu(JSON.parse(cachedRaw));
    } catch (e) {
      console.error('Ошибка кэша', e);
    }
  } else if (loadingDiv) {
    loadingDiv.innerHTML = '<div class="spinner"></div>';
  }

  fetch(CSV_URL, { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error('Ошибка сети: ' + response.status);
      return response.text();
    })
    .then(csvText => {
      if (csvText.includes('<!DOCTYPE html>')) {
        alert("ОШИБКА: Вы опубликовали таблицу как 'Веб-страницу'. Нужно выбрать формат CSV!");
        return;
      }

      const menuData = parseCSV(csvText);
      const newRaw = JSON.stringify(menuData);

      // Если данные изменились (или кэша не было) — сохраняем и перерисовываем
      if (newRaw !== cachedRaw) {
        try {
          localStorage.setItem(MENU_CACHE_KEY, newRaw);
        } catch (e) {}

        const prevScroll = window.scrollY;
        renderMenu(menuData);
        if (prevScroll > 0) {
          window.scrollTo(0, prevScroll);
        }
      }
    })
    .catch(error => {
      console.error('ОШИБКА:', error);
      if (!cachedRaw && loadingDiv) {
        loadingDiv.innerHTML = 'Не удалось загрузить меню. Проверьте интернет.';
      }
    });
});

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Возвращает быстрый и запасной URL + полноразмерные варианты
function getImageInfo(imageField, size = 'thumb') {
  if (!imageField) return { src: '', fallback: '', full: '', fullFallback: '' };

  let raw = String(imageField).trim().replace(/^["']|["']$/g, '');
  if (!raw || raw.includes('../')) return { src: '', fallback: '', full: '', fullFallback: '' };

  const w = IMG_SIZES[size] || IMG_SIZES.thumb;
  const wFull = IMG_SIZES.full;

  if (raw.startsWith('http')) {
    if (raw.includes('google.com') || raw.includes('googleusercontent.com')) {
      const match = raw.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        const id = match[1];
        return {
          // Основной: прямой CDN-адрес (быстро, долгий кэш браузера)
          src: `https://lh3.googleusercontent.com/d/${id}=w${w}`,
          // Запасной: Drive thumbnail (работает даже для только что загруженных файлов)
          fallback: `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`,
          full: `https://lh3.googleusercontent.com/d/${id}=w${wFull}`,
          fullFallback: `https://drive.google.com/thumbnail?id=${id}&sz=w${wFull}`
        };
      }
      return { src: '', fallback: '', full: '', fullFallback: '' };
    }

    // Внешняя обычная ссылка
    return { src: raw, fallback: '', full: raw, fullFallback: '' };
  }

  // Локальный файл из папки img/
  const path = raw.startsWith('img/') ? raw : `img/${raw}`;
  return { src: path, fallback: '', full: path, fullFallback: '' };
}

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const result = [];
  let row = [];
  let currentVal = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];
    if (char === '"') {
      if (inQuotes && nextChar === '"') { currentVal += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (char === ',' && !inQuotes) {
      row.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (currentVal || row.length > 0) {
        row.push(currentVal.trim());
        result.push(row);
        row = [];
        currentVal = '';
      }
      if (char === '\r' && nextChar === '\n') i++;
    } else {
      currentVal += char;
    }
  }
  if (currentVal || row.length > 0) {
    row.push(currentVal.trim());
    result.push(row);
  }

  const menuData = [];
  for (let i = 1; i < result.length; i++) {
    const r = result[i];
    if (r.length >= 2 && (r[0] || r[1])) {
      const rawDesc = (r[4] || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      menuData.push({
        category: r[0] || '',
        name: r[1] || '',
        price: r[2] || '',
        weight: r[3] || '',
        desc: rawDesc,
        image: r[5] || ''
      });
    }
  }
  return menuData;
}

// Обработчик ошибок изображений: fallback → 2 ретрая → аккуратно скрыть
function handleMenuImageError(event) {
  const img = event.target;
  if (!img || img.tagName !== 'IMG' || !img.closest('#menuContainer')) return;

  const stage = img.dataset.stage || '0';

  // Первая ошибка: пробуем запасной Drive thumbnail
  if (stage === '0') {
    const fb = img.dataset.fallback;
    if (fb && img.src !== fb) {
      img.dataset.stage = '1';
      img.src = fb;
      return;
    }
  }

  // Вторая/последующие ошибки: до 2 повторов с задержкой
  const retries = parseInt(img.dataset.retries || '0', 10);
  if (retries < 2) {
    img.dataset.retries = String(retries + 1);
    const base = img.dataset.fallback || img.src;
    const delay = retries === 0 ? 1200 : 3000;
    const retryUrl = base + (base.includes('?') ? '&' : '?') + '_r=' + Date.now();

    setTimeout(() => {
      if (img.isConnected) img.src = retryUrl;
    }, delay);
    return;
  }

  // Окончательная ошибка: скрываем картинку без знака «?»
  img.classList.add('card__img--error');
  if (img.classList.contains('card__img')) {
    img.classList.add('is-loaded');
  } else {
    // Обложка категории
    img.style.display = 'none';
  }
}

function renderMenu(data) {
  const catsContainer = document.getElementById('catsContainer');
  const menuContainer = document.getElementById('menuContainer');
  if (!catsContainer || !menuContainer) return;

  catsContainer.innerHTML = '';
  menuContainer.innerHTML = '';

  const grouped = {};
  data.forEach(item => {
    if (!item.category) return;
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  });

  let catIndex = 0;

  for (const [catName, rawItems] of Object.entries(grouped)) {
    const catId = 'cat-' + catIndex;
    const isFirstCat = catIndex === 0;
    catIndex++;

    const navLink = document.createElement('a');
    navLink.href = '#' + catId;
    navLink.textContent = catName;
    catsContainer.appendChild(navLink);

    const catLower = catName.trim().toLowerCase();
    const itemsWithImg = rawItems.filter(it => getImageInfo(it.image, 'thumb').src);

    const pureCoverIndex = rawItems.findIndex(it => {
      const img = getImageInfo(it.image, 'thumb').src;
      if (!img) return false;
      const noPrice = !it.price.trim();
      const isBannerName = /общ|обложк|баннер|фото/i.test(it.name);
      const isSameAsCat = it.name.trim().toLowerCase() === catLower;
      return noPrice && (isBannerName || isSameAsCat);
    });

    let coverInfo = null;
    let displayItems = rawItems.slice();

    if (pureCoverIndex !== -1) {
      coverInfo = getImageInfo(rawItems[pureCoverIndex].image, 'cover');
      displayItems.splice(pureCoverIndex, 1);
    } else if (
      COVER_ALLOWED.includes(catLower) &&
      itemsWithImg.length === 1 &&
      rawItems.length > 1
    ) {
      coverInfo = getImageInfo(itemsWithImg[0].image, 'cover');
    }

    const section = document.createElement('section');
    section.className = 'cat';
    section.id = catId;

    let html = `
      <div class="cat__head">
        <h2 class="cat__title">${escapeHTML(catName)}</h2>
        <span class="cat__count">${displayItems.length} поз.</span>
      </div>
    `;

    if (coverInfo && coverInfo.src) {
      html += `
        <div class="cat__cover" data-cat="${escapeHTML(catName)}">
          <img src="${escapeHTML(coverInfo.src)}"
               data-fallback="${escapeHTML(coverInfo.fallback)}"
               data-full="${escapeHTML(coverInfo.full)}"
               data-full-fallback="${escapeHTML(coverInfo.fullFallback)}"
               referrerpolicy="no-referrer"
               alt="${escapeHTML(catName)}"
               loading="${isFirstCat ? 'eager' : 'lazy'}"
               decoding="async"
               ${isFirstCat ? 'fetchpriority="high"' : ''}
               onload="this.classList.add('is-loaded')">
          <span class="cat__cover-badge">Нажмите, чтобы посмотреть все</span>
        </div>
      `;
    }

    displayItems.forEach((item, idx) => {
      const imgInfo = getImageInfo(item.image, 'thumb');
      const safeName = escapeHTML(item.name);
      const safeDesc = escapeHTML(item.desc);
      const safePrice = escapeHTML(item.price);
      const safeWeight = escapeHTML(item.weight);

      if (coverInfo && coverInfo.src) {
        html += `
          <div class="row" data-name="${safeName}" data-desc="${safeDesc}" data-weight="${safeWeight}" data-price="${safePrice}">
            <div class="row__main">
              <span class="row__name">${safeName}</span>
              ${safeDesc ? `<span class="row__desc">${safeDesc}</span>` : ''}
            </div>
            ${safeWeight ? `<span class="row__weight">${safeWeight}</span>` : ''}
            ${safePrice ? `<span class="row__price">${safePrice}</span>` : ''}
          </div>
        `;
      } else if (imgInfo.src) {
        const loading = isFirstCat && idx < 4 ? 'eager' : 'lazy';
        const priorityAttr = isFirstCat && idx < 2 ? 'fetchpriority="high"' : '';
        html += `
          <article class="card">
            <div class="card__thumb">
              <img class="card__img"
                   src="${escapeHTML(imgInfo.src)}"
                   data-fallback="${escapeHTML(imgInfo.fallback)}"
                   data-full="${escapeHTML(imgInfo.full)}"
                   data-full-fallback="${escapeHTML(imgInfo.fullFallback)}"
                   referrerpolicy="no-referrer"
                   alt="${safeName}"
                   loading="${loading}"
                   decoding="async"
                   ${priorityAttr}
                   onload="this.classList.add('is-loaded')">
            </div>
            <div class="card__body">
              <div class="card__top">
                <h3 class="card__name">${safeName}</h3>
                ${safePrice ? `<span class="card__price">${safePrice}</span>` : ''}
              </div>
              ${safeDesc ? `<p class="card__desc">${safeDesc}</p>` : ''}
              ${safeWeight ? `<div class="card__meta"><span class="card__weight">${safeWeight}</span></div>` : ''}
            </div>
          </article>
        `;
      } else {
        html += `
          <div class="row">
            <div class="row__main">
              <span class="row__name">${safeName}</span>
              ${safeDesc ? `<span class="row__desc">${safeDesc}</span>` : ''}
            </div>
            ${safeWeight ? `<span class="row__weight">${safeWeight}</span>` : ''}
            ${safePrice ? `<span class="row__price">${safePrice}</span>` : ''}
          </div>
        `;
      }
    });

    section.innerHTML = html;
    menuContainer.appendChild(section);
  }

  initUI();
}

// Предзагрузка полноразмерного фото при касании/наведении
function warmFullImage(containerEl) {
  const img = containerEl.querySelector('img');
  if (!img) return;
  const fullUrl = img.dataset.full;
  if (!fullUrl || img.dataset.warmed) return;
  img.dataset.warmed = '1';
  const pre = new Image();
  pre.src = fullUrl;
}

function initUI() {
  // Снимаем слушатели с прошлого рендера
  uiCleanups.forEach(fn => fn());
  uiCleanups = [];

  function addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    uiCleanups.push(() => target.removeEventListener(type, handler, options));
  }

  const catLinks = document.querySelectorAll('.cats a');
  const sections = document.querySelectorAll('.cat');
  const catsContainer = document.querySelector('.cats__inner');
  const topbar = document.querySelector('.topbar');
  const catsNav = document.querySelector('.cats');
  if (catLinks.length === 0) return;

  let isAutoScrolling = false;
  let scrollTimeout;

  const updateActiveCategory = () => {
    if (isAutoScrolling) return;
    let currentId = '';
    const topbarHeight = topbar ? topbar.offsetHeight : 0;
    const catsHeight = catsNav ? catsNav.offsetHeight : 0;
    const offset = topbarHeight + catsHeight + 15;
    const isAtBottom = (window.innerHeight + window.scrollY) >= (document.body.offsetHeight - 50);

    if (isAtBottom) {
      currentId = sections[sections.length - 1].getAttribute('id');
    } else {
      sections.forEach(section => {
        const head = section.querySelector('.cat__head');
        if (head && head.getBoundingClientRect().top <= offset) currentId = section.getAttribute('id');
      });
    }
    if (!currentId && sections.length > 0) currentId = sections[0].getAttribute('id');

    let activeLink;
    catLinks.forEach(link => {
      const isActive = link.getAttribute('href') === '#' + currentId;
      link.classList.toggle('is-active', isActive);
      if (isActive) activeLink = link;
    });

    if (activeLink && catsContainer) {
      catsContainer.scrollTo({
        left: activeLink.offsetLeft - (catsContainer.offsetWidth / 2) + (activeLink.offsetWidth / 2),
        behavior: 'smooth'
      });
    }
  };

  let ticking = false;
  addListener(window, 'scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        updateActiveCategory();
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });

  catLinks.forEach(link => {
    addListener(link, 'click', function(e) {
      e.preventDefault();
      const targetSection = document.querySelector(this.getAttribute('href'));
      if (targetSection) {
        isAutoScrolling = true;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => { isAutoScrolling = false; }, 800);
        catLinks.forEach(l => l.classList.remove('is-active'));
        this.classList.add('is-active');
        if (catsContainer) {
          catsContainer.scrollTo({
            left: this.offsetLeft - (catsContainer.offsetWidth / 2) + (this.offsetWidth / 2),
            behavior: 'smooth'
          });
        }
        const offset = (topbar ? topbar.offsetHeight : 0) + (catsNav ? catsNav.offsetHeight : 0) + 12;
        window.scrollTo({
          top: targetSection.getBoundingClientRect().top + window.scrollY - offset,
          behavior: 'smooth'
        });
      }
    });
  });

  const initTimer = setTimeout(updateActiveCategory, 100);
  uiCleanups.push(() => clearTimeout(initTimer));

  // ЛАЙТБОКС
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxDesc = document.getElementById('lightboxDesc');
  const lightboxList = document.getElementById('lightboxList');
  const lightboxClose = document.getElementById('lightboxClose');

  if (lightbox && lightboxImg && lightboxTitle && lightboxDesc && lightboxList) {

    const openModal = ({ thumbSrc, thumbFallback, fullFast, fullSlow, title, desc, itemsList }) => {
      const token = ++modalToken;

      if (thumbSrc) {
        lightboxImg.style.display = 'block';
        lightboxImg.src = thumbSrc;
      } else {
        lightboxImg.style.display = 'none';
        lightboxImg.src = '';
      }

      lightboxImg.onerror = function() {
        lightboxImg.onerror = null;
        if (thumbFallback && lightboxImg.src !== thumbFallback) {
          lightboxImg.src = thumbFallback;
        } else {
          lightboxImg.style.display = 'none';
        }
      };

      // Тихо подгружаем полноразмерное фото и подменяем, когда загрузится
      const targetFull = fullFast || fullSlow;
      if (targetFull) {
        const loader = new Image();
        let triedFallback = false;
        loader.onload = () => {
          if (token !== modalToken) return;
          lightboxImg.onerror = null;
          lightboxImg.style.display = 'block';
          lightboxImg.src = loader.src;
        };
        loader.onerror = () => {
          if (token !== modalToken) return;
          if (!triedFallback && fullSlow && loader.src !== fullSlow) {
            triedFallback = true;
            loader.src = fullSlow;
          }
        };
        loader.src = targetFull;
      }

      lightboxTitle.textContent = title || '';
      lightboxDesc.textContent = desc || '';
      lightboxDesc.style.display = desc ? 'block' : 'none';

      if (itemsList && itemsList.length) {
        lightboxList.innerHTML = itemsList.map(it => `
          <div class="lightbox__item">
            <div class="lightbox__item-top">
              <span class="lightbox__item-name">${escapeHTML(it.name)}</span>
              ${it.price ? `<span class="lightbox__item-price">${escapeHTML(it.price)}</span>` : ''}
            </div>
            ${(it.weight || it.desc) ? `
              <div class="lightbox__item-sub">
                ${it.weight ? escapeHTML(it.weight) : ''}${it.weight && it.desc ? ' — ' : ''}${it.desc ? escapeHTML(it.desc) : ''}
              </div>
            ` : ''}
          </div>
        `).join('');
      } else {
        lightboxList.innerHTML = '';
      }

      lightbox.classList.add('is-open');
      document.body.classList.add('lightbox-open');
    };

    // Клики по обложкам
    document.querySelectorAll('.cat__cover').forEach(cover => {
      addListener(cover, 'touchstart', () => warmFullImage(cover), { passive: true });
      addListener(cover, 'pointerenter', () => warmFullImage(cover));

      addListener(cover, 'click', function() {
        const catName = this.dataset.cat;
        const img = this.querySelector('img');
        const failed = !img || img.style.display === 'none';
        const thumbSrc = failed ? '' : (img.currentSrc || img.src || '');
        const thumbFallback = img && img.dataset.fallback ? img.dataset.fallback : '';
        const fullFast = img && img.dataset.full ? img.dataset.full : '';
        const fullSlow = img && img.dataset.fullFallback ? img.dataset.fullFallback : '';

        const section = this.closest('.cat');
        const rows = section ? Array.from(section.querySelectorAll('.row')) : [];
        const itemsList = rows.map(r => ({
          name: r.dataset.name || '',
          price: r.dataset.price || '',
          weight: r.dataset.weight || '',
          desc: r.dataset.desc || ''
        })).filter(it => it.name);

        openModal({
          thumbSrc,
          thumbFallback,
          fullFast,
          fullSlow,
          title: catName,
          desc: '',
          itemsList
        });
      });
    });

    // Клики по карточкам с фото
    document.querySelectorAll('.card').forEach(card => {
      addListener(card, 'touchstart', () => warmFullImage(card), { passive: true });
      addListener(card, 'pointerenter', () => warmFullImage(card));

      const img = card.querySelector('.card__img');
      const name = card.querySelector('.card__name');
      const desc = card.querySelector('.card__desc');
      if (img) {
        addListener(card, 'click', function(e) {
          if (e.target.tagName.toLowerCase() === 'a') return;

          const failed = img.classList.contains('card__img--error');
          const thumbSrc = failed ? '' : (img.currentSrc || img.src || '');
          const thumbFallback = img.dataset.fallback || '';
          const fullFast = img.dataset.full || '';
          const fullSlow = img.dataset.fullFallback || '';

          openModal({
            thumbSrc,
            thumbFallback,
            fullFast,
            fullSlow,
            title: name ? name.textContent : '',
            desc: desc ? desc.textContent : '',
            itemsList: null
          });
        });
      }
    });

    const closeLightbox = () => {
      modalToken++;
      lightbox.classList.remove('is-open');
      document.body.classList.remove('lightbox-open');
      lightboxImg.onerror = null;
      setTimeout(() => { lightboxImg.src = ''; }, 250);
    };

    if (lightboxClose) addListener(lightboxClose, 'click', closeLightbox);
    addListener(lightbox, 'click', function(e) {
      if (e.target === lightbox) closeLightbox();
    });
    addListener(document, 'keydown', function(e) {
      if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
    });
  }
}
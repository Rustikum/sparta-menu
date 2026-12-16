/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   Исправлена обложка на мобильных + Салаты с личными фото
   ========================================================= */

const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTX-6I2upryoFacmKoA8jaO1DrbMpbdNG_uGM-jNJsbJzzptfkI-YCQPkYZ2GCDFgNoL5NuEY0_tL7i/pub?output=csv";

// Категории, где допускается общая фотография на всю категорию
const COVER_ALLOWED = ['чай', 'чай авторский', 'лимонады', 'напитки', 'пиво', 'кофе', 'снеки'];

document.addEventListener('DOMContentLoaded', () => {
  const loadingDiv = document.getElementById('loading');
  const catsContainer = document.getElementById('catsContainer');
  const menuContainer = document.getElementById('menuContainer');
  
  const cachedData = localStorage.getItem('spartaMenuCache_v5');
  if (cachedData) {
    try {
      const menuData = JSON.parse(cachedData);
      renderMenu(menuData);
    } catch (e) {
      console.error("Ошибка кэша", e);
    }
  } else {
    if (loadingDiv) loadingDiv.innerHTML = '<div class="spinner"></div>';
  }

  fetch(CSV_URL, { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error("Ошибка сети");
      return response.text();
    })
    .then(csvText => {
      if (csvText.includes("<!DOCTYPE html>")) {
        alert("ОШИБКА: Вы опубликовали таблицу как 'Веб-страницу'. Нужно выбрать формат CSV!");
        return;
      }
      const menuData = parseCSV(csvText);
      localStorage.setItem('spartaMenuCache_v5', JSON.stringify(menuData));
      
      if (!cachedData) {
        renderMenu(menuData);
      }
    })
    .catch(error => {
      console.error("ОШИБКА:", error);
      if (!cachedData && loadingDiv) {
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

// Основной адрес — drive.google.com (работает там же, где таблица),
// запасной — lh3.googleusercontent.com
function getImageInfo(imageField) {
  if (!imageField) return { src: '', fallback: '' };

  let raw = String(imageField).trim().replace(/^["']|["']$/g, '');
  if (!raw || raw.includes('../')) return { src: '', fallback: '' };

  if (raw.startsWith('http')) {
    if (raw.includes('google.com') || raw.includes('googleusercontent.com')) {
      const match = raw.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        const id = match[1];
        return {
          src: `https://drive.google.com/thumbnail?id=${id}&sz=w1200`,
          fallback: `https://lh3.googleusercontent.com/d/${id}=w1200`
        };
      }
    }
    return { src: raw, fallback: '' };
  }

  if (raw.startsWith('img/')) return { src: raw, fallback: '' };
  return { src: `img/${raw}`, fallback: '' };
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
  if (currentVal || row.length > 0) { row.push(currentVal.trim()); result.push(row); }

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
    const catId = 'cat-' + catIndex++;
    const navLink = document.createElement('a');
    navLink.href = '#' + catId;
    navLink.textContent = catName;
    catsContainer.appendChild(navLink);

    const catLower = catName.trim().toLowerCase();
    const itemsWithImg = rawItems.filter(it => getImageInfo(it.image).src);

    // Явная строка-обложка (пустая цена + название "Общее фото"/"Обложка"/само название категории)
    const pureCoverIndex = rawItems.findIndex(it => {
      const img = getImageInfo(it.image).src;
      if (!img) return false;
      const noPrice = !it.price.trim();
      const isBannerName = /общ|обложк|баннер|фото/i.test(it.name);
      const isSameAsCat = it.name.trim().toLowerCase() === catLower;
      return noPrice && (isBannerName || isSameAsCat);
    });

    let coverImg = '';
    let coverFallback = '';
    let displayItems = rawItems.slice();

    if (pureCoverIndex !== -1) {
      const info = getImageInfo(rawItems[pureCoverIndex].image);
      coverImg = info.src;
      coverFallback = info.fallback;
      displayItems.splice(pureCoverIndex, 1);
    } else if (
      COVER_ALLOWED.includes(catLower) &&
      itemsWithImg.length === 1 &&
      rawItems.length > 1
    ) {
      const info = getImageInfo(itemsWithImg[0].image);
      coverImg = info.src;
      coverFallback = info.fallback;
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

    if (coverImg) {
      const fbAttr = coverFallback ? `data-fallback="${coverFallback}"` : '';
      html += `
        <div class="cat__cover" data-cat="${escapeHTML(catName)}">
          <img src="${coverImg}" ${fbAttr} referrerpolicy="no-referrer"
               alt="${escapeHTML(catName)}" loading="eager" decoding="async"
               onerror="if(this.dataset.fallback){this.src=this.dataset.fallback; delete this.dataset.fallback;}else{this.closest('.cat__cover').style.display='none';}">
          <span class="cat__cover-badge">Нажмите, чтобы посмотреть все</span>
        </div>
      `;
    }

    displayItems.forEach(item => {
      const imgInfo = getImageInfo(item.image);
      const safeName = escapeHTML(item.name);
      const safeDesc = escapeHTML(item.desc);
      const safePrice = escapeHTML(item.price);
      const safeWeight = escapeHTML(item.weight);

      if (coverImg) {
        // Строки под общей обложкой — неактивные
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
        // Карточка с собственным фото — кликабельная
        const fbAttr = imgInfo.fallback ? `data-fallback="${imgInfo.fallback}"` : '';
        html += `
          <article class="card">
            <img class="card__img" src="${imgInfo.src}" ${fbAttr} referrerpolicy="no-referrer"
                 alt="${safeName}" loading="lazy" decoding="async"
                 onerror="if(this.dataset.fallback){this.src=this.dataset.fallback; delete this.dataset.fallback;}else{this.onerror=null; this.classList.add('card__img--error');}">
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
        // Строка без фото — неактивная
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

function initUI() {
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
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => { updateActiveCategory(); ticking = false; });
      ticking = true;
    }
  }, { passive: true });

  catLinks.forEach(link => {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      const targetSection = document.querySelector(this.getAttribute('href'));
      if (targetSection) {
        isAutoScrolling = true;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => { isAutoScrolling = false; }, 800);
        catLinks.forEach(l => l.classList.remove('is-active'));
        this.classList.add('is-active');
        if (catsContainer) {
          catsContainer.scrollTo({ left: this.offsetLeft - (catsContainer.offsetWidth / 2) + (this.offsetWidth / 2), behavior: 'smooth' });
        }
        const offset = (topbar ? topbar.offsetHeight : 0) + (catsNav ? catsNav.offsetHeight : 0) + 12;
        window.scrollTo({ top: targetSection.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
      }
    });
  });
  setTimeout(updateActiveCategory, 100);

  // ЛАЙТБОКС
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxDesc = document.getElementById('lightboxDesc');
  const lightboxList = document.getElementById('lightboxList');
  const lightboxClose = document.getElementById('lightboxClose');

  if (lightbox && lightboxImg && lightboxTitle && lightboxDesc && lightboxList) {
    
    const openModal = (imgSrc, title, desc, itemsList) => {
      if (imgSrc) {
        lightboxImg.src = imgSrc;
        lightboxImg.style.display = 'block';
      } else {
        lightboxImg.style.display = 'none';
        lightboxImg.src = '';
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

    // 1. Клик по общей обложке категории
    document.querySelectorAll('.cat__cover').forEach(cover => {
      cover.addEventListener('click', function() {
        const catName = this.dataset.cat;
        const img = this.querySelector('img');
        const section = this.closest('.cat');
        const rows = section ? Array.from(section.querySelectorAll('.row')) : [];
        const itemsList = rows.map(r => ({
          name: r.dataset.name || '',
          price: r.dataset.price || '',
          weight: r.dataset.weight || '',
          desc: r.dataset.desc || ''
        })).filter(it => it.name);

        openModal(img ? img.src : '', catName, '', itemsList);
      });
    });

    // 2. Клик по карточке с фото
    document.querySelectorAll('.card').forEach(card => {
      const img = card.querySelector('.card__img');
      const name = card.querySelector('.card__name');
      const desc = card.querySelector('.card__desc');
      if (img) {
        card.addEventListener('click', function(e) {
          if (e.target.tagName.toLowerCase() === 'a') return;
          openModal(
            img.src,
            name ? name.textContent : '',
            desc ? desc.textContent : '',
            null
          );
        });
      }
    });

    const closeLightbox = () => {
      lightbox.classList.remove('is-open'); 
      document.body.classList.remove('lightbox-open');
      setTimeout(() => { lightboxImg.src = ''; }, 250);
    };
    
    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', function(e) { if (e.target === lightbox) closeLightbox(); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox(); });
  }
} 
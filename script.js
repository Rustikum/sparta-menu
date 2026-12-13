/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   С кэшированием, лоадером и текстом в лайтбоксе
   ========================================================= */

const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTX-6I2upryoFacmKoA8jaO1DrbMpbdNG_uGM-jNJsbJzzptfkI-YCQPkYZ2GCDFgNoL5NuEY0_tL7i/pub?output=csv";

document.addEventListener('DOMContentLoaded', () => {
  const loadingDiv = document.getElementById('loading');
  const catsContainer = document.getElementById('catsContainer');
  const menuContainer = document.getElementById('menuContainer');
  
  // 1. БЕРЕМ ИЗ КЭША
  const cachedData = localStorage.getItem('spartaMenuCache');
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

  // 2. ЗАГРУЖАЕМ СВЕЖИЕ ДАННЫЕ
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
      localStorage.setItem('spartaMenuCache', JSON.stringify(menuData));
      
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
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function getImageUrl(imageField) {
  if (!imageField) return '';
  if (imageField.includes('../')) return '';
  if (imageField.startsWith('http')) {
    const match = imageField.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
    if (match && match[1]) return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w2000`;
    return imageField;
  }
  return `img/${imageField}`;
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
      menuData.push({ category: r[0] || '', name: r[1] || '', price: r[2] || '', weight: r[3] || '', desc: r[4] || '', image: r[5] || '' });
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
  for (const [catName, items] of Object.entries(grouped)) {
    const catId = 'cat-' + catIndex++;
    const navLink = document.createElement('a');
    navLink.href = '#' + catId;
    navLink.textContent = catName;
    catsContainer.appendChild(navLink);

    const section = document.createElement('section');
    section.className = 'cat';
    section.id = catId;
    
    let html = `
      <div class="cat__head">
        <h2 class="cat__title">${escapeHTML(catName)}</h2>
        <span class="cat__count">${items.length} поз.</span>
      </div>
    `;

    items.forEach(item => {
      const imageSrc = getImageUrl(item.image);
      const safeName = escapeHTML(item.name);
      const safeDesc = escapeHTML(item.desc);
      const safePrice = escapeHTML(item.price);
      const safeWeight = escapeHTML(item.weight);

      if (imageSrc) {
        html += `
          <article class="card">
            <img class="card__img" src="${imageSrc}" alt="${safeName}" loading="lazy" decoding="async">
            <div class="card__body">
              <div class="card__top"><h3 class="card__name">${safeName}</h3><span class="card__price">${safePrice}</span></div>
              ${safeDesc ? `<p class="card__desc">${safeDesc}</p>` : ''}
              ${safeWeight ? `<div class="card__meta"><span class="card__weight">${safeWeight}</span></div>` : ''}
            </div>
          </article>
        `;
      } else {
        html += `
          <div class="row">
            <div class="row__main"><span class="row__name">${safeName}</span>${safeDesc ? `<span class="row__desc">${safeDesc}</span>` : ''}</div>
            ${safeWeight ? `<span class="row__weight">${safeWeight}</span>` : ''}
            <span class="row__price">${safePrice}</span>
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
        const offset = (topbar ? topbar.offsetHeight : 0) + (catsNav ? catsNav.offsetHeight : 0) + 10;
        window.scrollTo({ top: targetSection.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
      }
    });
  });
  setTimeout(updateActiveCategory, 100);

  // ОБНОВЛЕННЫЙ ЛАЙТБОКС (с текстом)
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxDesc = document.getElementById('lightboxDesc');
  const lightboxClose = document.getElementById('lightboxClose');

  if (lightbox && lightboxImg) {
    document.querySelectorAll('.card').forEach(card => {
      const img = card.querySelector('.card__img');
      const name = card.querySelector('.card__name');
      const desc = card.querySelector('.card__desc');

      if (img) {
        card.addEventListener('click', function(e) {
          if (e.target.tagName.toLowerCase() === 'a') return;
          
          lightboxImg.src = img.src; 
          lightboxImg.alt = img.alt;
          
          // Передаем текст в лайтбокс
          if (lightboxTitle && name) {
            lightboxTitle.textContent = name.textContent;
          }
          if (lightboxDesc) {
            lightboxDesc.textContent = desc ? desc.textContent : '';
          }

          lightbox.classList.add('is-open'); 
          document.body.classList.add('lightbox-open');
        });
      }
    });

    const closeLightbox = () => {
      lightbox.classList.remove('is-open'); 
      document.body.classList.remove('lightbox-open');
      setTimeout(() => { lightboxImg.src = ''; }, 300);
    };
    
    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', function(e) { if (e.target === lightbox) closeLightbox(); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox(); });
  }
}
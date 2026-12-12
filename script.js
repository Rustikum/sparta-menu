/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   Загрузка меню из Google Таблиц + обработка ссылок на фото
   ========================================================= */

// ⚠️ СЮДА ВСТАВЬТЕ ССЫЛКУ ИЗ ВАШЕЙ ОПУБЛИКОВАННОЙ ТАБЛИЦЫ ⚠️
const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTX-6I2upryoFacmKoA8jaO1DrbMpbdNG_uGM-jNJsbJzzptfkI-YCQPkYZ2GCDFgNoL5NuEY0_tL7i/pub?output=csv";

document.addEventListener('DOMContentLoaded', () => {
  const loadingDiv = document.getElementById('loading');
  if (loadingDiv) loadingDiv.innerText = 'Загрузка данных...';

  fetch(CSV_URL)
    .then(response => {
      if (!response.ok) {
        throw new Error("Ошибка сети: " + response.status);
      }
      return response.text();
    })
    .then(csvText => {
      // Проверка, не отдал ли Google вместо CSV обычную страницу
      if (csvText.includes("<!DOCTYPE html>")) {
        alert("ОШИБКА: Вы опубликовали таблицу как 'Веб-страницу'. Нужно выбрать формат CSV!");
        return;
      }

      const menuData = parseCSV(csvText);
      renderMenu(menuData);
    })
    .catch(error => {
      console.error("ОШИБКА:", error);
      if (loadingDiv) loadingDiv.innerHTML = 'Не удалось загрузить меню. Обновите страницу.';
      alert("Не удалось загрузить меню! Проверьте консоль (F12). Ошибка: " + error.message);
    });
});

// Вспомогательная функция: делает ссылку на картинку
function getImageUrl(imageField) {
  if (!imageField) return ''; // Если поле пустое

  // Если это ссылка (начинается с http)
  if (imageField.startsWith('http')) {
    // Проверяем, похоже ли это на ссылку Google Диска
    // Извлекаем ID файла из ссылок вида /file/d/ID/view или ?id=ID
    const match = imageField.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
    
    if (match && match[1]) {
      const fileId = match[1];
      // Возвращаем прямую ссылку на миниатюру Google Диска (ширина 1000px для хорошего качества)
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
    }
    
    // Если это прямая ссылка на другую картинку из интернета
    return imageField;
  }

  // Если там просто имя файла (например, "steak.jpg"), берем его из папки img
  return `img/${imageField}`;
}

// Парсер CSV
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const result = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const row = [];
    let inQuotes = false;
    let currentVal = '';
    
    for (let char of line) {
      if (char === '"') inQuotes = !inQuotes;
      else if (char === ',' && !inQuotes) {
        row.push(currentVal.trim());
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    row.push(currentVal.trim());
    
    if (row[0] || row[1]) {
      result.push({
        category: row[0] || '',
        name: row[1] || '',
        price: row[2] || '',
        weight: row[3] || '',
        desc: row[4] || '',
        image: row[5] || ''
      });
    }
  }
  return result;
}

// Отрисовка HTML
function renderMenu(data) {
  const catsContainer = document.getElementById('catsContainer');
  const menuContainer = document.getElementById('menuContainer');
  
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
    
    // Кнопка навигации
    const navLink = document.createElement('a');
    navLink.href = '#' + catId;
    navLink.textContent = catName;
    catsContainer.appendChild(navLink);

    // Секция с блюдами
    const section = document.createElement('section');
    section.className = 'cat';
    section.id = catId;
    section.innerHTML = `
      <div class="cat__head">
        <h2 class="cat__title">${catName}</h2>
        <span class="cat__count">${items.length} позиций</span>
      </div>
    `;

    items.forEach(item => {
      const imageSrc = getImageUrl(item.image);

      if (imageSrc) {
        // Карточка с фото (ссылка или файл)
        section.innerHTML += `
          <article class="card">
            <img class="card__img" src="${imageSrc}" alt="${item.name}" loading="lazy">
            <div class="card__body">
              <div class="card__top">
                <h3 class="card__name">${item.name}</h3>
                <span class="card__price">${item.price}</span>
              </div>
              ${item.desc ? `<p class="card__desc">${item.desc}</p>` : ''}
              ${item.weight ? `<div class="card__meta"><span class="card__weight">${item.weight}</span></div>` : ''}
            </div>
          </article>
        `;
      } else {
        // Компактная строка без фото
        section.innerHTML += `
          <div class="row">
            <div class="row__main">
              <span class="row__name">${item.name}</span>
              ${item.desc ? `<span class="row__desc">${item.desc}</span>` : ''}
            </div>
            ${item.weight ? `<span class="row__weight">${item.weight}</span>` : ''}
            <span class="row__price">${item.price}</span>
          </div>
        `;
      }
    });

    menuContainer.appendChild(section);
  }

  initUI();
}

// Инициализация интерактивных элементов
function initUI() {
  const catLinks = document.querySelectorAll('.cats a');
  const sections = document.querySelectorAll('.cat');
  const catsContainer = document.querySelector('.cats__inner');
  const topbar = document.querySelector('.topbar');
  const catsNav = document.querySelector('.cats');

  // Плавная прокрутка
  catLinks.forEach(link => {
    link.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId.startsWith('#')) {
        e.preventDefault(); 
        const targetSection = document.querySelector(targetId);
        if (targetSection) {
          const topbarHeight = topbar ? topbar.offsetHeight : 0;
          const catsHeight = catsNav ? catsNav.offsetHeight : 0;
          const offset = topbarHeight + catsHeight + 10; 
          const elementPosition = targetSection.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - offset;
          window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
      }
    });
  });

  // Подсветка активной категории
  if (catLinks.length > 0 && sections.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('id');
        catLinks.forEach(function (link) {
          const isActive = link.getAttribute('href') === '#' + id;
          link.classList.toggle('is-active', isActive);
          if (isActive && catsContainer) {
            const linkLeft = link.offsetLeft;
            const linkWidth = link.offsetWidth;
            const containerWidth = catsContainer.offsetWidth;
            catsContainer.scrollTo({ left: linkLeft - (containerWidth / 2) + (linkWidth / 2), behavior: 'smooth' });
          }
        });
      });
    }, { rootMargin: '-130px 0px -60% 0px', threshold: 0 });
    sections.forEach(section => observer.observe(section));
  }

  // ЛАЙТБОКС (увеличение фото)
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');
  const menuCards = document.querySelectorAll('.card');

  if (lightbox && lightboxImg) {
    menuCards.forEach(card => {
      const img = card.querySelector('.card__img');
      if (img) {
        card.addEventListener('click', function(e) {
          if (e.target.tagName.toLowerCase() === 'a') return;
          lightboxImg.src = img.src;
          lightboxImg.alt = img.alt;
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
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
    });
  }
}
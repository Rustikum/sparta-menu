/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   Плавная прокрутка и галерея (лайтбокс) для фото блюд.
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  
  // 1. ОБРАБОТКА КЛИКА ПО КАТЕГОРИИ
  const catLinks = document.querySelectorAll('.cats a');
  const sections = document.querySelectorAll('.cat');
  const catsContainer = document.querySelector('.cats__inner');
  const topbar = document.querySelector('.topbar');
  const catsNav = document.querySelector('.cats');

  if (catLinks.length > 0) {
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

            window.scrollTo({
              top: offsetPosition,
              behavior: 'smooth'
            });
          }
        }
      });
    });
  }

  // 2. ПОДСВЕТКА АКТИВНОЙ КАТЕГОРИИ ПРИ ПРОКРУТКЕ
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

            catsContainer.scrollTo({
              left: linkLeft - (containerWidth / 2) + (linkWidth / 2),
              behavior: 'smooth'
            });
          }
        });
      });
    }, {
      rootMargin: '-130px 0px -60% 0px',
      threshold: 0
    });

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  // 3. ЛАЙТБОКС (ПРОСМОТР ФОТО)
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');
  // Ищем все карточки с блюдами
  const menuCards = document.querySelectorAll('.card');

  if (lightbox && lightboxImg) {
    
    // Открытие фото по клику на ЛЮБОЕ место карточки
    menuCards.forEach(card => {
      const img = card.querySelector('.card__img');
      
      if (img) {
        card.addEventListener('click', function(e) {
          // Если это ссылка (на всякий случай), не перехватываем
          if (e.target.tagName.toLowerCase() === 'a') return;

          lightboxImg.src = img.src;
          lightboxImg.alt = img.alt;
          lightbox.classList.add('is-open');
          document.body.classList.add('lightbox-open');
        });
      }
    });

    // Функция закрытия
    const closeLightbox = () => {
      lightbox.classList.remove('is-open');
      document.body.classList.remove('lightbox-open');
      setTimeout(() => { lightboxImg.src = ''; }, 300);
    };

    // Клик по крестику
    if (lightboxClose) {
      lightboxClose.addEventListener('click', closeLightbox);
    }

    // Клик по темному фону
    lightbox.addEventListener('click', function(e) {
      if (e.target === lightbox) {
        closeLightbox();
      }
    });

    // Кнопка Esc
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && lightbox.classList.contains('is-open')) {
        closeLightbox();
      }
    });
  }

});
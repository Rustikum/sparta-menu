/* =========================================================
   script.js — СПАРТА ЛАУНЖ
   Плавная прокрутка с учетом липких шапок (Sticky Headers)
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  const catLinks = document.querySelectorAll('.cats a');
  const sections = document.querySelectorAll('.cat');
  const catsContainer = document.querySelector('.cats__inner');
  const topbar = document.querySelector('.topbar');
  const catsNav = document.querySelector('.cats');

  // 1. ОБРАБОТКА КЛИКА ПО КАТЕГОРИИ
  catLinks.forEach(link => {
    link.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      
      if (targetId && targetId.startsWith('#')) {
        e.preventDefault(); 
        const targetSection = document.querySelector(targetId);
        
        if (targetSection) {
          // Считываем реальную высоту липких шапок
          const topbarHeight = topbar ? topbar.offsetHeight : 0;
          const catsHeight = catsNav ? catsNav.offsetHeight : 0;
          
          // Добавляем 10px для красивого зазора над заголовком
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

  // 2. ПОДСВЕТКА АКТИВНОЙ КАТЕГОРИИ ПРИ ПРОКРУТКЕ
  if (catLinks.length && sections.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;

        const id = entry.target.getAttribute('id');

        catLinks.forEach(function (link) {
          const isActive = link.getAttribute('href') === '#' + id;
          link.classList.toggle('is-active', isActive);

          // Автоматически прокручиваем меню категорий, чтобы активная кнопка была по центру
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
      // Настраиваем зону, чтобы раздел считался активным, когда он выходит из-под шапок
      rootMargin: '-130px 0px -60% 0px',
      threshold: 0
    });

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }
});
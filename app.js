(async function () {
  const root = document.getElementById('document-root');
  const brandAr = document.getElementById('brand-ar');
  const brandEn = document.getElementById('brand-en');
  const bookControls = document.getElementById('book-controls');
  const sectionJump = document.getElementById('section-jump');
  const pageJump = document.getElementById('page-jump');
  const toggleGlossBtn = document.getElementById('toggle-gloss');

  const params = new URLSearchParams(window.location.search);
  const bookSlug = params.get('book');
  const storageKey = (slug) => `hlcp_last_page_${slug}`;

  if (!bookSlug) {
    await loadLibrary();
    return;
  }

  bookControls.classList.remove('is-hidden');

  toggleGlossBtn.addEventListener('click', () => {
    const showAll = document.body.classList.toggle('show-all-gloss');
    toggleGlossBtn.textContent = showAll ? 'Hover Only' : 'Show All English';
  });

  document.addEventListener('click', (e) => {
    const clickedUnit = e.target.closest('.word-unit');
    const prevActive = document.querySelector('.word-unit.is-active');
    if (prevActive && prevActive !== clickedUnit) {
      prevActive.classList.remove('is-active');
    }
    if (clickedUnit && !document.body.classList.contains('show-all-gloss')) {
      clickedUnit.classList.toggle('is-active');
    }
  });

  const jumpToPage = (pageId) => {
    if (!pageId) return;
    const el = document.getElementById(pageId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${pageId}`);
    localStorage.setItem(storageKey(bookSlug), pageId);
  };

  sectionJump.addEventListener('change', (e) => jumpToPage(e.target.value));
  pageJump.addEventListener('change', (e) => jumpToPage(e.target.value));

  try {
    const res = await fetch(`books/${encodeURIComponent(bookSlug)}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.title) {
      brandAr.textContent = data.title;
      document.title = `${data.title} — ${data.subtitle || 'Interlinear Reference'}`;
    }
    if (data.subtitle) {
      brandEn.textContent = data.subtitle;
    }

    renderDocument(data);
    restorePosition(bookSlug);
    observeVisiblePages(bookSlug);
  } catch (err) {
    root.innerHTML = `<div class="loading">Failed to load book: ${err.message}</div>`;
  }

  async function loadLibrary() {
    try {
      const res = await fetch('books.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const books = await res.json();
      renderLibrary(books);
    } catch (err) {
      root.innerHTML = `<div class="loading">Failed to load library: ${err.message}</div>`;
    }
  }

  function renderLibrary(books) {
    root.innerHTML = '';
    const list = document.createElement('div');
    list.className = 'library-list';

    for (const book of books) {
      const card = document.createElement('a');
      card.className = 'library-card';
      card.href = `?book=${encodeURIComponent(book.slug)}`;

      const meta = document.createElement('div');
      meta.className = 'library-meta';

      const sub = document.createElement('span');
      sub.className = 'library-subtitle';
      sub.textContent = book.subtitle || '';
      meta.appendChild(sub);

      const badges = document.createElement('div');
      badges.className = 'library-badges';

      if (book.pages) {
        const pagesBadge = document.createElement('span');
        pagesBadge.className = 'page-number-badge';
        pagesBadge.textContent = `${book.pages} pages`;
        badges.appendChild(pagesBadge);
      }

      const savedPage = localStorage.getItem(storageKey(book.slug));
      if (savedPage) {
        const resumeBadge = document.createElement('span');
        resumeBadge.className = 'resume-badge';
        resumeBadge.textContent = `Resume ${savedPage.replace('page-', 'p. ')}`;
        badges.appendChild(resumeBadge);
      }

      meta.appendChild(badges);

      const title = document.createElement('span');
      title.className = 'library-title-ar';
      title.lang = 'ar';
      title.dir = 'rtl';
      title.textContent = book.title;

      card.appendChild(meta);
      card.appendChild(title);
      list.appendChild(card);
    }

    root.appendChild(list);
  }

  function renderDocument(data) {
    root.innerHTML = '';

    for (const page of data.pages) {
      const pageId = `page-${page.page}`;

      const pageOpt = document.createElement('option');
      pageOpt.value = pageId;
      pageOpt.textContent = `Page ${page.page}`;
      pageJump.appendChild(pageOpt);

      if (page.sectionTitle) {
        const secOpt = document.createElement('option');
        secOpt.value = pageId;
        secOpt.textContent = `p.${page.page} — ${page.sectionTitle}`;
        sectionJump.appendChild(secOpt);
      }

      const sectionEl = document.createElement('section');
      sectionEl.className = 'page-card';
      sectionEl.id = pageId;

      const header = document.createElement('div');
      header.className = 'page-header';
      header.innerHTML = `
        <span class="page-number-badge">Page ${page.page}</span>
        <span>${page.sectionTitle ? page.sectionTitle : ''}</span>
      `;
      sectionEl.appendChild(header);

      for (const block of page.blocks) {
        const blockEl = document.createElement('div');
        blockEl.className = 'block';
        if (block.type === 'heading') blockEl.classList.add('block-heading');

        const lineEl = document.createElement('div');
        lineEl.className = 'interlinear-line';
        if (block.align === 'center') lineEl.classList.add('block-center');

        for (const word of block.words) {
          const unit = document.createElement('span');
          unit.className = 'word-unit';
          if (word.note) {
            unit.classList.add('has-note');
            unit.title = word.note;
          }

          const arSpan = document.createElement('span');
          arSpan.className = 'word-ar';
          arSpan.lang = 'ar';
          arSpan.dir = 'rtl';
          arSpan.textContent = word.ar;
          unit.appendChild(arSpan);

          const glossEl = document.createElement('span');
          glossEl.className = 'word-gloss';

          const enSpan = document.createElement('span');
          enSpan.className = 'word-en';
          enSpan.textContent = word.en || '';
          glossEl.appendChild(enSpan);

          if (word.note) {
            const noteBadge = document.createElement('span');
            noteBadge.className = 'word-note-badge';
            noteBadge.textContent = word.note;
            glossEl.appendChild(noteBadge);
          }

          unit.appendChild(glossEl);
          lineEl.appendChild(unit);
        }

        blockEl.appendChild(lineEl);
        sectionEl.appendChild(blockEl);
      }

      root.appendChild(sectionEl);
    }
  }

  function restorePosition(slug) {
    const hashTarget = window.location.hash ? window.location.hash.slice(1) : '';
    const savedTarget = localStorage.getItem(storageKey(slug));
    const targetId = hashTarget || savedTarget;
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      });
    }
  }

  function observeVisiblePages(slug) {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            localStorage.setItem(storageKey(slug), entry.target.id);
            break;
          }
        }
      },
      { rootMargin: '-20% 0px -65% 0px' }
    );
    for (const card of document.querySelectorAll('.page-card')) {
      observer.observe(card);
    }
  }
})();

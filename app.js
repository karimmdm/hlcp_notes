(async function () {
  const root = document.getElementById('document-root');
  const sectionJump = document.getElementById('section-jump');
  const pageJump = document.getElementById('page-jump');
  const toggleGlossBtn = document.getElementById('toggle-gloss');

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

  sectionJump.addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  pageJump.addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  try {
    let data;
    if (window.location.protocol !== 'file:') {
      const res = await fetch('data.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } else if (window.BOOK_DATA) {
      data = window.BOOK_DATA;
    } else {
      throw new Error('BOOK_DATA not loaded');
    }
    renderDocument(data);
  } catch (err) {
    root.innerHTML = `<div class="loading">Failed to load data: ${err.message}</div>`;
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
})();

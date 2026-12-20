(async function () {
  const root = document.getElementById('document-root');
  const brandAr = document.getElementById('brand-ar');
  const brandEn = document.getElementById('brand-en');
  const bookControls = document.getElementById('book-controls');
  const sectionControl = document.getElementById('section-control');
  const pageControl = document.getElementById('page-control');
  const sectionJump = document.getElementById('section-jump');
  const pageJump = document.getElementById('page-jump');
  const toggleGlossBtn = document.getElementById('toggle-gloss');

  const params = new URLSearchParams(window.location.search);
  const bookSlug = params.get('book');
  const noteSlug = params.get('note');
  const diagramSlug = params.get('diagram');
  const storageKey = (slug) => `hlcp_last_page_${slug}`;

  if (noteSlug) {
    await loadNote(noteSlug);
    return;
  }

  if (diagramSlug) {
    await loadDiagram(diagramSlug);
    return;
  }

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

  function showBackOnlyControls() {
    bookControls.classList.remove('is-hidden');
    sectionControl.classList.add('is-hidden');
    pageControl.classList.add('is-hidden');
    toggleGlossBtn.classList.add('is-hidden');
  }

  async function fetchManifestEntry(slug, type) {
    try {
      const res = await fetch('books.json');
      if (!res.ok) return null;
      const items = await res.json();
      return items.find((item) => item.slug === slug && item.type === type) || null;
    } catch {
      return null;
    }
  }

  async function loadLibrary() {
    try {
      const res = await fetch('books.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = await res.json();
      renderLibrary(items);
    } catch (err) {
      root.innerHTML = `<div class="loading">Failed to load library: ${err.message}</div>`;
    }
  }

  function renderLibrary(items) {
    root.innerHTML = '';
    const mutun = items.filter((item) => !item.type || item.type === 'book');
    const notesAndDiagrams = items.filter(
      (item) => item.type === 'note' || item.type === 'diagram'
    );

    const renderSection = (titleText, sectionItems) => {
      const section = document.createElement('section');
      section.className = 'library-section';

      if (notesAndDiagrams.length > 0) {
        const heading = document.createElement('h2');
        heading.className = 'library-section-title';
        heading.textContent = titleText;
        section.appendChild(heading);
      }

      const list = document.createElement('div');
      list.className = 'library-list';

      for (const item of sectionItems) {
        const type = item.type || 'book';
        const card = document.createElement('a');
        card.className = 'library-card';
        card.href = `?${type === 'book' ? 'book' : type}=${encodeURIComponent(item.slug)}`;

        const meta = document.createElement('div');
        meta.className = 'library-meta';

        const sub = document.createElement('span');
        sub.className = 'library-subtitle';
        sub.textContent = item.subtitle || '';
        meta.appendChild(sub);

        const badges = document.createElement('div');
        badges.className = 'library-badges';

        if (type === 'note' || type === 'diagram') {
          const typeBadge = document.createElement('span');
          typeBadge.className = 'type-badge';
          typeBadge.textContent = type === 'note' ? 'Note' : 'Diagram';
          badges.appendChild(typeBadge);
        }

        if (item.pages) {
          const pagesBadge = document.createElement('span');
          pagesBadge.className = 'page-number-badge';
          pagesBadge.textContent = `${item.pages} pages`;
          badges.appendChild(pagesBadge);
        }

        if (type === 'book') {
          const savedPage = localStorage.getItem(storageKey(item.slug));
          if (savedPage) {
            const resumeBadge = document.createElement('span');
            resumeBadge.className = 'resume-badge';
            resumeBadge.textContent = `Resume ${savedPage.replace('page-', 'p. ')}`;
            badges.appendChild(resumeBadge);
          }
        }

        meta.appendChild(badges);

        const title = document.createElement('span');
        title.className = 'library-title-ar';
        title.dir = 'auto';
        title.textContent = item.title;

        card.appendChild(meta);
        card.appendChild(title);
        list.appendChild(card);
      }

      section.appendChild(list);
      root.appendChild(section);
    };

    renderSection('Mutun', mutun);
    if (notesAndDiagrams.length > 0) {
      renderSection('Notes & Diagrams', notesAndDiagrams);
    }
  }

  async function loadNote(slug) {
    showBackOnlyControls();
    const entry = await fetchManifestEntry(slug, 'note');
    const title = entry?.title || slug;
    const subtitle = entry?.subtitle || 'Study Note';
    brandAr.textContent = title;
    brandEn.textContent = subtitle;
    document.title = `${title} — ${subtitle}`;

    try {
      const res = await fetch(`notes/${encodeURIComponent(slug)}.md`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const mdText = await res.text();

      root.innerHTML = '';
      const article = document.createElement('article');
      article.className = 'markdown-body';
      const isVocab = /(^|_)vocab($|_)/.test(slug);
      const mdOptions = isVocab ? { breaks: true } : undefined;
      article.innerHTML = window.marked ? window.marked.parse(mdText, mdOptions) : `<pre>${mdText}</pre>`;

      for (const el of article.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th')) {
        el.setAttribute('dir', 'auto');
      }

      if (isVocab) {
        for (const p of article.querySelectorAll('blockquote > p')) {
          const lines = p.innerHTML.split(/<br\s*\/?>/i);
          if (lines.length < 2) continue;
          const wrapper = document.createDocumentFragment();
          lines.forEach((lineHtml, idx) => {
            const lineEl = document.createElement('div');
            lineEl.setAttribute('dir', idx === 0 ? 'auto' : 'ltr');
            lineEl.innerHTML = lineHtml.trim();
            wrapper.appendChild(lineEl);
          });
          p.replaceWith(wrapper);
        }
      }

      for (const img of article.querySelectorAll('img')) {
        const rawSrc = img.getAttribute('src') || '';
        const normalizedSrc = rawSrc.replace(/^\.\.\//, '');
        if (normalizedSrc.endsWith('.excalidraw')) {
          const svgSrc = normalizedSrc.replace(/\.excalidraw$/, '.svg');
          const frame = wrapDiagramImage(img, svgSrc, normalizedSrc);
          img.replaceWith(frame);
        } else if (
          rawSrc &&
          !/^(https?:|data:|\/|notes\/|diagrams\/|\.\.\/)/.test(rawSrc)
        ) {
          img.setAttribute('src', `notes/${rawSrc.replace(/^\.\//, '')}`);
        }
      }

      root.appendChild(article);
    } catch (err) {
      root.innerHTML = `<div class="loading">Failed to load note: ${err.message}</div>`;
    }
  }

  async function loadDiagram(slug) {
    showBackOnlyControls();
    const entry = await fetchManifestEntry(slug, 'diagram');
    const title = entry?.title || slug;
    const subtitle = entry?.subtitle || 'Excalidraw Diagram';
    brandAr.textContent = title;
    brandEn.textContent = subtitle;
    document.title = `${title} — ${subtitle}`;

    const excalidrawPath = `diagrams/${encodeURIComponent(slug)}.excalidraw`;
    const svgPath = `diagrams/${encodeURIComponent(slug)}.svg`;

    root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'diagram-card diagram-standalone';
    const img = document.createElement('img');
    img.alt = title;
    const frame = wrapDiagramImage(img, svgPath, excalidrawPath);
    card.appendChild(frame);
    root.appendChild(card);
  }

  function wrapDiagramImage(img, svgSrc, excalidrawSrc) {
    const figure = document.createElement('figure');
    figure.className = 'diagram-frame';

    const clonedImg = img.cloneNode(true);
    clonedImg.src = svgSrc;
    clonedImg.loading = 'lazy';

    clonedImg.addEventListener('error', async () => {
      try {
        const svgEl = await renderExcalidrawClientSide(excalidrawSrc);
        svgEl.classList.add('diagram-svg');
        clonedImg.replaceWith(svgEl);
      } catch (err) {
        const errEl = document.createElement('div');
        errEl.className = 'loading';
        errEl.textContent = `Could not render diagram (${excalidrawSrc}): ${err.message}`;
        clonedImg.replaceWith(errEl);
      }
    }, { once: true });

    figure.appendChild(clonedImg);

    if (img.alt) {
      const caption = document.createElement('figcaption');
      caption.className = 'diagram-caption';
      caption.textContent = img.alt;
      figure.appendChild(caption);
    }

    figure.addEventListener('click', () => {
      const content = figure.querySelector('img, svg');
      if (content) openLightbox(content.cloneNode(true));
    });

    return figure;
  }

  async function renderExcalidrawClientSide(excalidrawSrc) {
    const res = await fetch(excalidrawSrc);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const scene = await res.json();
    const { exportToSvg } = await import('https://esm.sh/@excalidraw/excalidraw@0.17.6');
    return exportToSvg({
      elements: scene.elements || [],
      appState: {
        ...(scene.appState || {}),
        exportWithDarkMode: false,
        exportBackground: true,
      },
      files: scene.files || null,
    });
  }

  function openLightbox(node) {
    const overlay = document.createElement('div');
    overlay.className = 'diagram-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'lightbox-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Close');

    const inner = document.createElement('div');
    inner.className = 'lightbox-content';
    inner.appendChild(node);

    const close = () => {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', onKey);

    overlay.appendChild(closeBtn);
    overlay.appendChild(inner);
    document.body.appendChild(overlay);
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

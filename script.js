(() => {
  const root = document.documentElement;
  const header = document.getElementById('siteHeader');
  const navToggle = document.getElementById('navToggle');
  const nav = document.getElementById('siteNav');
  const toTop = document.getElementById('toTop');
  const yearEl = document.getElementById('year');
  const form = document.getElementById('contactForm');
  const heroForm = document.getElementById('heroForm');
  const themeToggle = document.getElementById('themeToggle');
  const EMAIL = 'project.graceworks@gmail.com';

  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const roleFilter = document.querySelector('.role-filter');
  if (roleFilter) {
    const roles = Array.from(document.querySelectorAll('.role[data-team]'));
    const buttons = roleFilter.querySelectorAll('button');
    const count = document.querySelector('.role-count');
    roleFilter.hidden = false;
    count.hidden = false;
    function selectTeam(button) {
      const team = button.dataset.team;
      roles.forEach((role) => { role.hidden = team !== 'all' && role.dataset.team !== team; });
      buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      const visible = roles.filter((role) => !role.hidden).length;
      count.textContent = visible + (visible === 1 ? ' open role' : ' open roles');
    }
    buttons.forEach((button) => button.addEventListener('click', () => selectTeam(button)));
    const requestedTeam = new URLSearchParams(window.location.search).get('team');
    const initialButton = Array.from(buttons).find((button) => button.dataset.team === requestedTeam);
    selectTeam(initialButton || buttons[0]);
  }

  const catalogueLinks = document.querySelectorAll('.catalogue-index-group a');
  if (catalogueLinks.length) {
    function markService() {
      catalogueLinks.forEach((link) => {
        if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    markService();
    window.addEventListener('hashchange', markService);
  }

  // The visitor’s theme choice is shared across the site.
  if (themeToggle) {
    const current = () => (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    const syncPressed = () => themeToggle.setAttribute('aria-pressed', String(current() === 'dark'));
    syncPressed();
    themeToggle.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('tgw-theme', next); } catch (e) {}
      syncPressed();
    });
  }

  // Sticky header hairline + back-to-top visibility
  const onScroll = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (toTop) toTop.classList.toggle('is-visible', window.scrollY > 640);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile menu
  if (navToggle && nav) {
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      navToggle.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    navToggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); navToggle.focus(); }
    });
  }

  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');

  // Run each entrance once, just before it arrives at the bottom of the viewport.
  if (motion.matches && 'IntersectionObserver' in window) {
    const reveals = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('has-entered');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px 20px 0px' });
    document.querySelectorAll('[data-reveal]').forEach((element) => {
      if (element.getBoundingClientRect().top >= window.innerHeight) reveals.observe(element);
    });
  }

  const openMail = (subject, body) => {
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  document.querySelectorAll('.film-dialog').forEach((film) => {
    if (typeof film.showModal !== 'function') return;
    const video = film.querySelector('video');
    document.querySelectorAll(`[data-film="${film.id}"]`).forEach((link) => {
      link.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        film.showModal();
        video.play().catch(() => { /* Native controls remain available. */ });
      });
    });
    film.addEventListener('close', () => video.pause());
    film.addEventListener('click', (event) => {
      if (event.target !== film) return;
      const bounds = film.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) film.close();
    });
  });

  if (form) {
    const selected = new URLSearchParams(location.search).get('service');
    const options = Array.from(form.elements.service.options);
    if (options.some((option) => option.value === selected)) form.elements.service.value = selected;
    document.querySelectorAll('[data-service]').forEach((link) => {
      link.addEventListener('click', () => { form.elements.service.value = link.dataset.service; });
    });
  }

  // Carry the service enquiry into the full contact form.
  if (heroForm && form) {
    heroForm.addEventListener('submit', (e) => {
      e.preventDefault();
      form.email.value = heroForm.email.value.trim();
      form.elements.service.value = heroForm.elements.service.value;
      document.getElementById('contact').scrollIntoView({ behavior: motion.matches ? 'smooth' : 'auto', block: 'start' });
      setTimeout(() => form.name.focus({ preventScroll: true }), motion.matches ? 500 : 0);
    });
  }

  // Contact form -> mailto (no backend on this static site)
  if (form) {
    const status = document.getElementById('enquiryStatus');
    const copy = document.getElementById('copyEnquiry');
    const initialStatus = status.textContent;

    function makeEnquiry() {
      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      const service = form.elements.service.value;
      const message = form.elements.message.value.trim();
      return {
        subject: `New enquiry from ${name} — ${service}`,
        body: `Name: ${name}\nEmail: ${email}\nInterested in: ${service}\n\n${message}`,
      };
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { subject, body } = makeEnquiry();
      openMail(subject, body);
    });

    if (navigator.clipboard && copy) {
      copy.hidden = false;
      copy.addEventListener('click', async () => {
        if (!form.reportValidity()) return;
        const { subject, body } = makeEnquiry();
        try {
          await navigator.clipboard.writeText(`To: ${EMAIL}\nSubject: ${subject}\n\n${body}`);
          status.textContent = 'Enquiry copied. Paste it into an email or message.';
        } catch {
          status.textContent = 'Couldn’t copy the enquiry. Try opening an email draft.';
        }
      });
      form.addEventListener('input', () => {
        if (status.textContent !== initialStatus) status.textContent = initialStatus;
      });
    }
  }

  // Per-role application forms (Careers page)
  document.querySelectorAll('.vacancy-card__toggle').forEach((btn) => {
    const targetForm = document.getElementById(btn.getAttribute('aria-controls'));
    if (!targetForm) return;
    btn.addEventListener('click', () => {
      const wasHidden = targetForm.hasAttribute('hidden');
      targetForm.toggleAttribute('hidden', !wasHidden);
      btn.setAttribute('aria-expanded', String(wasHidden));
      btn.textContent = wasHidden ? 'Hide application form' : 'Apply for this role';
      if (wasHidden) {
        const firstField = targetForm.querySelector('input, textarea');
        if (firstField) firstField.focus();
      }
    });
  });

  document.querySelectorAll('.vacancy-card__form').forEach((vacForm) => {
    vacForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const role = vacForm.getAttribute('data-role');
      const name = vacForm.name.value.trim();
      openMail(
        `Job application — ${role} — ${name}`,
        `Name: ${name}\n` +
          `Email: ${vacForm.email.value.trim()}\n` +
          `Phone: ${vacForm.phone.value.trim()}\n` +
          `Availability: ${vacForm.availability.value}\n` +
          `Applying for: ${role}\n` +
          `Portfolio/resume link: ${vacForm.link.value.trim()}\n\n` +
          `${vacForm.message.value.trim()}`
      );
    });
  });
})();

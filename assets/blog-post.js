import { Component } from '@theme/component';
import { lockScroll, unlockScroll, isClickedOutside } from '@theme/utilities';

/** Builds article-body H2 navigation and enhances the mobile sidebar as a modal drawer. */
class BlogPost extends Component {
  #events;
  #frame;
  #dialog;
  #sidebar;
  #shell;
  #toggle;
  #mobile;
  #closeAnimation;
  #closing;

  connectedCallback() {
    super.connectedCallback();
    this.#initialize();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#destroy();
    this.#initialize();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#destroy();
  }

  #destroy() {
    this.#closeSidebar(false);
    this.#events?.abort();
    cancelAnimationFrame(this.#frame);
    if (this.#shell && this.#sidebar && this.contains(this.#shell) && this.contains(this.#sidebar)) {
      this.#shell.append(this.#sidebar);
    }
    this.#shell?.removeAttribute('data-sidebar-enhanced');
  }

  #initialize() {
    this.#events = new AbortController();
    this.#initializeSidebar();
    const list = this.querySelector('[data-blog-toc]');
    const nav = list?.closest('nav');
    if (!list || !nav) return;
    list.replaceChildren();
    const headings = [...this.querySelectorAll('.blog-post-content h2')].filter((heading) => heading.textContent.trim());
    nav.hidden = headings.length === 0;
    if (!headings.length) return;
    const { signal } = this.#events;
    const links = headings.map((heading, index) => {
      if (!heading.id) {
        const base = `BlogHeading-${this.dataset.sectionId}-${index + 1}`;
        let id = base;
        let suffix = 0;
        while (document.getElementById(id)) id = `${base}-${++suffix}`;
        heading.id = id;
      }
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${encodeURIComponent(heading.id)}`;
      link.textContent = heading.textContent.trim();
      item.append(link);
      list.append(item);
      link.addEventListener('click', async (event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        await this.#closeSidebar();
        if (signal.aborted) return;
        heading.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
        const hadTabindex = heading.hasAttribute('tabindex');
        if (!hadTabindex) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        if (!hadTabindex) heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true, signal });
        history.replaceState(null, '', link.hash);
      }, { signal });
      return link;
    });
    const update = () => {
      const offset = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0;
      let active = 0;
      headings.forEach((heading, index) => {
        if (heading.getBoundingClientRect().top <= offset + 2) active = index;
      });
      links.forEach((link, index) => {
        if (index === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    const schedule = () => {
      cancelAnimationFrame(this.#frame);
      this.#frame = requestAnimationFrame(update);
    };
    document.addEventListener('scroll', schedule, { passive: true, capture: true, signal });
    window.addEventListener('resize', schedule, { passive: true, signal });
    update();
  }

  #initializeSidebar() {
    this.#shell = this.querySelector('.blog-post__sidebar-shell');
    this.#sidebar = this.querySelector('.blog-post__sidebar');
    this.#dialog = this.querySelector('.blog-post__sidebar-dialog');
    this.#toggle = this.querySelector('[data-sidebar-toggle]');
    if (!this.#shell || !this.#sidebar || !(this.#dialog instanceof HTMLDialogElement) || !this.#toggle) return;
    const { signal } = this.#events;
    this.#mobile = matchMedia('(max-width: 749px)');
    const sync = () => {
      this.#closeSidebar(false);
      if (this.#mobile.matches) this.#dialog.append(this.#sidebar);
      else this.#shell.append(this.#sidebar);
      this.#toggle.hidden = !this.#mobile.matches;
    };
    this.#shell.setAttribute('data-sidebar-enhanced', '');
    this.#toggle.addEventListener('click', () => {
      if (!this.#mobile.matches || this.#dialog.open) return;
      this.#dialog.showModal();
      lockScroll(this.#dialog);
      this.#toggle.setAttribute('aria-expanded', 'true');
    }, { signal });
    this.querySelector('[data-sidebar-close]')?.addEventListener('click', () => this.#closeSidebar(), { signal });
    this.#dialog.addEventListener('click', (event) => {
      if (isClickedOutside(event, this.#dialog)) this.#closeSidebar();
    }, { signal });
    this.#dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.#closeSidebar();
    }, { signal });
    this.#dialog.addEventListener('close', () => {
      if (!this.#dialog.open) this.#closeSidebar(false);
    }, { signal });
    this.#mobile.addEventListener('change', sync, { signal });
    sync();
  }

  #closeSidebar(animate = true) {
    const dialog = this.#dialog;
    if (!dialog) return Promise.resolve();
    if (!animate || !dialog.open || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#finishClose(dialog);
      return Promise.resolve();
    }
    if (this.#closing) return this.#closing;
    const direction = getComputedStyle(dialog).direction === 'rtl' ? '100%' : '-100%';
    const animation = dialog.animate(
      [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${direction})`, opacity: 0 }],
      { duration: 200, easing: 'ease-in', fill: 'forwards' }
    );
    this.#closeAnimation = animation;
    this.#closing = animation.finished.catch(() => {}).then(() => {
      if (this.#closeAnimation === animation) this.#finishClose(dialog);
    });
    return this.#closing;
  }

  #finishClose(dialog) {
    const animation = this.#closeAnimation;
    this.#closeAnimation = undefined;
    this.#closing = undefined;
    if (dialog.open) dialog.close();
    animation?.cancel();
    unlockScroll(dialog);
    this.#toggle?.setAttribute('aria-expanded', 'false');
  }
}

if (!customElements.get('blog-post-component')) customElements.define('blog-post-component', BlogPost);

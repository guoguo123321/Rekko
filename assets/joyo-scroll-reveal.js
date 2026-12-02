/** Shared, once-per-element scroll reveal for JOYO section headings and cards. */
export class ScrollReveal {
  /** @type {IntersectionObserver | undefined} */
  #observer;
  /** @type {AbortController | undefined} */
  #events;
  /** @type {Map<HTMLElement, number>} */
  #pending = new Map();
  /** @type {WeakSet<HTMLElement>} */
  #revealed = new WeakSet();
  /** @type {Set<Animation>} */
  #animations = new Set();
  /** @type {Set<HTMLElement>} */
  #deferred = new Set();

  /**
   * Each group starts its own stagger sequence, so headings and separate panels do not add delays.
   * @param {HTMLElement} root
   * @param {Iterable<Element>[]} groups
   * @param {{ duration?: number, stagger?: number, rootMargin?: string, afterReveal?: { group: Iterable<Element>, elements: Iterable<Element> } }} [options]
   */
  connect(root, groups, options = {}) {
    this.destroy();
    const { duration = 800, stagger = 200, rootMargin = '0px' } = options;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !('IntersectionObserver' in window) || window.Shopify?.designMode) return;
    this.#events = new AbortController();
    const { signal } = this.#events;
    const dependencies = new Set(options.afterReveal?.group);
    const activeDependencies = new Set();
    // Reconnects do not replay revealed cards, so their controls must stay visible too.
    const deferControls = dependencies.size > 0 && ![...dependencies].some((element) => this.#revealed.has(element));
    if (deferControls) {
      for (const element of options.afterReveal?.elements ?? []) {
        if (!(element instanceof HTMLElement)) continue;
        this.#deferred.add(element);
        element.setAttribute('data-joyo-reveal-deferred', '');
      }
    }
    this.#observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = /** @type {HTMLElement} */ (entry.target);
        const order = this.#pending.get(element);
        if (order === undefined) continue;
        this.#observer?.unobserve(element);
        this.#pending.delete(element);
        this.#revealed.add(element);
        element.removeAttribute('data-joyo-reveal-pending');
        const animation = element.animate(
          [{ opacity: 0.01, translate: '0 2rem' }, { opacity: 1, translate: '0 0' }],
          { duration, delay: order * stagger, easing: 'cubic-bezier(0, 0, 0.3, 1)', fill: 'backwards' }
        );
        this.#animations.add(animation);
        animation.finished.then(() => this.#animations.delete(animation), () => this.#animations.delete(animation));
        if (deferControls && dependencies.has(element)) {
          activeDependencies.add(animation);
          const finish = () => {
            activeDependencies.delete(animation);
            // Wait for the visible cards, without waiting for slides outside the viewport.
            if (signal.aborted || activeDependencies.size) return;
            for (const target of this.#deferred) target.removeAttribute('data-joyo-reveal-deferred');
            this.#deferred.clear();
          };
          animation.finished.then(finish, finish);
        }
      }
    }, { rootMargin });
    this.observe(groups);
    motion.addEventListener('change', () => {
      if (motion.matches) this.destroy();
    }, { signal });
    // Focused content and editor selections must always be immediately visible.
    root.addEventListener('focusin', () => this.destroy(), { signal });
    root.addEventListener('shopify:block:select', () => this.destroy(), { signal });
  }

  /** Add newly initialized carousel cards without replaying existing ones.
   * @param {Iterable<Element>[]} groups
   */
  observe(groups) {
    if (!this.#observer) return;
    for (const group of groups) {
      let order = 0;
      for (const element of group) {
        const index = order++;
        if (!(element instanceof HTMLElement) || this.#revealed.has(element) || this.#pending.has(element)) continue;
        this.#pending.set(element, index);
        element.setAttribute('data-joyo-reveal-pending', '');
        this.#observer.observe(element);
      }
    }
  }

  destroy() {
    this.#events?.abort();
    this.#events = undefined;
    this.#observer?.disconnect();
    this.#observer = undefined;
    for (const element of this.#pending.keys()) {
      element.removeAttribute('data-joyo-reveal-pending');
      this.#revealed.add(element);
    }
    this.#pending.clear();
    for (const element of this.#deferred) element.removeAttribute('data-joyo-reveal-deferred');
    this.#deferred.clear();
    for (const animation of this.#animations) animation.cancel();
    this.#animations.clear();
  }
}

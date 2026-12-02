import { Component } from '@theme/component';
import { ScrollReveal } from './joyo-scroll-reveal.js';

/** Scroll entrance for static JOYO sections, with title-before-content ordering. */
class SectionReveal extends Component {
  #reveal = new ScrollReveal();

  connectedCallback() {
    super.connectedCallback();
    this.#connectReveal();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#connectReveal();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#reveal.destroy();
  }

  #connectReveal() {
    const selectors = {
      video: '.video__header, .video__banner > .video__media, .video__content > .banner-slide-content > :not(style, script, link, template)',
      reviews: '.customer-reviews__header, .customer-reviews__item',
      hero_image: '.hero-image__header, .hero-image__banner > .hero-image__picture, .hero-image__banner > .hero-image__media, .hero-image__content > .banner-slide-content > :not(style, script, link, template)',
      shop_joyo: '.shop-joyo__header, .shop-joyo__banner, .shop-joyo__image',
      image_list: '.image-list__header, .image-list__item',
      product_meet: '.product-meet__header, .product-meet__item',
      video_swiper: '.video-swiper__header, .video-swiper__carousel',
      download_title: '.download-title__inner > .product-list-header, .download-title-anchor, .download-title__item',
      product_faqs: '.product-intro-faq__header, .product-intro-faq__row',
    };
    if (['image_with_text', 'rich_text'].includes(this.dataset.revealType)) {
      const content = this.querySelector('.section-wrapper__content');
      /** @type {(element: Element) => Element[]} */
      const contentTargets = (element) => {
        if (element.matches('style, script, link, template')) return [];
        if (element.matches('.group-block')) {
          const group = element.querySelector(':scope > .group-block-content');
          if (group) return [...group.children].flatMap(contentTargets);
        }
        return [element];
      };
      const targets = [...(content?.children ?? [])].flatMap(contentTargets);
      this.#reveal.connect(this, [targets], {
        duration: 600,
        rootMargin: '0px 0px 120px 0px',
      });
      return;
    }
    if (this.dataset.revealType === 'footer') {
      // Animate each column independently: its heading first, then its links or form.
      const columns = this.querySelectorAll('.footer-content > *');
      this.#reveal.connect(this, [...columns].map((column) => this.#footerTargets(column)));
      return;
    }
    const selector = selectors[this.dataset.revealType];
    if (selector) {
      const options = this.dataset.revealType === 'reviews'
        ? { duration: 500, stagger: 80, rootMargin: '0px 0px 240px 0px' }
        : this.dataset.revealType === 'image_list'
          // Each card starts on intersection; later rows must not wait for earlier cards.
          ? { duration: 600, stagger: 0, rootMargin: '0px 0px 120px 0px' }
        : this.dataset.revealType === 'download_title'
          ? { duration: 600, stagger: 0, rootMargin: '0px 0px 120px 0px' }
        : ['video', 'hero_image', 'product_meet', 'video_swiper', 'product_faqs'].includes(this.dataset.revealType)
          ? { duration: this.dataset.revealType === 'product_faqs' ? 600 : 800, rootMargin: '0px 0px 120px 0px' }
          : undefined;
      this.#reveal.connect(this, [this.querySelectorAll(selector)], options);
    }
  }

  /** Flatten layout-only groups without animating both a parent and its descendants.
   * @param {Element} element
   * @returns {Element[]}
   */
  #footerTargets(element) {
    if (element.matches('style, script, link, template, [hidden]')) return [];
    if (element.matches('.menu')) {
      return [...element.querySelectorAll('.menu__heading, .menu__details > .details-content')];
    }
    if (element.matches('.group-block')) {
      const content = element.querySelector(':scope > .group-block-content');
      if (content) return [...content.children].flatMap((child) => this.#footerTargets(child));
    }
    return [element];
  }
}

if (!customElements.get('joyo-section-reveal')) customElements.define('joyo-section-reveal', SectionReveal);

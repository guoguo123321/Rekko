import { Component } from '@theme/component';
import { ScrollReveal } from './joyo-scroll-reveal.js';
import './swiper.js';
import './joyo-video.js';

/** Single-slide media carousel; each video owns its playback controls. */
class ImageSwiperOne extends Component {
  #swiper;
  #events;
  #reveal = new ScrollReveal();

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

  #syncVideos = () => {
    for (const slide of this.querySelectorAll('[data-image-swiper-one-slide]')) {
      slide.querySelector('joyo-video-component')?.setCarouselActive(slide.classList.contains('swiper-slide-active'));
      slide.inert = !slide.classList.contains('swiper-slide-active');
    }
  };

  #initialize() {
    const viewport = this.querySelector('.image-swiper-one__viewport');
    if (!(viewport instanceof HTMLElement)) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.#swiper = new window.Swiper(viewport, {
      slidesPerView: 1,
      rewind: true,
      watchOverflow: true,
      speed: motion.matches ? 0 : 400,
      navigation: {
        prevEl: this.querySelector('[data-carousel-previous]'),
        nextEl: this.querySelector('[data-carousel-next]'),
      },
      a11y: {
        prevSlideMessage: this.querySelector('[data-carousel-previous]')?.getAttribute('aria-label'),
        nextSlideMessage: this.querySelector('[data-carousel-next]')?.getAttribute('aria-label'),
      },
      keyboard: { enabled: false, pageUpDown: false },
      on: { init: this.#syncVideos, slideChange: this.#syncVideos },
    });
    if (this.dataset.revealType === 'video') {
      // Match Video's media-before-copy entrance, with a fresh stagger for each slide.
      const groups = [...this.querySelectorAll('[data-image-swiper-one-slide]')].map((slide) => [
        ...slide.querySelectorAll('.video__banner > .video__media, .video__content > .banner-slide-content > :not(style, script, link, template)'),
      ]);
      if (groups.length) groups[0].unshift(...this.querySelectorAll('.image-swiper-one__header'));
      this.#reveal.connect(this, groups, { duration: 600, rootMargin: '0px 0px 120px 0px' });
    }
    this.#events = new AbortController();
    const { signal } = this.#events;
    motion.addEventListener('change', () => {
      this.#swiper.params.speed = motion.matches ? 0 : 400;
    }, { signal });
    this.addEventListener('focusin', () => this.#swiper.keyboard.enable(), { signal });
    this.addEventListener('focusout', event => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) this.#swiper.keyboard.disable();
    }, { signal });
    this.addEventListener('shopify:block:select', event => {
      if (!(event.target instanceof Element)) return;
      const slide = event.target.closest('[data-image-swiper-one-slide]');
      const index = [...this.#swiper.slides].indexOf(slide);
      if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
  }

  #destroy() {
    this.#reveal.destroy();
    this.#events?.abort();
    for (const slide of this.querySelectorAll('[data-image-swiper-one-slide]')) {
      slide.querySelector('joyo-video-component')?.setCarouselActive(false);
      slide.inert = false;
    }
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('image-swiper-one-component')) customElements.define('image-swiper-one-component', ImageSwiperOne);

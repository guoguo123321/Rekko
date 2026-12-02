import { Component } from '@theme/component';
import './swiper.js';
import { ScrollReveal } from './joyo-scroll-reveal.js';

/** Hero media carousel with a stationary thumbnail and video control bar. */
class HeroSwiper extends Component {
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

  #initialize() {
    const viewport = this.querySelector('[data-hero-swiper]');
    const controls = this.querySelector('.hero-swiper__controls');
    const pagination = controls?.querySelector('.hero-swiper__pagination');
    const toggle = controls?.querySelector('[data-video-toggle]');
    const label = toggle?.querySelector('.button-video-row__label');
    const status = controls?.querySelector('[data-video-status]');
    if (!viewport || !controls || !pagination || !toggle) return;
    const slides = [...viewport.querySelectorAll('.hero-swiper__slide')];
    const mobileQuery = matchMedia('(max-width: 749px)');
    const mediaFor = (slide) => (mobileQuery.matches && slide.querySelector('[data-hero-media="mobile"]')) || slide.querySelector('[data-hero-media="desktop"]');
    const videoFor = (slide) => mediaFor(slide)?.querySelector('video.hero-swiper__video');
    const videos = slides.flatMap((slide) => [...slide.querySelectorAll('video.hero-swiper__video')]);
    this.#events = new AbortController();
    const { signal } = this.#events;
    let activeIndex = 0;
    let request = 0;
    let pending = false;
    const activeVideo = () => slides[activeIndex] && videoFor(slides[activeIndex]);
    const syncVideo = () => {
      const video = activeVideo();
      const available = video instanceof HTMLVideoElement;
      const playing = available && !video.paused && !video.ended && !video.error;
      toggle.hidden = !available;
      toggle.setAttribute('aria-pressed', String(playing));
      toggle.setAttribute('aria-label', playing ? toggle.dataset.pauseLabel : toggle.dataset.playLabel);
      if (available) toggle.setAttribute('aria-controls', video.id);
      else toggle.removeAttribute('aria-controls');
      if (label) label.textContent = slides[activeIndex]?.dataset.videoLabel || '';
      slides.forEach((slide, index) => {
        const media = videoFor(slide);
        slide.classList.toggle('hero-swiper__slide--playing', Boolean(media && !media.paused && !media.ended && !media.error));
      });
    };
    const showError = () => {
      pending = false;
      if (status) status.textContent = status.dataset.error || '';
      syncVideo();
    };
    for (const video of videos) {
      if (!(video instanceof HTMLVideoElement)) continue;
      video.controls = false;
      video.closest('.hero-swiper__slide')?.classList.add('hero-swiper__slide--video-ready');
      for (const name of ['playing', 'pause', 'ended', 'emptied']) video.addEventListener(name, syncVideo, { signal });
      video.addEventListener('error', () => {
        if (video === activeVideo()) showError();
      }, { signal });
    }
    pagination.replaceChildren();
    const buttons = slides.map((slide, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hero-swiper__thumbnail';
      button.setAttribute('aria-controls', viewport.id);
      button.setAttribute('aria-label', slide.dataset.thumbnailLabel || String(index + 1));
      const template = mediaFor(slide)?.querySelector('template[data-thumbnail]');
      if (template instanceof HTMLTemplateElement) button.append(template.content.cloneNode(true));
      else button.textContent = String(index + 1);
      button.addEventListener('click', () => this.#swiper?.slideTo(index), { signal });
      pagination.append(button);
      return button;
    });
    const synchronize = (swiper) => {
      if (activeIndex !== swiper.activeIndex) {
        request++;
        pending = false;
        if (status) status.textContent = '';
      }
      activeIndex = swiper.activeIndex;
      controls.style.setProperty('--hero-swiper-content-width', slides[activeIndex]?.style.getPropertyValue('--hero-swiper-content-width') || '1600px');
      buttons.forEach((button, index) => button.setAttribute('aria-current', String(index === activeIndex)));
      const activeButton = buttons[activeIndex];
      if (activeButton) pagination.scrollLeft = activeButton.offsetLeft - pagination.clientWidth / 2 + activeButton.clientWidth / 2;
      slides.forEach((slide, index) => {
        const active = index === activeIndex;
        slide.inert = !active;
        slide.setAttribute('aria-hidden', String(!active));
        if (!active) slide.querySelectorAll('video.hero-swiper__video').forEach((video) => video.pause());
      });
      syncVideo();
    };
    this.#swiper = new window.Swiper(viewport, {
      slidesPerView: 1,
      autoHeight: this.dataset.autoHeight === 'auto',
      rewind: this.dataset.loop === 'true',
      speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400,
      watchOverflow: true,
      navigation: {
        prevEl: this.querySelector('[data-carousel-previous]'),
        nextEl: this.querySelector('[data-carousel-next]'),
      },
      keyboard: { enabled: false, onlyInViewport: true, pageUpDown: false },
      on: { init: synchronize, slideChange: synchronize },
    });
    // Reveal the media and editable blocks separately so the stage does not animate twice.
    this.#reveal.connect(this, [
      this.querySelectorAll('.hero-swiper__header'),
      ...slides.map((slide) => [
        mediaFor(slide),
        ...slide.querySelectorAll('.hero-swiper__content > :not(style, script, link, template)'),
      ].filter((element) => element instanceof HTMLElement)),
      this.querySelectorAll('.hero-swiper__controls'),
    ]);
    mobileQuery.addEventListener('change', () => {
      request++;
      pending = false;
      for (const video of videos) video.pause();
      if (status) status.textContent = '';
      buttons.forEach((button, index) => {
        const template = mediaFor(slides[index])?.querySelector('template[data-thumbnail]');
        button.replaceChildren();
        if (template instanceof HTMLTemplateElement) button.append(template.content.cloneNode(true));
        else button.textContent = String(index + 1);
      });
      syncVideo();
      this.#swiper?.update();
    }, { signal });
    this.addEventListener('focusin', () => this.#swiper?.keyboard.enable(), { signal });
    this.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) this.#swiper?.keyboard.disable();
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      const index = slides.indexOf(event.target.closest('.hero-swiper__slide'));
      if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
    toggle.addEventListener('click', async () => {
      const video = activeVideo();
      if (!(video instanceof HTMLVideoElement)) return;
      const current = ++request;
      if (status) status.textContent = '';
      if (!video.paused || pending) {
        pending = false;
        video.pause();
        return;
      }
      pending = true;
      try {
        await video.play();
        if (signal.aborted || current !== request || video !== activeVideo()) video.pause();
      } catch (failure) {
        if (!signal.aborted && current === request && failure?.name !== 'AbortError') showError();
      } finally {
        if (current === request) pending = false;
      }
    }, { signal });
  }

  #destroy() {
    this.#events?.abort();
    this.#reveal.destroy();
    this.querySelectorAll('video.hero-swiper__video').forEach((video) => { video.pause(); video.controls = true; });
    this.querySelectorAll('.hero-swiper__slide').forEach((slide) => {
      slide.classList.remove('hero-swiper__slide--video-ready', 'hero-swiper__slide--playing');
      slide.inert = false;
      slide.removeAttribute('aria-hidden');
    });
    const toggle = this.querySelector('[data-video-toggle]');
    if (toggle) toggle.hidden = true;
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('hero-swiper-component')) customElements.define('hero-swiper-component', HeroSwiper);

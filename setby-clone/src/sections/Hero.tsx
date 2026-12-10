import RollText from "../components/RollText";

/**
 * Hero: oversized split-character title, rotating badge, portfolio card,
 * stats and the primary CTA.
 */
export default function Hero() {
  return (
    <section className="hero" data-hero>
      <h1 className="hero__title">
        <span className="hero__word hero__word--1" data-split-chars>
          Bonded
        </span>
        <span className="hero__word hero__word--2" data-split-chars>
          Cargo
        </span>
      </h1>

      <p className="hero__since" data-hero-fade>
        // Kerala, India
      </p>

      <a
        className="showreel"
        href="#services"
        data-scroll-to
        data-showreel
        aria-label="Watch a showreel of our results"
      >
        <svg className="showreel__ring" viewBox="0 0 171 171" data-showreel-ring>
          <defs>
            <path
              id="ring"
              d="M85.5 85.5 m-66 0 a66 66 0 1 1 132 0 a66 66 0 1 1 -132 0"
            />
          </defs>
          <text>
            <textPath href="#ring" textLength="414" lengthAdjust="spacing">
              {"Results watch a showreel of our\u00a0\u00a0"}
            </textPath>
          </text>
        </svg>
        <span className="showreel__play">
          <img src="/assets/play.svg" alt="" />
        </span>
      </a>

      <article className="hero-card" data-hero-card>
        <div className="hero-card__photo">
          <img src="/assets/card-photo.webp" alt="" />
        </div>
        <img className="hero-card__shape" src="/assets/card-overlay.svg" alt="" />
        <div className="hero-card__body">
          <img className="hero-card__logo" src="/assets/gorod-favicon.png" alt="Gorod Logistics" />
          <div>
            <p className="hero-card__title">Gorod Logistics</p>
            <p className="hero-card__text">Customs bonded warehousing</p>
          </div>
        </div>
      </article>

      <ul className="hero-stats" data-hero-stats>
        <li>
          <p className="hero-stats__num">
            <span data-count="99">99</span>%
          </p>
          <p className="hero-stats__label">On-time performance</p>
        </li>
        <li>
          <p className="hero-stats__num">
            <span data-count="4.9" data-decimals="1">
              4.9
            </span>
            <small>/5</small>
          </p>
          <p className="hero-stats__label">Customer ratings</p>
        </li>
        <li>
          <p className="hero-stats__num">
            <span data-count="100">100</span>+
          </p>
          <p className="hero-stats__label">Countries supported</p>
        </li>
      </ul>

      <a className="hero__cta btn btn--orange roll" href="#contact" data-scroll-to data-hero-cta>
        <RollText text="Let’s get your cargo" />
        <img className="btn__arrow" src="/assets/arrow-white.svg" alt="" />
      </a>
    </section>
  );
}

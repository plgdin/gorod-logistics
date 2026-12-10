import RollText from "./RollText";

/**
 * Fixed header. Expands over the hero, flips into a compact blurred pill
 * once the hero scrolls away, and hosts the burger for the menu overlay.
 */
export default function Nav() {
  return (
    <header className="nav" data-nav>
      <div className="nav__bar" data-nav-bar>
        <a className="nav__logo" href="#top" data-scroll-to aria-label="Gorod Logistics home">
          <img className="nav__logo-img" src="/assets/gorod-logo.png" alt="Gorod Logistics" />
        </a>
        <nav className="nav__links" data-nav-links aria-label="Primary">
          <a href="#about" data-scroll-to className="roll">
            <RollText text="About us" />
          </a>
          <a href="#services" data-scroll-to className="roll">
            <RollText text="Services" />
          </a>
          <a href="#projects" data-scroll-to className="roll">
            <RollText text="Projects" />
          </a>
          <a href="#contact" data-scroll-to className="roll">
            <RollText text="Contact" />
          </a>
        </nav>
        <button className="nav__burger" data-menu-open aria-label="Open menu" aria-expanded="false">
          <i />
          <i />
          <i />
        </button>
        <a className="nav__cta btn btn--dark roll" href="#contact" data-scroll-to>
          <RollText text="Contact us" />
        </a>
      </div>
    </header>
  );
}

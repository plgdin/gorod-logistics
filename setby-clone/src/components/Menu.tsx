import RollText from "./RollText";

/**
 * Menu overlay. The dark card grows out of the burger button
 * (clip-path animated in lib/setby.ts), dimming the page behind it.
 */
export default function Menu() {
  return (
    <div className="menu" data-menu aria-hidden="true">
      <div className="menu__dim" data-menu-close />
      <div className="menu__panel" data-menu-panel role="dialog" aria-modal="true" aria-label="Menu">
        <div className="menu__inner" data-menu-inner>
          <p className="menu__label" data-menu-fade>
            Menu
          </p>
          <nav className="menu__links" aria-label="Menu">
            <a href="#about" data-scroll-to className="roll" data-menu-link>
              <RollText text="About us" />
            </a>
            <a href="#mission" data-scroll-to className="roll" data-menu-link>
              <RollText text="Mission" />
            </a>
            <a href="#services" data-scroll-to className="roll" data-menu-link>
              <RollText text="Services" />
            </a>
            <a href="#projects" data-scroll-to className="roll" data-menu-link>
              <RollText text="Projects" />
            </a>
            <a href="#contact" data-scroll-to className="roll" data-menu-link>
              <RollText text="Contact" />
            </a>
          </nav>
          <div className="menu__info" data-menu-fade>
            <ul>
              <li>
                <a href="#">Instagram</a>
              </li>
              <li>
                <a href="#">LinkedIn</a>
              </li>
              <li>
                <a href="#">Facebook</a>
              </li>
            </ul>
            <ul>
              <li>
                <a className="menu__underline" href="mailto:operations@gorodlogistics.com">
                  operations@gorodlogistics.com
                </a>
              </li>
              <li>
                <a href="#services" data-scroll-to>
                  Track a shipment
                </a>
              </li>
            </ul>
          </div>
          <a className="menu__cta" href="#contact" data-scroll-to data-menu-fade>
            <span aria-hidden="true">↳</span> Let’s get your cargo
          </a>
        </div>
      </div>
    </div>
  );
}

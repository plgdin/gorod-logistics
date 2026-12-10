/**
 * Footer scene: sky photo, giant Gorod wordmark and the stacked
 * container illustration with the tilted "Talk to us" sticker.
 */
export default function Footer() {
  return (
    <footer className="footer" id="contact" data-footer>
      <div className="footer__sky" data-footer-sky>
        <img src="/assets/footer-sky.webp" alt="" />
      </div>
      <p className="footer__word" data-footer-word>
        Gorod
      </p>
      <div className="footer__front" data-footer-front>
        <img src="/assets/footer-front.webp" alt="Gorod Logistics shipping containers" />
        <a className="talk" href="mailto:operations@gorodlogistics.com" data-talk>
          <img className="talk__bg" src="/assets/talk-bg-a.svg" alt="" />
          <img className="talk__bg" src="/assets/talk-bg-a.svg" alt="" />
          <img className="talk__bg" src="/assets/talk-bg-b.svg" alt="" />
          <span className="talk__label">
            Talk to us <img src="/assets/arrow-orange.svg" alt="" />
          </span>
        </a>
      </div>
    </footer>
  );
}

import RollText from "../components/RollText";

/**
 * Orange statement section. Its words mask-reveal on scroll while the
 * cargo container turns orange and settles into the stage frame.
 */
export default function About() {
  return (
    <section className="about" id="about" data-about>
      <div className="about__inner">
        <p className="label label--light" data-about-label>
          <img src="/assets/label-mark-white.svg" alt="" />
          About Gorod
        </p>
        <p className="about__text" data-about-text>
          We bring bonded logistics with statutory precision. Trusted by importers who prize
          compliance, speed, and care.
        </p>
        <a className="btn btn--dark roll" href="#mission" data-scroll-to data-about-btn>
          <RollText text="Who we are" />
          <img className="btn__arrow" src="/assets/arrow-white.svg" alt="" />
        </a>
      </div>
    </section>
  );
}

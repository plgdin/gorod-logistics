/**
 * Pinned journey scene (820vh tall on desktop). Inside one sticky viewport:
 * mission statement → feature glass markers → worker silhouette → service cards.
 */

const features = [
  { key: "security", label: "Guaranteed Security", connector: "connector-3.svg" },
  { key: "ontime", label: "On time Delivery", connector: "connector-1.svg" },
  { key: "tracking", label: "Real time tracking", connector: "connector-2.svg" },
  { key: "support", label: "24/7 Support", connector: "connector-1.svg" },
];

const cards = [
  {
    num: "01.",
    title: "Bonded Storage",
    icon: "icon-shipping-container.svg",
    glass: false,
    text: "Licensed public bonded warehouse with bay-level custody.",
  },
  {
    num: "02.",
    title: "Customs Clearance",
    icon: "icon-open-box.svg",
    glass: true,
    text: "Into-bond entries, BOE mapping and bond officer liaison.",
  },
  {
    num: "03.",
    title: "Cargo Handling",
    icon: "icon-trolley.svg",
    glass: false,
    text: "Dock receipt, weighbridge checks and GRA issue.",
  },
  {
    num: "04.",
    title: "Gate Clearance",
    icon: "icon-do-not-drop.svg",
    glass: true,
    text: "NDC, gatepass and outpass orchestration per consignment.",
  },
];

export default function Journey() {
  return (
    <section className="journey" id="mission" data-journey>
      <span className="journey__anchor" id="services" data-services-anchor />
      <div className="journey__pin">
        <div className="mission-head" data-mission-head>
          <p className="label label--dark">
            <img src="/assets/label-mark-black.svg" alt="" />
            Mission
          </p>
          <p className="mission-head__what">What is Gorod Logistics</p>
          <p className="mission-head__text">
            At <em>Gorod Logistics</em>, we’re on a mission to keep bonded cargo moving safely – from
            the dock and weighbridge to the gatepass, under the Indian Customs Act.
          </p>
        </div>

        <div className="frame features" data-features>
          {features.map((feature) => (
            <div className="feature" data-feature key={feature.key}>
              <p className={`feature__label feature__label--${feature.key}`}>{feature.label}</p>
              <div className={`feature__line feature__line--${feature.key}`}>
                <img src={`/assets/${feature.connector}`} alt="" />
              </div>
              <span className={`feature__glass feature__glass--${feature.key}`} />
            </div>
          ))}
        </div>

        <div className="frame cards-frame">
          <div className="cards" data-cards>
            {cards.map((card, index) => (
              <article
                className={`card card--${index + 1}${card.glass ? " card--glass" : ""}`}
                data-card
                key={card.num}
              >
                <p className="card__num">{card.num}</p>
                <h3 className="card__title">{card.title}</h3>
                <img className="card__icon" src={`/assets/${card.icon}`} alt="" />
                <p className="card__text">{card.text}</p>
              </article>
            ))}
          </div>

          <div className="rail" data-rail>
            <div className="rail__line">
              <img src="/assets/rail-line.svg" alt="" />
              <i data-rail-fill />
            </div>
            <span className="rail__dot" data-rail-dot />
            <span className="rail__dot" data-rail-dot />
            <span className="rail__dot" data-rail-dot />
            <span className="rail__dot" data-rail-dot />
          </div>
        </div>

        <img className="slashes" src="/assets/slashes-white.svg" alt="" data-slashes />
      </div>
    </section>
  );
}

import RollText from "../components/RollText";

const projects = [
  {
    title: "Customs Bonding",
    image: "project-1.webp",
    tags: ["CBW TRV1U001", "Into-bond BOE", "Bond audits"],
  },
  {
    title: "Weighbridge & GRA",
    image: "project-3.webp",
    tags: ["±5 kg protocol", "Gross weight checks", "Goods receipt"],
  },
  {
    title: "Global Freight",
    image: "project-2.webp",
    tags: ["air & sea cargo", "documentation", "Risk management"],
  },
  {
    title: "Gate Clearance",
    image: "delivery-worker.webp",
    tags: ["No Dues Certificate", "Outpass gatepass", "Security desk"],
  },
];

/**
 * Featured projects list. Rows dim until hovered; on fine pointers a
 * tilted preview card follows the cursor and swaps per row.
 */
export default function Projects() {
  return (
    <section className="projects" id="projects" data-projects>
      <div className="projects__head">
        <p className="label label--dark" data-fade-up>
          <img src="/assets/label-mark-black.svg" alt="" />
          Featured operations
        </p>
        <div className="projects__intro">
          <h2 className="projects__title" data-split-lines>
            Every consignment tells its own story of custody and compliance.
          </h2>
          <a className="btn btn--dark roll" href="#about" data-scroll-to data-fade-up>
            <RollText text="Who we are" />
            <img className="btn__arrow" src="/assets/arrow-white.svg" alt="" />
          </a>
        </div>
      </div>

      <ul className="plist" data-plist>
        {projects.map((project, index) => (
          <li className="prow" data-prow data-img={index} key={project.title}>
            <figure className="prow__media">
              <img src={`/assets/${project.image}`} alt="" loading="lazy" />
            </figure>
            <h3 className="prow__title">{project.title}</h3>
            <div className="prow__meta">
              <ul className="prow__tags">
                {project.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <img className="prow__arrow" src="/assets/arrow-black.svg" alt="" />
            </div>
          </li>
        ))}
      </ul>

      <div className="preview" data-preview aria-hidden="true">
        {projects.map((project) => (
          <div className="preview__card" data-preview-card key={project.image}>
            <img src={`/assets/${project.image}`} alt="" />
          </div>
        ))}
      </div>
    </section>
  );
}

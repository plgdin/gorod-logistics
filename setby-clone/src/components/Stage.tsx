/**
 * Fixed stage that hangs the cargo container over the page.
 * One container persists from the hero through the mission scene,
 * then becomes the worker photo cut to its silhouette.
 */
export default function Stage() {
  return (
    <div className="stage" data-stage aria-hidden="true">
      <div className="frame">
        <div className="cargo" data-cargo>
          <div className="cargo__drop" data-cargo-drop>
            <div className="cargo__sway" data-cargo-sway>
              <img
                className="cargo__shadow cargo__shadow--hero"
                src="/assets/cargo-shadow-hero.svg"
                alt=""
                data-cargo-shadow-white
              />
              <img
                className="cargo__shadow cargo__shadow--mission"
                src="/assets/cargo-shadow-mission.svg"
                alt=""
                data-cargo-shadow-orange
              />
              <img className="cargo__img" src="/assets/container-white.webp" alt="" data-cargo-white />
              <img
                className="cargo__img cargo__img--reveal"
                src="/assets/container-red.webp"
                alt=""
                data-cargo-reveal
              />
              <img
                className="cargo__img cargo__img--orange"
                src="/assets/container-red.webp"
                alt=""
                data-cargo-orange
              />
            </div>
          </div>
        </div>
      </div>
      <div className="worker" data-worker>
        <img src="/assets/delivery-worker.webp" alt="" />
      </div>
    </div>
  );
}

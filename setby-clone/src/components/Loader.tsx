/**
 * Full-screen loader: six accent columns plus the Gorod Logistics wordmark.
 * Both timelines are driven by the GSAP orchestration in lib/setby.ts.
 */
export default function Loader() {
  return (
    <div className="loader" data-loader aria-hidden="true">
      <div className="loader__cols">
        <span className="loader__col loader__col--edge" />
        <span className="loader__col" />
        <span className="loader__col" />
        <span className="loader__col" />
        <span className="loader__col" />
        <span className="loader__col loader__col--edge loader__col--edge-r" />
      </div>
      <div className="loader__brand" data-loader-brand>
        <div className="loader__logo">
          <img className="loader__piece loader__piece--full" src="/assets/gorod-logo-tint.png" alt="" />
        </div>
        <p className="loader__tag">
          <span>Customs Bonded Logistics</span>
        </p>
      </div>
    </div>
  );
}

import { ICON_PATHS, kg } from './journey';

// The two pieces every section of the manifest page uses: the reference's stroke icons, and a vehicle drawn as
// its number plate in a coloured box (orange foreign, green Bangladeshi, purple rail wagon).

export function Icon({ name, size = 18, stroke = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // The paths are this file's own constants, never data.
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] ?? ICON_PATHS.doc }}
    />
  );
}

// A plate opens the truck view when it has a visit to open; `big` is the plate on a truck card.
export function Plate({ truck, kgOn, big = false, onOpen }) {
  const cls = `mv-plate ${truck.group || 'local'}${big ? ' big' : ''}`;
  const inner = (
    <>
      <span className="pn">{truck.plate}</span>
      {kgOn != null && <span className="kg">{kg(kgOn)}</span>}
    </>
  );
  if (!truck.journeyId || !onOpen) return <span className={cls}>{inner}</span>;
  return <button type="button" className={cls} onClick={() => onOpen(truck.journeyId)} title="Open the truck view">{inner}</button>;
}

export function Section({ id, title, count, sub, children }) {
  return (
    <section className="mv-card" id={id}>
      <h2 className="mv-h2">{title}{count != null && <span className="n">{count}</span>}</h2>
      {sub && <p className="mv-sub">{sub}</p>}
      {children}
    </section>
  );
}

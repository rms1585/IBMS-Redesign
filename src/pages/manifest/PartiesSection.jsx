import { dayTime, initials } from './journey';
import { Icon, Section } from './parts';

// Who the goods belong to and who clears them now, beside every change in order.

function Importer({ importer, J }) {
  const role = J.direction === 'import' ? 'Importer' : 'Exporter';
  return (
    <div className="mv-org">
      <div className="av">{initials(importer.name)}</div>
      <div>
        <div className="nm">{importer.name}</div>
        <div className="ds">{role}{importer.bin ? ` · BIN ${importer.bin}` : ''}{importer.lines.length ? ` · lines ${importer.lines.join(', ')}` : ''}</div>
        {importer.agencies.length ? (
          <div className="ds" style={{ marginTop: 4 }}>
            <Icon name="users" size={12} /> Clears through <b>{importer.agencies.join(', ')}</b>
            {importer.agencies.map((a) => (J.agencyAins?.[a] ? ` (AIN ${J.agencyAins[a]})` : '')).join('')}
          </div>
        ) : <div className="ds mv-moved">No agency appointed</div>}
      </div>
    </div>
  );
}

function Change({ c }) {
  // An amendment shows its own before and after, so its detail line would repeat it.
  const showDetail = c.detail && !(c.kind === 'amend' && /^Line |^Manifest: /.test(c.detail));
  return (
    <li className={c.kind}>
      <span className="b"><Icon name={c.icon} size={16} /></span>
      <div>
        <div className="w">{dayTime(c.at)}</div>
        <div className="tt">{c.title}</div>
        {c.kind === 'amend' && c.changes?.map((x) => (
          <div key={`${x.lineId}-${x.field}`} className="mv-diff">{x.lineId ? `Line ${x.lineId} ` : ''}{x.field}: <s>{x.from}</s> <Icon name="arrow" size={13} /> <ins>{x.to}</ins></div>
        ))}
        {showDetail && <div className="dd">{c.detail}</div>}
      </div>
    </li>
  );
}

export default function PartiesSection({ J }) {
  return (
    <Section id="mv-parties" title="Parties and changes">
      <div className="mv-two">
        <div>
          <div className="mv-small-title">Who the goods belong to, and who clears them now</div>
          {J.importers.map((i) => <Importer key={i.id ?? i.name} importer={i} J={J} />)}
        </div>
        <div>
          <div className="mv-small-title">Every change, in order. The importer is matched by BIN; the only hand-made link is the importer naming its agency.</div>
          <ul className="mv-vt">{J.changes.map((c) => <Change key={`${c.at}-${c.title}`} c={c} />)}</ul>
        </div>
      </div>
    </Section>
  );
}

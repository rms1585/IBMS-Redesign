import { Fragment, useState } from 'react';
import { day, eventMatches, hm, money, STAGE_ICON, TIMELINE_FILTERS } from './journey';
import { Icon, Section } from './parts';

// Every event on the manifest, by day, with an icon for its stage. Key events by default: the routine steps a
// truck goes through (weighing, routing, passes) are under Everything.

function byDay(events) {
  const days = [];
  events.forEach((e) => {
    const label = day(e.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.events.push(e);
    else days.push({ label, date: String(e.at).slice(0, 10), events: [e] });
  });
  return days;
}

export default function TimelineSection({ J }) {
  const [filter, setFilter] = useState('key');
  const rows = J.events.filter((e) => eventMatches(e, filter));
  const groupOf = Object.fromEntries(J.trucks.flatMap((tk) => [[tk.journeyId, tk.group], [tk.plate, tk.group]]));
  const first = J.figures.receivedAt ? new Date(String(J.figures.receivedAt).slice(0, 10)).getTime() : null;

  const choose = (id) => {
    setFilter(id);
    document.getElementById('mv-time')?.scrollIntoView({ block: 'start' });
  };

  return (
    <Section id="mv-time" title="Timeline" count={rows.length}>
      <div className="mv-filter" role="group" aria-label="Show">
        {TIMELINE_FILTERS.map(([id, label]) => (
          <button key={id} type="button" className={id === filter ? 'on' : undefined} aria-pressed={id === filter} onClick={() => choose(id)}>{label}</button>
        ))}
      </div>
      {byDay(rows).map((d) => {
        const n = first != null ? Math.round((new Date(d.date).getTime() - first) / 86400000) + 1 : null;
        return (
          <Fragment key={d.label}>
            <div className="mv-day">{n > 0 && <span className="dn">Day {n}</span>}{d.label}</div>
            <ol className="mv-tl">
              {d.events.map((e, i) => {
                const [icon, tone] = STAGE_ICON[e.stage] ?? ['clock', ''];
                const group = groupOf[e.journeyId] || groupOf[e.plate];
                const cls = tone || (group === 'foreign' ? 't-truck' : group === 'local' ? 't-local' : '');
                return (
                  <li key={`${e.at}-${i}`}>
                    <time dateTime={e.at}>{hm(e.at)}</time>
                    <span className={`b ${cls}`}><Icon name={icon} size={16} /></span>
                    <div>
                      <div className="tt">{e.title}{e.amount != null && <span className="amt"> {money(e.amount)}</span>}</div>
                      {e.detail && <div className="dd">{e.detail}</div>}
                      <div className="by">{e.by || ''}{e.ref ? ` · ${e.ref}` : ''}</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Fragment>
        );
      })}
      {!rows.length && <div className="mv-muted">Nothing under this filter.</div>}
    </Section>
  );
}

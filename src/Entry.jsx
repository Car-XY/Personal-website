import Dataset from './Dataset.jsx';

export const External = ({ href, children, className = 'link' }) => <a className={className} href={href} target="_blank" rel="noreferrer">{children}</a>;

export function Figure({ caption, ...image }) {
  return <figure className="shot"><img {...image} loading="lazy" decoding="async"/><figcaption>{caption}</figcaption></figure>;
}

// A team, project or podcast written out in full. Shared by the portfolio page and the panels on the drive.
export default function Entry({ entry, level = 'h3', image = true, figure = true }) {
  const Title = level;
  if (entry.dataset) return <div className="entry"><p>The car’s cone filter runs on hand-picked rules. To replace it with a model, I first need examples, so I’m labelling them myself.</p><Figure {...entry.figure}/><Dataset/></div>;
  return <article className="entry">
    {image && entry.image && <img {...entry.image} loading="lazy" decoding="async"/>}
    {entry.name && <Title>{entry.name}</Title>}
    {(entry.role || entry.what) && <p className="entry-role">{entry.role || entry.what}</p>}
    {entry.when && <p className="entry-when">{entry.when}</p>}
    <p>{entry.summary}</p>
    {entry.points.length > 0 && <ul>{entry.points.map(point => <li key={point}>{point}</li>)}</ul>}
    {figure && entry.figure && <Figure {...entry.figure}/>}
    {entry.note && <p className="entry-note">{entry.note}</p>}
    {entry.tools && <p className="entry-tools">Built with {entry.tools.slice(0, -1).join(', ')} and {entry.tools.at(-1)}.</p>}
    {(entry.links || entry.href) && <p className="entry-links">{(entry.links || [['Team website', entry.href]]).map(([label, href]) => <External key={href} href={href}>{label}</External>)}</p>}
  </article>;
}

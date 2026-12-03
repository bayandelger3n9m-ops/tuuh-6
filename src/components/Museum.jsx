// 🏺 Миний музей: сэдэв бүрийн олдвор тавиур дээр. Нээгдээгүй нь 🔒 саарал сүүдэр.
// Олдвор дээр дарахад доор нь тайлбар гарна.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ARTIFACT_PCT, museum } from '../lib/progress.js';

const PER_SHELF = 3;

export default function Museum({ rows, custom }) {
  const items = museum(rows, custom);
  const [open, setOpen] = useState(null); // topic id
  const ref = useRef(null);
  const found = items.filter((x) => x.unlocked).length;
  const sel = items.find((x) => x.topic.id === open);

  // /me#museum (баярын цонхны "Музейдээ харах") → энэ хэсэг рүү гүйлгэнэ
  useEffect(() => {
    if (window.location.hash === '#museum') ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const shelves = [];
  for (let i = 0; i < items.length; i += PER_SHELF) shelves.push(items.slice(i, i + PER_SHELF));

  return (
    <section className="card museum" id="museum" ref={ref}>
      <h2>🏺 Миний музей <span className="muted small">({found}/{items.length} олдвор)</span></h2>
      <p className="muted small m0">Хичээлийн картуудыг уншиж, сонгох тестэд {ARTIFACT_PCT}%+ авбал тухайн сэдвийн олдвор нээгдэнэ.</p>
      <div className="shelves">
        {shelves.map((row, k) => (
          <div key={k} className="shelf">
            {row.map(({ topic, artifact, unlocked }) => (
              <button
                key={topic.id}
                className={`exhibit ${unlocked ? 'found' : 'locked'} ${open === topic.id ? 'on' : ''}`}
                onClick={() => setOpen(open === topic.id ? null : topic.id)}
                aria-expanded={open === topic.id}
                aria-label={unlocked ? artifact.name : `Нээгдээгүй олдвор: ${topic.title}`}
              >
                <span className="exhibit-emoji" aria-hidden="true">{artifact.emoji}</span>
                {!unlocked && <span className="exhibit-lock" aria-hidden="true">🔒</span>}
                <span className="exhibit-name">{unlocked ? artifact.name : '???'}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      {sel && (
        <div className={`exhibit-info ${sel.unlocked ? '' : 'locked'}`} role="status">
          {sel.unlocked ? (
            <>
              <span className="exhibit-info-emoji" aria-hidden="true">{sel.artifact.emoji}</span>
              <div>
                <b>{sel.artifact.name}</b>
                <p className="m0">{sel.artifact.text}</p>
                <span className="muted small">{sel.topic.emoji} {sel.topic.title}</span>
              </div>
            </>
          ) : (
            <>
              <span className="exhibit-info-emoji" aria-hidden="true">🔒</span>
              <div>
                <b>Энэ олдвор хараахан нээгдээгүй</b>
                <p className="m0 small">Нээх: <b>{sel.topic.emoji} {sel.topic.title}</b> хичээлийн картуудыг уншаад, сонгох тестэд {ARTIFACT_PCT}%+ ав.</p>
                <Link className="btn primary" to={`/topic/${sel.topic.id}`}>Хичээл рүү очих →</Link>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

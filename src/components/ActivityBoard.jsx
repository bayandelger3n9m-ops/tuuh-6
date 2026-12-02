// Багшийн самбар → 📊 Идэвх (20%): сурагчдын идэвх, ахицыг долоо хоног, сар, дурын хугацаагаар.
import { Fragment, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { ACTIVITY_MAX, DEFAULT_CFG, PARTS, activityOf, loadCfg, periodOf, rangeOf, saveCfg, schoolYearStart } from '../lib/activity.js';
import { dayKey } from '../lib/review.js';
import { classLabel } from '../lib/sections.js';
import { downloadCsv } from '../lib/csv.js';
import { Bars, Empty } from './ui.jsx';
import { FILE_PREFIX } from '../brand.js';

const TREND = { week: 8, month: 6 };
const tone = (v) => (v == null ? '' : v >= 16 ? 'good-t' : v >= 10 ? '' : 'low-t');
const fmt = (v) => (v == null ? '—' : String(v).replace('.', ','));
const avg = (xs) => {
  const v = xs.filter((x) => x != null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

export default function ActivityBoard({ students, byUser, grade }) {
  const [type, setType] = useState('week'); // week | month | range
  const [offset, setOffset] = useState(0);
  const [from, setFrom] = useState(dayKey(schoolYearStart()));
  const [to, setTo] = useState(dayKey());
  const [cfg, setCfg] = useState(loadCfg);
  const [assignments, setAssignments] = useState([]);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    api.listAssignments({ grade }).then(setAssignments, () => setAssignments([]));
  }, [grade]);

  const period = type === 'range' ? rangeOf(from, to <= from ? from : to) : periodOf(type, offset);
  const prev = type === 'range' ? null : periodOf(type, offset - 1);

  const table = useMemo(() => {
    const calc = (s, p) => activityOf({ rows: byUser[s.id] || [], assignments, student: s, start: p.start, end: p.end, cfg });
    return students
      .map((s) => ({ s, a: calc(s, period), p: prev ? calc(s, prev).score : null }))
      .sort((x, y) => x.s.last_name.localeCompare(y.s.last_name) || x.s.first_name.localeCompare(y.s.first_name));
  }, [students, byUser, assignments, cfg, period.start.getTime(), period.end.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ангийн ахиц: сүүлийн 8 долоо хоног эсвэл 6 сар
  const trendType = type === 'week' ? 'week' : 'month';
  const trend = useMemo(() => {
    const n = TREND[trendType];
    return Array.from({ length: n }, (_, i) => {
      const p = periodOf(trendType, i - n + 1);
      const v = avg(students.map((s) => activityOf({ rows: byUser[s.id] || [], assignments, student: s, start: p.start, end: p.end, cfg }).score));
      return { label: p.label, v: v == null ? null : Math.round((v * 100) / ACTIVITY_MAX), n: v == null ? '—' : `${fmt(v)}/20` };
    });
  }, [students, byUser, assignments, cfg, trendType]);

  function setCfgKey(k, v) {
    const next = { ...cfg, [k]: Math.max(0, Number(v) || 0) };
    setCfg(next);
    saveCfg(next);
  }
  function resetCfg() {
    setCfg({ ...DEFAULT_CFG });
    saveCfg({ ...DEFAULT_CFG });
  }

  function exportCsv() {
    const rows = [['Овог', 'Нэр', 'Бүлэг', 'Хугацаа', 'Даалгавар хийсэн', 'Даалгавар нийт', 'Давтлага (өдөр)', 'Хичээлийн өдөр', 'Нэмэгдсэн оноо', 'Зорилт', `Идэвх (${ACTIVITY_MAX} онооноос)`]];
    for (const { s, a } of table) {
      const P = a.parts;
      rows.push([s.last_name, s.first_name, classLabel(s.grade, s.section), period.label, P.assign.done, P.assign.of, P.review.done, P.review.of, P.learn.done, P.learn.of, a.score ?? '']);
    }
    downloadCsv(`${FILE_PREFIX}-idevh-${period.label.replace(/[^\d.-]+/g, '_')}.csv`, rows);
  }

  if (!students.length) return <Empty>Энэ ангид бүртгэлтэй сурагч алга.</Empty>;

  const scores = table.map((x) => x.a.score);
  const classAvg = avg(scores);
  const wsum = PARTS.reduce((s, p) => s + (Number(cfg[p.k]) || 0), 0);

  return (
    <div className="stack">
      <section className="card">
        <div className="toolbar">
          <div>
            <h2 className="m0">📊 Идэвх, гэрийн даалгавар</h2>
            <p className="muted small m0">Улирлын дүнгийн {ACTIVITY_MAX}% — сурагч бүрийн авах оноо ({ACTIVITY_MAX} онооноос)</p>
          </div>
          <button onClick={exportCsv}>⬇ CSV (дүнд оруулах)</button>
        </div>
        <div className="toolbar period-bar">
          <div className="seg small">
            {[['week', '7 хоног'], ['month', 'Сар'], ['range', 'Хугацаа (улирал)']].map(([k, l]) => (
              <button key={k} className={type === k ? 'on' : ''} onClick={() => { setType(k); setOffset(0); }}>{l}</button>
            ))}
          </div>
          {type === 'range' ? (
            <div className="row-btns">
              <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="Эхлэх огноо" />
              <span>–</span>
              <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} aria-label="Дуусах огноо" />
            </div>
          ) : (
            <div className="row-btns">
              <button onClick={() => setOffset(offset - 1)} aria-label="Өмнөх">‹</button>
              <b className="period-label">{period.label}</b>
              <button onClick={() => setOffset(offset + 1)} disabled={offset >= 0} aria-label="Дараах">›</button>
            </div>
          )}
        </div>
      </section>

      <div className="stats">
        <div className="stat"><b>{fmt(classAvg)}</b><span>ангийн дундаж ({ACTIVITY_MAX} онооноос)</span></div>
        <div className="stat"><b>{scores.filter((v) => v != null && v >= 16).length}</b><span>сурагч 16+ оноотой</span></div>
        <div className="stat"><b>{scores.filter((v) => v != null && v < 10).length}</b><span>сурагч 10-аас доош (анхаарах)</span></div>
        <div className="stat"><b>{table[0]?.a.days ?? 0}</b><span>хичээлийн өдөр энэ хугацаанд</span></div>
      </div>

      <section className="card">
        <div className="table-wrap">
          <table className="click">
            <thead>
              <tr>
                <th>Сурагч</th><th>Бүлэг</th>
                {PARTS.map((p) => <th key={p.k} title={p.rule}>{p.icon} {p.name}</th>)}
                <th>Идэвх /{ACTIVITY_MAX}</th>
                {prev && <th title={type === 'week' ? 'Өмнөх 7 хоногтой харьцуулахад' : 'Өмнөх сартай харьцуулахад'}>Ахиц</th>}
              </tr>
            </thead>
            <tbody>
              {table.map(({ s, a, p }) => {
                const P = a.parts;
                const d = a.score != null && p != null ? Math.round((a.score - p) * 10) / 10 : null;
                return (
                  <Fragment key={s.id}>
                    <tr onClick={() => setOpen(open === s.id ? null : s.id)} className={open === s.id ? 'sel' : ''}>
                      <td><b>{s.last_name}</b> {s.first_name}</td>
                      <td>{classLabel(s.grade, s.section)}</td>
                      <td>{P.assign.of ? `${P.assign.done}/${P.assign.of}` : <span className="muted">өгөөгүй</span>}</td>
                      <td>{P.review.done}/{P.review.of} өдөр</td>
                      <td>{P.learn.done}<span className="muted small"> / {P.learn.of}</span></td>
                      <td><b className={`act-score ${tone(a.score)}`}>{fmt(a.score)}</b></td>
                      {prev && <td>{d == null ? '—' : d > 0 ? <span className="up">↑ {fmt(d)}</span> : d < 0 ? <span className="down">↓ {fmt(-d)}</span> : '='}</td>}
                    </tr>
                    {open === s.id && (
                      <tr className="sub">
                        <td colSpan={prev ? 7 : 6}>
                          <StudentTrend s={s} rows={byUser[s.id] || []} assignments={assignments} cfg={cfg} type={trendType} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">Мөр дээр дарвал тухайн сурагчийн {trendType === 'week' ? '7 хоног' : 'сар'} бүрийн ахиц гарна. Ногоон: 16+, улаан: 10-аас доош.</p>
      </section>

      <div className="grid2">
        <section className="card">
          <h2>Ангийн ахиц · {trendType === 'week' ? 'сүүлийн 8 долоо хоног' : 'сүүлийн 6 сар'}</h2>
          <Bars rows={trend} />
        </section>
        <section className="card">
          <h2>⚙ Хэрхэн тооцдог вэ?</h2>
          <ul className="rules cfg">
            {PARTS.map((p) => (
              <li key={p.k}>
                <label className="cfg-row">
                  <span>{p.icon} <b>{p.name}</b><br /><span className="muted small">{p.rule}</span></span>
                  <input type="number" min="0" max="20" value={cfg[p.k]} onChange={(e) => setCfgKey(p.k, e.target.value)} aria-label={`${p.name} жин`} />
                </label>
              </li>
            ))}
            <li>
              <label className="cfg-row">
                <span>🎯 <b>7 хоногийн онооны зорилт</b><br /><span className="muted small">Хичээл, тестээр 7 хоногт авах оноо (давтлагын оноо орохгүй)</span></span>
                <input type="number" min="10" step="10" value={cfg.weeklyTarget} onChange={(e) => setCfgKey('weeklyTarget', e.target.value)} aria-label="Онооны зорилт" />
              </label>
            </li>
          </ul>
          <p className="muted small">
            Идэвх = {ACTIVITY_MAX} × (хэсэг бүрийн гүйцэтгэлийн хувь × жин) ÷ нийт жин. Одоогийн жингийн нийлбэр: <b>{wsum}</b>.
            Тухайн хугацаанд даалгавар өгөөгүй бол тэр хэсгийн жин бусад хэсэгт шилжинэ. Тохиргоо энэ хөтөч дээр хадгалагдана.
          </p>
          <button className="ghost" onClick={resetCfg}>↺ Анхны утга</button>
        </section>
      </div>
    </div>
  );
}

function StudentTrend({ s, rows, assignments, cfg, type }) {
  const n = TREND[type];
  const data = Array.from({ length: n }, (_, i) => {
    const p = periodOf(type, i - n + 1);
    const v = activityOf({ rows, assignments, student: s, start: p.start, end: p.end, cfg }).score;
    return { label: p.label, v: v == null ? null : Math.round((v * 100) / ACTIVITY_MAX), n: v == null ? '—' : `${fmt(v)}/20` };
  });
  return (
    <div className="stack student-trend">
      <b>{s.last_name} {s.first_name} · {type === 'week' ? '7 хоног' : 'сар'} бүрийн идэвх</b>
      <Bars rows={data} />
    </div>
  );
}

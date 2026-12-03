// Конфетти: нэмэлт сангүй, хэдэн div ба CSS хөдөлгөөн (styles.css → .confetti). 4 секундын дараа өөрөө арилна.
// parent өгвөл тэр элемент дотор (жишээ нь зэргийн цонхны ард) бууна.
const COLORS = ['#f94144', '#f3722c', '#f9c74f', '#90be6d', '#43aa8b', '#4d96ff', '#9b5de5', '#f15bb5'];

export function confetti(count = 90, parent = null) {
  if (typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const size = 6 + Math.random() * 7;
    p.style.cssText = [
      `left:${Math.random() * 100}%`,
      `width:${size}px`,
      `height:${size * (0.4 + Math.random() * 0.8)}px`,
      `background:${COLORS[i % COLORS.length]}`,
      `--x:${(Math.random() - 0.5) * 220}px`,
      `--r:${(Math.random() - 0.5) * 1440}deg`,
      `animation-duration:${2.2 + Math.random() * 1.6}s`,
      `animation-delay:${Math.random() * 0.5}s`,
      Math.random() < 0.3 ? 'border-radius:50%' : '',
    ].join(';');
    box.appendChild(p);
  }
  (parent || document.body).appendChild(box);
  setTimeout(() => box.remove(), 4500);
}

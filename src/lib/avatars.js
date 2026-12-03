// 🙂 Сурагчийн аватар (эмодзи). Эхний 2 нь нээлттэй, бусад нь зэрэг ахих тусам нээгдэнэ (LEVELS-ийн индекс).
// Сонгосон аватар профайлын theme.avatar талбарт хадгалагдана (Supabase өөрчлөлтгүй).
import { LEVELS } from './score.js';

export const AVATARS = [
  { id: 'explorer', emoji: '🧒', name: 'Судлаач', level: 0 },
  { id: 'hunter', emoji: '🏹', name: 'Анчин', level: 0 },
  { id: 'archaeologist', emoji: '⛏️', name: 'Археологич', level: 1 },
  { id: 'rider', emoji: '🐎', name: 'Морьтон', level: 2 },
  { id: 'scribe', emoji: '📜', name: 'Бичээч', level: 3 },
  { id: 'warrior', emoji: '🛡️', name: 'Дайчин', level: 4 },
  { id: 'scientist', emoji: '🔭', name: 'Эрдэмтэн', level: 4 },
  { id: 'sage', emoji: '👑', name: 'Мэргэн', level: 5 },
];
export const DEFAULT_AVATAR = AVATARS[0];

export const avatarOf = (user) => AVATARS.find((a) => a.id === user?.theme?.avatar) || DEFAULT_AVATAR;
export const avatarUnlocked = (a, levelIndex) => levelIndex >= a.level;
export const unlockText = (a) => `${LEVELS[a.level].icon} ${LEVELS[a.level].name} зэрэгт нээгдэнэ`;
export const unlockShort = (a) => `${LEVELS[a.level].icon} ${LEVELS[a.level].min} оноо`;
// fromLevel-ээс дээш toLevel хүртэлх зэрэгт шинээр нээгдсэн аватарууд (зэрэг ахих цонхонд)
export const newAvatars = (fromLevel, toLevel) => AVATARS.filter((a) => a.level > fromLevel && a.level <= toLevel);

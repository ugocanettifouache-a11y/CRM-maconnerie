// Générateur du site CRM Maçonnerie — aucune dépendance. Usage : node build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = new URL('.', import.meta.url).pathname;
const OUT = join(ROOT, 'dist');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const S = load('site.json'), METIERS = load('metiers.json'), COMMUNES = load('communes.json');
const REAL = load('realisations.json'), JOURNAL = load('journal.json'), ARTICLES = load('articles.json'), AVIS = load('avis.json');
const AVIS_URL = /^https?:\/\//.test(S.googleAvisUrl || '') ? S.googleAvisUrl : '';
const M = Object.fromEntries(METIERS.map(m => [m.slug, m]));
// Indexation Google : bloquée tant que la variable INDEXATION=on n'est pas définie dans Cloudflare
// (à activer le jour où crm-maconnerie.fr est branché).
const INDEX = process.env.INDEXATION === 'on';
import { createHash } from 'node:crypto';
const ver = f => createHash('sha1').update(readFileSync(join(ROOT, 'src', f))).digest('hex').slice(0, 8);
const V = { css: ver('assets/css/style.css'), js: ver('assets/js/main.js') };
// Logos et images fixes : empreinte du fichier dans l'adresse, pour qu'un logo modifié s'affiche tout de suite
// (sinon le navigateur garde l'ancien jusqu'à 24 h en cache)
const IMG_V = new Map();
const imgVersion = html => html.replace(/\/assets\/img\/([\w.-]+\.(?:svg|png|jpe?g|webp))(?![?\w])/g, (m, f) => {
  if (!IMG_V.has(f)) IMG_V.set(f, existsSync(join(ROOT, 'src/assets/img', f)) ? ver('assets/img/' + f) : '');
  return IMG_V.get(f) ? `${m}?v=${IMG_V.get(f)}` : m;
});
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const pages = [];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugify = t => t.replace(/<[^>]+>/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const isPlaceholder = v => /^\[.*\]$/.test(String(v || ''));
const frDate = d => new Date(d.length === 7 ? d + '-01' : d).toLocaleDateString('fr-FR', d.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });

// ---------- Icônes ----------
// Pictogrammes des métiers : style plein de la carte de visite (déc. 2026)
const I = {
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  fb: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  facade: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><rect x="3" y="7" width="12" height="7" rx="1.6"/><rect x="16.5" y="7" width="12" height="7" rx="1.6"/><rect x="30" y="7" width="8" height="7" rx="1.6"/><rect x="39.5" y="7" width="6" height="7" rx="1.6"/><rect x="3" y="16" width="7" height="7" rx="1.6"/><rect x="11.5" y="16" width="13" height="7" rx="1.6"/><rect x="26" y="16" width="12" height="7" rx="1.6"/><rect x="39.5" y="16" width="6" height="7" rx="1.6"/><rect x="3" y="25" width="11" height="7" rx="1.6"/><rect x="15.5" y="25" width="9" height="7" rx="1.6"/><rect x="26" y="25" width="13" height="7" rx="1.6"/><rect x="40.5" y="25" width="5" height="7" rx="1.6"/><rect x="3" y="34" width="7" height="7" rx="1.6"/><rect x="11.5" y="34" width="12" height="7" rx="1.6"/><rect x="25" y="34" width="8" height="7" rx="1.6"/><rect x="34.5" y="34" width="11" height="7" rx="1.6"/></svg>',
  mur: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M4 9.5c0-1.6 1.2-2.5 2.8-2.5h7.6c1.6 0 2.6 1 2.6 2.6v4.8c0 1.5-1 2.6-2.6 2.6H6.6C5 17 4 16 4 14.4zm15.5-.6c.2-1.3 1.2-2 2.5-2h6.4c1.5 0 2.6 1.1 2.5 2.6l-.2 5c-.1 1.4-1.1 2.4-2.6 2.4h-6.4c-1.5 0-2.6-1.2-2.4-2.7zm13.3.8c0-1.5 1.1-2.7 2.6-2.7h5.9c1.5 0 2.7 1.2 2.7 2.7v4.6c0 1.5-1.2 2.7-2.7 2.7h-5.9c-1.5 0-2.6-1.2-2.6-2.7zM3.5 21.8c0-1.5 1.2-2.6 2.7-2.6h3.9c1.5 0 2.6 1.1 2.6 2.6v5.2c0 1.5-1.1 2.6-2.6 2.6H6.2c-1.5 0-2.7-1.1-2.7-2.6zm11.6.2c.1-1.5 1.3-2.8 2.8-2.8h8.3c1.6 0 2.7 1.3 2.6 2.9l-.3 4.8c-.1 1.5-1.3 2.7-2.8 2.7h-8c-1.6 0-2.8-1.3-2.7-2.8zm16.4-.3c0-1.4 1.1-2.5 2.5-2.5h9.6c1.4 0 2.5 1.1 2.5 2.5v5.4c0 1.4-1.1 2.5-2.5 2.5H34c-1.4 0-2.5-1.1-2.5-2.5zM4 34.3c0-1.5 1.2-2.7 2.7-2.7h8.7c1.5 0 2.6 1.2 2.6 2.7v4.5c0 1.5-1.1 2.7-2.6 2.7H6.7C5.2 41.5 4 40.3 4 38.8zm16.4.2c0-1.6 1.2-2.9 2.8-2.9h5.2c1.6 0 2.8 1.3 2.8 2.9v4.2c0 1.6-1.2 2.8-2.8 2.8h-5.2c-1.6 0-2.8-1.2-2.8-2.8zm13.6-.1c0-1.5 1.2-2.8 2.7-2.8h4.9c1.5 0 2.7 1.3 2.7 2.8v4.4c0 1.5-1.2 2.7-2.7 2.7h-4.9c-1.5 0-2.7-1.2-2.7-2.7z"/></svg>',
  toit: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M2 32 22 13.5l2.6 2.8L4.6 34.8z"/><path fill-rule="evenodd" d="M22 13.5 46 34.5l-4.5 4.4L22 21.5zM26.8 21l3.4-3.3 2.4 2.1-3.4 3.3zm4.5 3.9 3.4-3.3 2.4 2.1-3.4 3.3zm4.5 3.9 3.4-3.3 2.4 2.1-3.4 3.3zm-4.6-12.2 3.4-3.3 2.4 2.1-3.4 3.3zm4.5 3.9 3.4-3.3 2.4 2.1-3.4 3.3z" opacity="1"/><path d="M34 9.5h5V19l-5-4.4z"/><path d="M15 31h4v3.4h-4zm5 0h4v3.4h-4zm-5 4.4h4v3.4h-4zm5 0h4v3.4h-4z"/></svg>',
  terrasse: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M4.0 43.5L16.2 43.5L17.4 36.5L7.0 36.5ZM17.9 43.5L30.1 43.5L29.2 36.5L18.8 36.5ZM31.8 43.5L44.0 43.5L41.0 36.5L30.6 36.5ZM7.4 35.5L17.5 35.5L18.7 28.5L10.4 28.5ZM18.9 35.5L29.1 35.5L28.2 28.5L19.8 28.5ZM30.5 35.5L40.6 35.5L37.6 28.5L29.3 28.5Z"/><path d="M24 6.5c-7.5 0-13 4.6-14 10.5h28c-1-5.9-6.5-10.5-14-10.5z"/><path d="M22.6 16h2.8v12h-2.8z"/></svg>',
  renovation: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M3 22.5 19 8.5l16 14-2.6 2.9L30 23.3V38H8V23.3l-2.4 2.1zM27 9h4.5v6.6L27 11.7zM14.5 24h4v3.6h-4zm5.5 0h4v3.6h-4zm-5.5 5.1h4v3.6h-4zm5.5 0h4v3.6h-4z"/><path d="M29.5 46.5 33 35.8l8.6 4.8z"/><path d="M38.6 36.9l2.4-2.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="m40.2 34.6 4.2-4.4" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
  bain: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><g transform="rotate(-35 24 24)"><rect x="8" y="8" width="14.8" height="14.8" rx="1"/><rect x="25.2" y="8" width="14.8" height="14.8" rx="1"/><rect x="8" y="25.2" width="14.8" height="14.8" rx="1"/><rect x="25.2" y="25.2" width="14.8" height="14.8" rx="1"/></g></svg>',
  maison: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M2 23.5 24 5.5l22 18-2.3 2.8L24 10.2 4.3 26.3z"/><path d="M24 14.3 38.5 26l-1.6 2L24 17.6 11.1 28l-1.6-2z"/><path d="M33.5 7h4.5v8.6l-4.5-3.6z"/><path d="M8.5 27h3v16h-3zm7.5 0h3v16h-3zm6.5-4.2h3V43h-3zm7.5 4.2h3v16h-3zm7 0h3v16h-3z"/><path d="M8.5 33h10.5v2.6H8.5zm22 0H40v2.6h-9.5zM5 41h38v3H5z"/></svg>',
  piscine: '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M16.5 30V11.5a5 5 0 0 1 10 0h-3.2a1.8 1.8 0 0 0-3.6 0V30zm12 0V11.5a5 5 0 0 1 10 0h-3.2a1.8 1.8 0 0 0-3.6 0V30z"/><path d="M19.7 16h12v3h-12zm0 6.5h12v3h-12z"/><path d="M3 35.2c3.5 0 3.5-2.7 7-2.7s3.5 2.7 7 2.7 3.5-2.7 7-2.7 3.5 2.7 7 2.7 3.5-2.7 7-2.7 3.5 2.7 7 2.7v3.2c-3.5 0-3.5-2.7-7-2.7s-3.5 2.7-7 2.7-3.5-2.7-7-2.7-3.5 2.7-7 2.7-3.5-2.7-7-2.7S6.5 38.4 3 38.4zm0 6.3c3.5 0 3.5-2.7 7-2.7s3.5 2.7 7 2.7 3.5-2.7 7-2.7 3.5 2.7 7 2.7 3.5-2.7 7-2.7 3.5 2.7 7 2.7v3.2c-3.5 0-3.5-2.7-7-2.7s-3.5 2.7-7 2.7-3.5-2.7-7-2.7-3.5 2.7-7 2.7-3.5-2.7-7-2.7S6.5 44.7 3 44.7z"/></svg>',
  plomberie: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 15v10"/><path d="M8 20h13a8 8 0 0 1 8 8v3"/><path d="M17 20v-7M12 13h10"/><path d="M32 39c0 1.9-1.3 3.5-3 3.5s-3-1.6-3-3.5 3-5.5 3-5.5 3 3.6 3 5.5z"/></svg>',
  elec: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M27 4 12 27h11l-2 17 15-23H25z"/></svg>',
  menuiserie: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 42V8h28v34"/><path d="M6 42h36"/><path d="M15 13h18v24H15z"/><circle cx="29" cy="26" r="1.4" fill="currentColor"/></svg>',
  platre: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 34h32l5-6H10z"/><path d="M21 28v-7"/><rect x="16" y="9" width="10" height="12" rx="3"/></svg>',
  peinture: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="6" width="28" height="10" rx="2"/><path d="M36 11h4v9H24v6"/><path d="M21 26h6v16h-6z"/></svg>',
  chauffage: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 44c8 0 13-5 13-12 0-9-8-12-9-22-5 4-7 9-6 14-3-2-4-5-4-8-4 4-7 9-7 15 0 8 5 13 13 13z"/><path d="M24 44c-3 0-5-2-5-5 0-4 5-7 5-11 2 3 5 6 5 10 0 4-2 6-5 6z"/></svg>'
};
I.wa = '<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.3.6 4.54 1.74 6.5L3 29l6.68-1.75A12.95 12.95 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3zm0 23.6c-2 0-3.950-.54-5.65-1.55l-.4-.24-3.97 1.04 1.06-3.86-.26-.4A10.56 10.56 0 0 1 5.4 16c0-5.86 4.770-10.62 10.64-10.62 5.86 0 10.6 4.76 10.6 10.62 0 5.85-4.76 10.6-10.6 10.6zm5.82-7.95c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.72.16-.21.32-.82 1.03-1 1.24-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.18-.32-.02-.49.14-.65.15-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.53-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.14 3.08 1.3 3.3c.16.2 2.25 3.43 5.44 4.81.76.33 1.35.53 1.82.67.76.24 1.46.21 2 .13.62-.09 1.88-.77 2.15-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37z"/></svg>';
const WA = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent('Bonjour, je vous contacte depuis votre site. Mon projet : ')}`;
// ---------- Photos : les vraies photos Facebook remplacent les visuels provisoires dès la 1re synchro ----------
const SHOWN = REAL.filter(r => r.affiche !== false);
const REAL_POSTS = JOURNAL.posts.filter(p => !p.exemple && p.images?.length);
const FB_PHOTOS = REAL_POSTS.flatMap(p => p.images.map(src => ({ src, metiers: p.metiers || [], date: p.date })));
const PLACE = { 'murs-clotures': 'mur', 'enduits-facades': 'facade', 'toitures-genoises': 'toit', 'terrasses-exterieurs': 'terrasse', 'renovation': 'renovation', 'construction-extension': 'maison', 'salles-de-bain': 'renovation', 'piscines': 'terrasse' };
const placeholder = slug => `/assets/img/placeholder-${PLACE[slug] || 'mur'}.svg`;
const used = new Set();
const ALL_PHOTOS = [...REAL.filter(r => !r.exemple && r.affiche !== false).map(r => ({ src: r.image, metiers: [r.metier] })), ...FB_PHOTOS];
function photoFor(slug, i = 0) {
  const list = ALL_PHOTOS.filter(p => !slug || p.metiers.includes(slug));
  const pick = list[i % (list.length || 1)];
  return pick ? pick.src : placeholder(slug);
}

// ---------- Gabarit ----------
// Images : la version WebP (créée par scripts/webp.py) remplace le JPEG partout où elle existe
const WEBP = new Set(['photos', 'hero', 'villes', 'realisations', 'img'].flatMap(d => readdirSync(join(ROOT, 'src/assets', d)).filter(f => f.endsWith('.webp')).map(f => `/assets/${d}/${f}`)));
const webp = html => html.replace(/\/assets\/(photos|hero|villes|realisations|img)\/([\w.-]+?)\.(jpe?g|png)\b/gi, (m, d, n) => WEBP.has(`/assets/${d}/${n}.webp`) ? `/assets/${d}/${n}.webp` : m);
const PHOTO_FILES = new Set(readdirSync(join(ROOT, 'src/assets/photos')));
// Photo de chantier avec ses deux tailles et une largeur d'affichage précise
const photoSet = p => { const b = p.replace(/\.jpg$/, ''), n = b.split('/').pop(); return `${WEBP.has(b + '-400.webp') ? `${b}-400.webp 400w, ` : ''}${PHOTO_FILES.has(n + '-800.jpg') ? `${b}-800.jpg 800w, ` : ''}${p} 1600w`; };
const pimg = (p, sizes, attrs = '') => /^\/assets\/photos\/[\w-]+\.jpg$/.test(p) ? `<img srcset="${photoSet(p)}" sizes="${sizes}" src="${p}" ${attrs}>` : `<img src="${p}" ${attrs}>`;
const withSrcset = html => html.replace(/<img src="\/assets\/photos\/([a-z0-9-]+)\.jpg"/g, (m, n) => `<img src="/assets/photos/${n}.jpg" srcset="${photoSet(`/assets/photos/${n}.jpg`)}" sizes="(max-width: 900px) 100vw, 50vw"`);
// ---------- Secteur : groupes, distances, vérificateur de commune, carte ----------
const BASE = { lat: S.adresse.lat, lng: S.adresse.lng };
const kmFrom = (lat, lng) => { const R = 6371, r = Math.PI / 180, dLa = (lat - BASE.lat) * r, dLo = (lng - BASE.lng) * r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(BASE.lat * r) * Math.cos(lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); };
COMMUNES.forEach(c => { c.km = Math.max(1, Math.round(kmFrom(c.lat, c.lng))); });
const dist = (a, b) => { const R = 6371, r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const GROUPES = ['Autour de Quissac', 'Vers les Cévennes', 'Vers Alès', 'Vers Nîmes']
  .map(g => ({ g, list: COMMUNES.filter(c => c.groupe === g).sort((a, b) => a.km - b.km) })).filter(x => x.list.length);
const ZPAGES = JSON.stringify(Object.fromEntries(COMMUNES.map(c => [c.nom, `/zone-intervention/${c.slug}/`])));
const zoneCheck = (id, label = 'Votre commune est-elle dans notre secteur ?') => `<form class="zcheck" role="search" autocomplete="off" data-lat="${BASE.lat}" data-lng="${BASE.lng}" data-r="${S.rayonKm}" data-tel="${S.telephoneLien}" data-tel-aff="${esc(S.telephone)}" data-pages='${esc(ZPAGES)}'>
  <label for="${id}">${label}</label>
  <div class="zc-field"><input id="${id}" type="text" inputmode="search" placeholder="Tapez votre commune…" aria-autocomplete="list" aria-controls="${id}-l"><button type="submit" aria-label="Vérifier">${I.arrow}</button></div>
  <ul class="zc-sugg" id="${id}-l" role="listbox" hidden></ul>
  <p class="zc-res" aria-live="polite"></p>
</form>`;
const zoneMap = () => `<link rel="stylesheet" href="/assets/vendor/leaflet/leaflet.css">
<figure class="lmap-fig"><div class="lmap" id="zone-map" role="region" aria-label="Carte du secteur : ${S.rayonKm} km autour de Quissac" data-base='${JSON.stringify([BASE.lat, BASE.lng])}' data-r="${S.rayonKm}" data-points='${esc(JSON.stringify(COMMUNES.map(c => ({ n: c.nom, u: `/zone-intervention/${c.slug}/`, p: [c.lat, c.lng], k: c.km, b: c.slug === 'macon-quissac' }))))}'></div>
<figcaption>Le cercle montre nos ${S.rayonKm} km autour de Quissac. Cliquez sur une commune pour voir sa page.</figcaption></figure>
<script src="/assets/vendor/leaflet/leaflet.js" defer></script>`;

// ---------- Données des mégamenus ----------
const ZONE_TILES = ['macon-quissac', 'macon-sauve', 'macon-sommieres', 'macon-anduze', 'macon-saint-hippolyte-du-fort', 'macon-ales', 'macon-nimes', 'macon-ganges'].map(s => COMMUNES.find(c => c.slug === s)).filter(c => c && c.photo);
const ZONE_ALSO = COMMUNES.filter(c => !ZONE_TILES.includes(c));
const MENU_DESC = { 'renovation': 'Ouvertures, poutres, planchers, voûtes', 'salles-de-bain': "Douche à l'italienne, faïence, carrelage", 'toitures-genoises': 'Tuiles, charpente, génoises', 'terrasses-exterieurs': 'Pierre, carrelage, béton, escaliers', 'piscines': 'Bassins maçonnés, margelles, plages', 'construction-extension': 'Extensions, garages, dalles', 'murs-clotures': 'Clôtures, soutènements, piliers', 'enduits-facades': 'Chaux, monocouche, rejointoiement' };
const MENU_PH = { 'renovation': 'voute-pierre-2', 'salles-de-bain': 'sdb-verte', 'toitures-genoises': 'toiture-apres', 'terrasses-exterieurs': 'opus-escaliers-maison', 'piscines': 'piscine-travertin-2', 'construction-extension': 'bassin', 'murs-clotures': 'murs-rue', 'enduits-facades': 'mas-pierre-2' };
const REAL_METIERS = METIERS.map(m => [m.slug, SHOWN.filter(r => r.metier === m.slug).length]).filter(([, n]) => n);
const MENU_REALS = ['piscine-beton', 'voute-pierre', 'toiture-sinistre'].map(id => SHOWN.find(r => r.id === id)).filter(r => r && r.image && r.image.startsWith('/assets/photos/'));
const POSTS = (JOURNAL.posts || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));

function layout({ path, title, desc, body, schema = [], image = '/assets/img/og.jpg', noindex = false, overlay = false, preload = '' }) {
  body = withSrcset(body);
  const url = S.url + path;
  const cur = h => (path === h || (h !== '/' && path.startsWith(h))) ? ' aria-current="page"' : '';
  const dd = (h, l, cls, body, foot) => `<div class="has-sub"><a class="dd-top" href="${h}"${cur(h)} aria-haspopup="true" aria-expanded="false">${l}<i class="chev" aria-hidden="true"></i></a><button class="sub-tg" type="button" aria-expanded="false" aria-label="Ouvrir le menu ${esc(l)}"></button><div class="sub dd ${cls}"><div class="dd-body">${body}</div><div class="dd-foot">${foot}</div></div></div>`;
  const more = (h, t) => `<a class="dd-more" href="${h}">${t} ${I.arrow}</a>`;
  const ddTel = `<a class="dd-tel" href="tel:${S.telephoneLien}">${I.phone} ${esc(S.telephone)}</a>`;
  const last = SHOWN[0];
  const navHtml = [
    dd('/metiers/', 'Savoir-faire', 'dd-metiers',
      `<div class="dd-grid">${METIERS.map(m => `<a class="dd-item" href="/metiers/${m.slug}/"><span class="dd-ic">${I[m.icone] || ''}</span><span><b>${esc(m.nom)}${m.slug === 'piscines' ? ' <em>Passion</em>' : ''}</b><small>${esc(MENU_DESC[m.slug] || '')}</small></span></a>`).join('')}</div>`,
      `${more('/metiers/', 'Tous nos savoir-faire')}${ddTel}`),
    dd('/realisations/', 'Réalisations', 'dd-reals',
      `<div class="dd-split"><ul class="dd-cats">${REAL_METIERS.map(([s, n]) => `<li><a href="/realisations/#f-${s}">${esc(M[s].nom)}${I.arrow}</a></li>`).join('')}</ul>
      ${last ? `<a class="dd-feat" href="/realisations/#f-${last.metier}"><span class="dd-feat-ph"><img src="${last.image.startsWith('/assets/photos/') ? last.image.replace('.jpg', '-800.jpg') : last.image}" alt="" loading="lazy" width="240" height="180"></span><small>Dernier chantier</small><b>${esc(last.titre)}</b></a>` : ''}</div>`,
      `${more('/realisations/', 'Toutes nos réalisations')}<a class="dd-sec" href="/realisations/#en-direct">En direct du chantier</a>`),
    dd('/conseils/', 'Conseils', 'dd-conseils',
      `<p class="dd-zt">Nos conseils <em>avant de vous lancer.</em></p>
      <div class="dd-arts">${ARTICLES.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(a => `<a class="dd-art" href="/conseils/${a.slug}/"><img src="${a.image.startsWith('/assets/photos/') ? a.image.replace('.jpg', '-800.jpg') : a.image}" alt="" loading="lazy" width="96" height="72"><span><b>${esc(a.titre)}</b><small>${esc(M[a.metier] ? M[a.metier].nom : 'Conseil travaux')}</small></span></a>`).join('')}</div>`,
      `${more('/conseils/', 'Tous nos conseils')}<a class="dd-sec" href="/contact/">Une question ? Écrivez-nous</a>`),
    dd('/zone-intervention/', 'Secteur', 'dd-zone',
      `<p class="dd-zt">${S.rayonKm} km autour de Quissac, <em>du Vidourle aux Cévennes.</em></p>
      <div class="dd-towns">${ZONE_TILES.map(c => `<a class="dd-town" href="/zone-intervention/${c.slug}/"><img src="${c.photo.src.replace('.jpg', '-600.jpg')}" alt="" loading="lazy" width="300" height="225"><span>${esc(c.nom)}</span></a>`).join('')}</div>
      <p class="dd-also"><span>Et aussi</span>${ZONE_ALSO.map(c => `<a href="/zone-intervention/${c.slug}/">${esc(c.nom)}</a>`).join('')}</p>`,
      `${zoneCheck('zc-menu', 'Vérifier ma commune')}${more('/zone-intervention/', 'Voir la carte')}`),
    dd('/a-propos/', 'Qui sommes-nous', 'dd-about',
      `<div class="dd-split"><ul class="dd-links">
        <li><a href="/a-propos/">Notre histoire</a></li><li><a href="/#methode">Notre méthode</a></li><li><a href="/metiers/#cercle">Notre cercle d'artisans</a></li><li><a href="/metiers/piscines/">Notre passion : la piscine</a></li><li><a href="/contact/">Nous contacter</a></li>${AVIS_URL ? `<li><a href="${AVIS_URL}" rel="noopener" target="_blank">Nos avis Google</a></li>` : ''}</ul>
      <div class="dd-contact"><small>Une question, un projet ?</small>${ddTel}<a class="dd-wa" href="${WA}" target="_blank" rel="noopener">${I.wa} WhatsApp</a><a class="btn btn-primary" href="/contact/">Devis gratuit</a></div></div>`,
      `<span class="dd-note">Artisan maçon à Quissac depuis plus de 10 ans</span>`),
  ].join('');
  const ld = [localBusiness(), ...schema].map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('');
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<script>document.documentElement.classList.add('js')</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
${(noindex || !INDEX) ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${esc(S.nom)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${S.url}${image}">
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/fraunces-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/manrope-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
${preload}<link rel="stylesheet" href="/assets/css/style.css?v=${V.css}">
${ld}
</head>
<body>
<a class="skip" href="#main">Aller au contenu</a>
<header class="site-header${overlay ? ' over' : ''}">
  <div class="wrap">
    <a class="brand" href="/" aria-label="${esc(S.nom)} — accueil"><img class="k" src="/assets/img/logo-h.svg" alt="CRM — Cyril Rives Maçonnerie, maçonnerie générale" width="292" height="56">${overlay ? '<img class="w" src="/assets/img/logo-h-blanc.svg" alt="" width="292" height="56">' : ''}</a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="nav" aria-label="Menu">${I.menu}</button>
    <nav class="nav" id="nav" aria-label="Navigation principale">
      ${navHtml}
      <a class="tel" href="tel:${S.telephoneLien}">${I.phone}${esc(S.telephone)}</a>
      <a class="btn btn-primary" href="/contact/">Devis gratuit</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
${footer()}
<a class="wa-float" href="${WA}" target="_blank" rel="noopener" aria-label="Écrire sur WhatsApp">${I.wa}<span>WhatsApp</span></a>
<div class="callbar">
  <a class="btn btn-line" href="tel:${S.telephoneLien}">${I.phone} Appeler</a>
  <a class="btn btn-wa" href="${WA}" target="_blank" rel="noopener" aria-label="WhatsApp">${I.wa}</a>
  <a class="btn btn-primary" href="/contact/">Devis gratuit</a>
</div>
<script src="/assets/js/main.js?v=${V.js}" defer></script>
</body>
</html>`;
  // Le JPEG reste dans <head> (aperçus Facebook, Google) ; la page elle-même charge le WebP
  const cut = html.indexOf('<body>');
  return imgVersion(html.slice(0, cut) + webp(html.slice(cut)));
}

function footer() {
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="foot-top">
      <div class="foot-logo">
        <img src="/assets/img/logo-blanc.svg" alt="CRM — Cyril Rives Maçonnerie, maçonnerie générale" width="250" height="131" loading="lazy">
        <p class="script foot-devise">${esc(S.devise).replace(', ', ',<br>')}</p>
        <p style="max-width:32ch">Maçonnerie générale à ${esc(S.adresse.ville)} et dans le Gard.</p>
        <p><a href="${S.facebook}" rel="noopener" target="_blank" style="display:inline-flex;gap:10px;align-items:center"><span style="width:18px;display:inline-flex">${I.fb}</span>Nos chantiers sur Facebook</a></p>
      </div>
      <div><h2 class="fh">Métiers</h2><ul>${METIERS.map(m => `<li><a href="/metiers/${m.slug}/">${esc(m.nom)}</a></li>`).join('')}</ul></div>
      <div><h2 class="fh">Secteur</h2><ul>${COMMUNES.slice(0, 8).map(c => `<li><a href="/zone-intervention/${c.slug}/">${esc(c.nom)}</a></li>`).join('')}<li><a href="/zone-intervention/">Toute notre zone →</a></li></ul></div>
      <div><h2 class="fh">Contact</h2><ul>
        <li><a href="tel:${S.telephoneLien}" style="font:500 1.3rem var(--serif);color:#fff">${esc(S.telephone)}</a></li>
        <li><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li>
        <li>${esc(S.adresse.ville)} (${esc(S.adresse.codePostal)}), ${esc(S.adresse.departement)}</li>
        <li>${esc(S.horaires)}</li>
        <li style="margin-top:16px"><a href="/conseils/">Conseils travaux</a></li>${AVIS_URL ? `<li><a href="${AVIS_URL}" rel="noopener" target="_blank">★ Laisser un avis Google</a></li>` : ''}
      </ul></div>
    </div>
    <div class="foot-bottom">
      <span>© ${new Date().getFullYear()} ${esc(S.nom)} · ${esc(S.dirigeant)}</span>
      <span><a href="/mentions-legales/">Mentions légales</a> · <a href="/confidentialite/">Confidentialité</a> · Site par <a href="${S.webmaster.url}" rel="noopener">${esc(S.webmaster.nom)}</a></span>
    </div>
  </div>
</footer>`;
}

// ---------- Données structurées ----------
function localBusiness() {
  const o = {
    '@context': 'https://schema.org', '@type': 'GeneralContractor', '@id': S.url + '/#entreprise',
    name: S.nom, url: S.url, logo: S.url + '/assets/img/logo.svg', image: S.url + '/assets/img/og.jpg',
    description: 'Maçon à Quissac (Gard) : murs de clôture, enduits de façade, terrasses, toitures et génoises, rénovation et extensions.',
    founder: { '@type': 'Person', name: S.dirigeant },
    address: { '@type': 'PostalAddress', postalCode: S.adresse.codePostal, addressLocality: S.adresse.ville, addressRegion: S.adresse.region, addressCountry: 'FR' },
    geo: { '@type': 'GeoCoordinates', latitude: S.adresse.lat, longitude: S.adresse.lng },
    areaServed: [...COMMUNES.map(c => ({ '@type': 'City', name: c.nom })), { '@type': 'GeoCircle', geoMidpoint: { '@type': 'GeoCoordinates', latitude: S.adresse.lat, longitude: S.adresse.lng }, geoRadius: S.rayonKm * 1000 }],
    sameAs: [S.facebook],
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '18:00' }],
    hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Travaux de maçonnerie', itemListElement: METIERS.map(m => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: m.nom, url: `${S.url}/metiers/${m.slug}/` } })) }
  };
  if (!isPlaceholder(S.telephone)) o.telephone = S.telephoneLien;
  if (!isPlaceholder(S.email)) o.email = S.email;
  if (!isPlaceholder(S.adresse.rue)) o.address.streetAddress = S.adresse.rue;
  return o;
}
const crumbsLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: S.url + p })) });
const faqLd = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.r } })) });

// ---------- Blocs ----------
const crumbs = items => `<nav class="crumbs" aria-label="Fil d'Ariane">${items.map(([n, p], i) => i < items.length - 1 ? `<a href="${p}">${esc(n)}</a> / ` : `<span aria-current="page">${esc(n)}</span>`).join('')}</nav>`;
const pageHero = ({ kicker, h1, lead, crumbItems, btns = true, img, cap, bg, wall, extra = '' }) => `<section class="page-hero on-dark${img ? ' has-ph' : ''}${bg ? ' has-bg' : ''}${wall ? ' zone-hero' : ''}">${wall || ''}${bg ? `<div class="ph-bg" aria-hidden="true"><img src="${bg.src}" srcset="${bg.src.replace('.jpg', '-1000.jpg')} 1000w, ${bg.src} 1920w" sizes="100vw" alt="" width="1920" height="1280" fetchpriority="high"></div>` : ''}<div class="t">
  ${crumbItems ? crumbs(crumbItems) : ''}<div><span class="eyebrow">${kicker}</span></div><h1>${h1}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${extra}
  ${btns ? `<div class="btns"><a class="btn btn-primary" href="/contact/">Demander un devis gratuit</a><a class="btn btn-line" href="tel:${S.telephoneLien}">${I.phone} ${esc(S.telephone)}</a></div>` : ''}
</div>${img ? `<div class="ph"><img src="${img}" alt="" width="800" height="900" fetchpriority="high">${cap ? `<span class="ph-cap"><b>${esc(cap[0])}</b>${esc(cap[1] || '')}</span>` : ''}</div>` : ''}${bg && bg.credit ? `<p class="ph-credit">${bg.credit}</p>` : ''}</section>`;
const CTA_WAVE = '<svg class="cta-wave" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true"><path d="M0 92C330 30 760 22 1120 52c130 11 230 26 320 44v74H0z" fill="#7E1C2B"/><path d="M1035 170 1440 64v106z" fill="#0B0B0C"/><path d="M430 150c210-26 470-28 700-8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/></svg>';
const cta = (titre = 'Parlons de votre <em>projet.</em>', texte = 'La visite et le devis sont gratuits, sans engagement. Nous vous rappelons sous 48 h.') => `<section class="cta"><div class="wrap">
  <div class="reveal"><h2>${titre}</h2><p class="lead">${texte}</p></div>
  <div class="side reveal"><a class="tel-big" href="tel:${S.telephoneLien}">${esc(S.telephone)}</a><div class="btns"><a class="btn btn-primary" href="/contact/">Demander un devis ${I.arrow}</a></div></div>
</div>${CTA_WAVE}<p class="cta-slogan script" aria-hidden="true">${esc(S.slogan)}</p></section>`;

const mCards = (list, more = false) => `<div class="mcards${more ? ' mini' : ''}">${list.map(m => `<a class="mcard reveal" href="/metiers/${m.slug}/"><span class="mcard-ph">${pimg(`/assets/photos/${MENU_PH[m.slug] || 'mas-pierre'}.jpg`, '(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 25vw', 'alt="" loading="lazy" width="600" height="450"')}${m.slug === 'piscines' ? '<em class="mcard-b">Notre passion</em>' : ''}</span><span class="mcard-t"><span class="mcard-ic">${I[m.icone] || ''}</span><b>${esc(m.nom)}</b><small>${esc(m.accroche)}</small><span class="mcard-go">Découvrir ${I.arrow}</span></span></a>`).join('')}${more ? `<a class="mcard mcard-all reveal" href="/metiers/"><span class="mcard-t"><b>Tous nos <em>savoir-faire.</em></b><small>${METIERS.length} métiers, du gros œuvre aux finitions.</small><span class="mcard-go">Voir tout ${I.arrow}</span></span></a>` : ''}</div>`;
const exBadge = o => o.exemple ? '<span class="badge ex">Exemple</span>' : '';
const realCard = (r, size = '') => {
  const img = (src, alt) => `<img src="${src}" alt="${esc(alt)}" loading="lazy" width="800" height="600">`;
  const ph = r.avant
    ? `<div class="ph ba">${exBadge(r)}${img(r.avant, `Avant : ${r.titre} à ${r.lieu}`)}<div class="after-img">${img(r.image, `Après : ${r.titre} à ${r.lieu}`)}</div><span class="lbl l">Avant</span><span class="lbl r">Après</span><div class="handle"></div><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après"></div>`
    : `<div class="ph">${exBadge(r)}${img(r.image, `${r.titre} à ${r.lieu}`)}</div>`;
  const gal = [r.image, ...(r.galerie || []), ...(r.avant ? [r.avant] : [])];
  return `<article class="w ${size} reveal" data-m="${r.metier}" data-gal='${esc(JSON.stringify(gal))}' data-t="${esc(r.titre)}">${ph}<div class="meta"><h3>${esc(r.titre)}</h3><span class="where">${esc(r.lieu)}</span></div><p>${esc(r.description)}</p>${r.video ? `<a class="vid" href="${r.video}" rel="noopener" target="_blank">${I.play} Voir la vidéo du chantier</a>` : ''}</article>`;
};
const worksGrid = list => `<div class="works">${list.map((r, i) => realCard(r, list.length >= 3 && i === 0 ? 'big' : list.length >= 3 && i < 3 ? 'mid' : '')).join('')}</div>`;
const postCard = p => `<article class="post reveal" data-m="${(p.metiers || []).join(' ') || 'autre'}">
  ${p.images?.[0] ? `<div class="ph">${exBadge(p)}<img src="${esc(p.images[0])}" alt="Chantier du ${frDate(p.date)}" loading="lazy" width="800" height="800"></div>` : ''}
  <div class="body"><div class="date">${I.fb} ${frDate(p.date)}</div><p class="txt">${esc(p.texte).replace(/\n/g, '<br>')}</p>
  <div class="tags">${(p.metiers || []).map(s => M[s] ? `<a href="/metiers/${s}/">${esc(M[s].nom)}</a>` : '').join('')}${p.lien ? `<a href="${esc(p.lien)}" rel="noopener" target="_blank" style="color:var(--mute)">Voir sur Facebook ↗</a>` : ''}</div></div></article>`;
const filters = (id, slugs) => `<div class="filters" data-filters="${id}" role="group" aria-label="Filtrer par métier"><button data-f="all" aria-pressed="true">Tout voir</button>${slugs.map(s => `<button data-f="${s}" aria-pressed="false">${esc(M[s].nom)}</button>`).join('')}</div>`;
const house = (src, alt, cap) => `<figure class="fig"><img src="${src}" alt="${esc(alt)}" width="800" height="920" loading="lazy">${cap ? `<figcaption class="ph-cap"><b>${esc(cap[0])}</b>${esc(cap[1])}</figcaption>` : ''}</figure>`;
const realPhoto = (slug, i = 0) => { const p = photoFor(slug, i); return p.includes('placeholder') ? null : p; };

const posts = () => [...JOURNAL.posts].sort((a, b) => b.date.localeCompare(a.date));
const trust = `<div class="trust"><span>${I.medal}Plus de 10 ans de métier</span><span>${I.doc}Artisan · Chambre de métiers</span><span>${I.shield}Assurance décennale</span><span>${I.pin}Devis gratuit, ${S.rayonKm} km autour de ${esc(S.adresse.ville)}</span></div>`;
function add(path, opts) { pages.push({ path, ...opts }); }

// ---------- Cercle d'artisans partenaires ----------
const TRADES = [['plomberie', 'Plomberie & sanitaire', 'Réseaux, évacuations, sanitaires'], ['elec', 'Électricité', 'Mise aux normes, tableau, éclairage'], ['menuiserie', 'Menuiserie', 'Fenêtres, portes, escaliers'], ['platre', 'Plâtrerie & isolation', 'Cloisons, doublages, plafonds'], ['peinture', 'Peinture', 'Murs, plafonds, boiseries'], ['chauffage', 'Chauffage & climatisation', 'Pompe à chaleur, radiateurs, clim']];
const cercle = (cls = '') => `<section class="section ${cls} cercle" id="cercle"><div class="wrap split" style="align-items:start">
  <div class="reveal"><span class="eyebrow">Notre cercle d'artisans</span><h2>Tous les corps de métier, <em>un seul interlocuteur.</em></h2>
    <p class="lead" style="margin-top:26px">Une rénovation ne s'arrête pas à la maçonnerie. Pour la plomberie, l'électricité, la menuiserie ou la plâtrerie, nous faisons appel à des artisans qualifiés que nous connaissons bien, avec qui nous travaillons chantier après chantier.</p>
    <p>Vous n'avez qu'un contact : nous. Nous organisons le planning, coordonnons les interventions et suivons le chantier jusqu'à la réception, sans que vous ayez à courir après chaque corps de métier.</p>
    <a class="btn btn-primary" href="/contact/">Parler de votre projet</a></div>
  <ul class="trades reveal">${TRADES.map(([ic, n, d]) => `<li>${I[ic]}<b>${n}</b><span>${d}</span></li>`).join('')}</ul>
</div></section>`;

// ---------- Héros plein écran : photos en fondu ----------
const HERO_SLIDES = [['voute', 'voute-pierre-2'], ['piscine', 'piscine-escalier'], ['mas', 'mas-pierre'], ['escaliers', 'opus-escaliers-2']].map(([f, photo]) => {
  const p = `/assets/photos/${photo}.jpg`;
  const r = REAL.find(x => x.image === p || (x.galerie || []).includes(p) || x.avant === p) || {};
  return { f, titre: r.titre || 'Nos chantiers', lieu: r.lieu || 'Gard' };
});

// ---------- Avant / après géant (accueil) ----------
const BAX = ['mur-enduit-monocouche', 'toiture-sinistre', 'piscine-beton', 'salle-eau', 'wc-renovation'].map(id => REAL.find(r => r.id === id)).filter(r => r && r.avant);

// ---------- Avis clients Google (uniquement de vrais avis recopiés dans data/avis.json) ----------
const stars = n => `<span class="stars" aria-label="${n} sur 5">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>`;
const avisBloc = () => !AVIS.avis.length ? '' : `<section class="section avis"><div class="wrap">
  <div class="head"><div><span class="eyebrow">Avis Google</span><h2>Ils nous ont <em>fait confiance.</em></h2></div>${AVIS.note ? `<div class="avis-note"><b>${String(AVIS.note).replace('.', ',')}</b>${stars(AVIS.note)}<span>${AVIS.nombre} avis sur Google</span></div>` : ''}</div>
  <div class="quotes">${AVIS.avis.slice(0, 6).map(a => `<figure class="quote reveal">${stars(a.note || 5)}<blockquote>« ${esc(a.texte)} »</blockquote><figcaption>${esc(a.auteur)}${a.date ? ` · ${esc(a.date)}` : ''}</figcaption></figure>`).join('')}</div>
  ${AVIS_URL ? `<div class="btns" style="margin-top:36px"><a class="btn btn-primary" href="${AVIS_URL}" rel="noopener" target="_blank">Laisser un avis</a></div>` : ''}
</div></section>`;

const credit = p => p ? `${esc(p.sujet)} · Photo ${esc(p.auteur)}, ${p.licenceUrl ? `<a href="${p.licenceUrl}" rel="noopener license" target="_blank">${esc(p.licence)}</a>` : esc(p.licence)}, via <a href="${p.source}" rel="noopener" target="_blank">Wikimedia Commons</a>` : '';

// ---------- Mur de villages (en-tête de la page Zone d'intervention) ----------
const villageWall = () => {
  const withPh = COMMUNES.filter(c => c.photo);
  const cols = [[], [], []]; withPh.forEach((c, i) => cols[i % 3].push(c));
  const tile = (c, dup) => `<a class="ztile" href="/zone-intervention/${c.slug}/"${dup ? ' tabindex="-1" aria-hidden="true"' : ''}><img src="${c.photo.src.replace('.jpg', '-600.jpg')}" alt="${dup ? '' : esc(c.nom)}" loading="${dup ? 'lazy' : 'eager'}" width="600" height="750"><span><b>${esc(c.nom)}</b>${c.slug === 'macon-quissac' ? 'Notre base' : `${c.km} km`}</span></a>`;
  return `<div class="zwall"><div class="zwall-in">${cols.map((col, i) => `<div class="zcol${i === 1 ? ' up' : ''}" style="--dur:${[64, 76, 58][i]}s">${col.map(c => tile(c, false)).join('')}${col.map(c => tile(c, true)).join('')}</div>`).join('')}</div></div>`;
};

// ---------- Accueil ----------
const STORIES = ['voute-pierre', 'mas-pierre', 'bassin-saint-nazaire'].map(id => REAL.find(r => r.id === id)).filter(Boolean);
// Chantiers racontés : trois récits courts sous l'avant / après
const tale = r => `<a class="tale" href="${r.video || `/realisations/#f-${r.metier}`}"${r.video ? ' rel="noopener" target="_blank"' : ''}>
  <span class="tale-ph">${pimg(r.image, '140px', `alt="" loading="lazy" width="140" height="140"`)}</span>
  <span class="tale-t"><small>${esc(M[r.metier]?.nom || '')}${r.lieu && r.lieu !== 'Gard' ? ' · ' + esc(r.lieu) : ''}</small><b>${esc(r.titre)}</b><span>${esc(r.description)}</span>
  <i>${r.video ? `${I.play} Voir la vidéo` : `Voir le chantier ${I.arrow}`}</i></span></a>`;
const STRIP = [['renovation', 'voute-pierre'], ['salles-de-bain', 'sdb-verte'], ['piscines', 'piscine-travertin-2'], ['terrasses-exterieurs', 'opus-escaliers-maison']]
  .map(([slug, f]) => ({ m: M[slug], img: `/assets/photos/${f}.jpg` })).filter(x => x.m);
// Vignette de village (accueil, pages communes)
const vTile = (c, from) => `<a class="vtile" href="/zone-intervention/${c.slug}/"><img src="${c.photo.src.replace('.jpg', '-600.jpg')}" alt="" loading="lazy" width="600" height="450"><span><b>${esc(c.nom)}</b>${from ? `à ${from} km` : c.slug === 'macon-quissac' ? 'Notre base' : `${c.km} km de Quissac`}</span></a>`;
const HERO_MQ = '(max-width: 760px) and (orientation: portrait)';
const heroImg = (s, i) => {
  const set = `/assets/hero/${s.f}-1200.jpg 1200w, /assets/hero/${s.f}.jpg 2048w`, m = `/assets/hero/${s.f}-m.webp`;
  return i === 0
    ? `<picture><source media="${HERO_MQ}" srcset="${m}"><img class="on" src="/assets/hero/${s.f}-1200.jpg" srcset="${set}" sizes="100vw" alt="" width="2048" height="1536" fetchpriority="high"></picture>`
    : `<picture><source media="${HERO_MQ}" data-srcset="${m}"><img data-src="/assets/hero/${s.f}-1200.jpg" data-srcset="${set}" sizes="100vw" alt="" width="2048" height="1536" data-cap="${esc(s.titre)}" data-lieu="${esc(s.lieu)}"></picture>`;
};
const H0 = HERO_SLIDES[0].f;
// Comment ça se passe : quatre étapes, pictogrammes pleins dans un rond bordeaux (comme au verso de la carte de visite)
const ICS = {
  tel: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 15.5c-1.25 0-2.45-.2-3.57-.57a1 1 0 0 0-1.02.24l-2.2 2.2a15.1 15.1 0 0 1-6.59-6.59l2.2-2.21a1 1 0 0 0 .25-1A11.4 11.4 0 0 1 8.5 4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3.5a1 1 0 0 0-1-1z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>',
  devis: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm2 16H8v-2h8zm0-4H8v-2h8zm-3-5V3.5L18.5 9z"/></svg>',
  mur: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 4h9v4H2zm11 0h9v4h-9zM2 10h4v4H2zm6 0h8v4H8zm10 0h4v4h-4zM2 16h9v4H2zm11 0h9v4h-9z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.4 0-9 2.2-9 5v3h18v-3c0-2.8-4.6-5-9-5z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5v6c0 5.1 3.4 9.7 8 11 4.6-1.3 8-5.9 8-11V5zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>',
};
const ETAPES = [
  { ic: ICS.tel, t: 'Vous appelez', note: 'rappel sous 48 h', p: `Au <a href="tel:${S.telephoneLien}">${esc(S.telephone)}</a> ou par le formulaire. C'est nous qui répondons.` },
  { ic: ICS.pin, t: 'Nous venons voir', note: 'visite gratuite', p: "Sur place : le terrain, le bâti, l'accès pour les engins." },
  { ic: ICS.devis, t: 'Le devis', note: 'poste par poste', p: 'Détaillé, sans ligne floue, avec notre attestation décennale.' },
  { ic: ICS.mur, t: 'Le chantier', note: 'réception ensemble', p: 'Dans les règles, tenu propre, puis le tour du chantier avec vous.' },
];
// Les savoir-faire de la carte de visite (déc. 2026), reliés aux pages métier
const SAVOIRS = [['renovation', 'Rénovation'], ['construction-extension', 'Neuf'], ['piscines', 'Piscine'], ['toitures-genoises', 'Toiture'], ['enduits-facades', 'Façade pierre'], ['murs-clotures', 'Bâti de pierres'], ['salles-de-bain', 'Carrelage'], ['terrasses-exterieurs', 'Terrasses']];

add('/', {
  overlay: true,
  preload: webp(`<link rel="preload" as="image" href="/assets/hero/${H0}-m.webp" media="${HERO_MQ}" fetchpriority="high">
<link rel="preload" as="image" href="/assets/hero/${H0}-1200.jpg" imagesrcset="/assets/hero/${H0}-1200.jpg 1200w, /assets/hero/${H0}.jpg 2048w" imagesizes="100vw" media="not all and ${HERO_MQ}" fetchpriority="high">
`),
  title: 'Maçon à Quissac (Gard) — CRM Maçonnerie Générale, Cyril Rives',
  desc: 'Cyril Rives, artisan maçon à Quissac : rénovation de maisons de village, salles de bain, toitures, terrasses, béton armé. Devis gratuit dans un rayon de 50 km.',
  body: `
<section class="hero on-dark">
  <div class="hero-bg" aria-hidden="true">${HERO_SLIDES.map(heroImg).join('')}</div>
  <div class="t">
    <span class="eyebrow">Maçon à ${esc(S.adresse.ville)} · ${esc(S.adresse.departement)}</span>
    <h1><span class="l"><span>De la fondation</span></span><span class="l"><span><em>à la faïence.</em></span></span></h1>
    <p class="lead">Plancher, poutre, toiture, salle de bain, terrasse, piscine : nous venons voir, nous chiffrons et nous réalisons le chantier, jusqu'au dernier joint. Le même soin du gros œuvre aux finitions.</p>
    <div class="btns"><a class="btn btn-primary" href="/contact/">Demander un devis</a><a class="btn btn-line" href="tel:${S.telephoneLien}">${I.phone} ${esc(S.telephone)}</a></div>
    ${trust}
  </div>
  <div class="hero-foot"><div class="wrap">
    <p class="hero-cap"><b>${esc(HERO_SLIDES[0].titre)}</b><span>${esc(HERO_SLIDES[0].lieu)}</span></p>
    <a class="hero-scroll" href="#suite">Découvrir<i></i></a>
    <div class="hero-prog"><span class="n">01</span><span class="bars">${HERO_SLIDES.map((s, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</span><span>${String(HERO_SLIDES.length).padStart(2, '0')}</span></div>
  </div></div>
</section>
<nav class="savoirs" id="suite" aria-label="Nos savoir-faire"><div class="wrap"><ul>${SAVOIRS.map(([slug, lbl]) => M[slug] ? `<li><a href="/metiers/${slug}/">${I[M[slug].icone]}<span>${lbl}</span></a></li>` : '').join('')}</ul></div></nav>
<nav class="strip" aria-label="Nos principaux métiers">${STRIP.map((x, i) => `<a href="/metiers/${x.m.slug}/">${pimg(x.img, '(max-width: 900px) 50vw, 25vw', 'alt="" loading="lazy" width="540" height="660"')}<span class="num">${String(i + 1).padStart(2, '0')}</span><span class="lbl"><b>${esc(x.m.nom)}</b><span>Découvrir ${I.arrow}</span></span></a>`).join('')}</nav>

<section class="section">
  <div class="wrap intro">
    <div class="reveal"><span class="eyebrow">Qui sommes-nous</span><h2>Un seul interlocuteur, du gros œuvre aux finitions.</h2>
      <dl class="facts"><div><dt>10&nbsp;ans</dt><dd>et plus de métier</dd></div><div><dt>${S.rayonKm}&nbsp;km</dt><dd>autour de ${esc(S.adresse.ville)}</dd></div><div><dt>${METIERS.length}</dt><dd>métiers, un seul interlocuteur</dd></div><div><dt>${SHOWN.length}</dt><dd>chantiers en photos sur ce site</dd></div></dl></div>
    <div class="txt reveal">
      <p>CRM Maçonnerie Générale a été fondée à ${esc(S.adresse.ville)} par Cyril Rives. Notre métier, nous le prenons au sens large : couler un plancher béton, remplacer une poutre de sept mètres, refaire une toiture après un incendie, puis poser une faïence en chevrons au millimètre.</p>
      <p>CRM est une entreprise artisanale à taille humaine, forte de plus de dix ans de métier. Pas de commercial ni d'intermédiaire : celui qui vous répond au téléphone est celui qui vient voir, qui chiffre et qui réalise vos travaux. Pour ce qui n'est pas de la maçonnerie, nous nous appuyons sur notre cercle d'artisans partenaires. Et nous montrons notre travail : la plupart de nos chantiers sont filmés et publiés, étape par étape.</p>
      <div class="sig"><img src="/assets/img/cyril-avatar.jpg" alt="Cyril Rives" width="96" height="96" loading="lazy"><span>Cyril Rives<small>Fondateur de CRM Maçonnerie Générale</small></span></div>
      <a class="link" href="/a-propos/">Qui sommes-nous ${I.arrow}</a>
    </div>
  </div>
</section>

<section class="section bax" id="avant-apres" aria-label="Nos chantiers, avant et après">
  <div class="wrap bax-grid">
    <div class="bax-head reveal">
      <span class="eyebrow">Avant / après</span>
      <h2>Faites glisser, <em>jugez par vous-même.</em></h2>
      <p class="lead">De vrais chantiers, photographiés avant et après notre passage. Choisissez-en un et faites glisser le curseur.</p>
    </div>
    <div class="bax-stage reveal">
      <div class="ba bax-ba" data-sweep>
        ${pimg(BAX[0].avant, '(max-width: 900px) 100vw, 56vw', `class="bimg" alt="Avant : ${esc(BAX[0].titre)}" loading="lazy" width="1200" height="1600"`)}
        <div class="after-img">${pimg(BAX[0].image, '(max-width: 900px) 100vw, 56vw', `alt="Après : ${esc(BAX[0].titre)}" loading="lazy" width="1200" height="1600"`)}</div>
        <span class="lbl l">Avant</span><span class="lbl r">Après</span><div class="handle"></div>
        <input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après">
      </div>
    </div>
    <div class="bax-side reveal">
      <ol class="bax-list">${BAX.map((r, i) => `<li><button type="button"${i === 0 ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'} data-avant="${r.avant}" data-apres="${r.image}" data-titre="${esc(r.titre)}"><span class="n">${String(i + 1).padStart(2, '0')}</span><b>${esc(r.titre)}</b><span class="m">${esc(M[r.metier] ? M[r.metier].court || M[r.metier].nom : '')}</span></button></li>`).join('')}</ol>
      <a class="link" href="/realisations/">Toutes nos réalisations ${I.arrow}</a>
    </div>
  </div>
  <div class="wrap bax-tales">
    <p class="tales-k">Racontés sur le chantier</p>
    <div class="tales">${STORIES.map(tale).join('')}</div>
  </div>
</section>

<section class="section pool">
  <div class="wrap pool-grid">
    <div class="pool-txt reveal">
      <span class="eyebrow">Notre passion</span>
      <h2>La piscine, <em>sur mesure.</em></h2>
      <p class="lead">S'il y a un chantier que nous aimons plus que les autres, c'est celui-là. Une piscine maçonnée, c'est du gros œuvre de précision : implantation, terrassement, ferraillage, béton, puis les margelles et la plage qui feront le plaisir de tous vos étés.</p>
      <ul class="ticks"><li>Forme, dimensions et escalier dessinés pour votre terrain</li><li>Structure maçonnée en béton armé</li><li>Margelles, plages, pool-house et local technique</li><li>Filtration, électricité, revêtement : coordonnés avec nos artisans partenaires</li></ul>
      <div class="btns"><a class="btn btn-primary" href="/metiers/piscines/">Découvrir nos piscines</a><a class="btn btn-line" href="/contact/">Parler de votre piscine</a></div>
    </div>
    <div class="pool-ph reveal">
      <a class="a" href="/metiers/piscines/">${pimg('/assets/photos/piscine-beton.jpg', '(max-width: 900px) 60vw, 30vw', 'alt="Piscine neuve avec volet de sécurité et plage tout autour" loading="lazy" width="800" height="600"')}<span class="ph-cap"><b>Piscine neuve et sa plage</b>Dans le Gard</span></a>
      <a class="b" href="/metiers/piscines/">${pimg('/assets/photos/piscine-escalier.jpg', '(max-width: 900px) 45vw, 22vw', 'alt="Piscine avec escalier intégré à la mise en eau" loading="lazy" width="800" height="600"')}</a>
      <a class="c" href="/metiers/piscines/">${pimg('/assets/photos/pool-house.jpg', '(max-width: 900px) 45vw, 22vw', 'alt="Pool-house maçonné au bord d\'une piscine" loading="lazy" width="600" height="800"')}</a>
    </div>
  </div>
</section>
${cercle('')}
${avisBloc()}

<section class="section etapes-s" id="methode" aria-labelledby="etapes-t">
  <div class="wrap">
    <div class="etapes-box reveal">
      <div class="etapes-intro"><h2 id="etapes-t">Comment ça se passe ?</h2><p>Du mur de clôture à la piscine, toujours les mêmes étapes.</p></div>
      <ol class="etapes">${ETAPES.map(e => `<li class="etape"><span class="etape-ic">${e.ic}</span><b>${e.t}</b><span>${e.p}</span><em class="script">${e.note}</em></li>`).join('')}</ol>
    </div>
  </div>
</section>

<section class="section vil">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Secteur</span><h2>${esc(S.adresse.ville)} et <em>${S.rayonKm} km autour.</em></h2></div><a class="link" href="/zone-intervention/">Voir la carte du secteur ${I.arrow}</a>
      <p class="lead">La vallée du Vidourle, la garrigue nîmoise et le piémont cévenol : jusqu'à Nîmes, Alès, Lunel et le nord de Montpellier.</p></div>
    <div class="vtiles">${ZONE_TILES.map(c => vTile(c)).join('')}</div>
    <div class="vil-foot">${zoneCheck('zc-home', 'Votre commune n’y est pas ? Vérifiez-la ici')}<p class="vil-also"><span>Et aussi</span>${ZONE_ALSO.map(c => `<a href="/zone-intervention/${c.slug}/">${esc(c.nom)}</a>`).join('')}</p></div>
  </div>
</section>
${cta()}`
});


// ---------- Métiers ----------
add('/metiers/', {
  title: 'Nos métiers de maçon dans le Gard | CRM Maçonnerie Générale',
  desc: 'Rénovation intérieure, salles de bain, toitures, terrasses, béton armé, murs, façades : tous les travaux de maçonnerie de Cyril Rives à Quissac.',
  schema: [crumbsLd([['Accueil', '/'], ['Savoir-faire', '/metiers/']])],
  body: pageHero({ kicker: 'Savoir-faire', h1: `${METIERS.length} métiers, une même exigence.`, lead: 'Chaque métier a ses règles. Voici ce que nous réalisons pour les particuliers du Gard.', crumbItems: [['Accueil', '/'], ['Savoir-faire', '/metiers/']], img: '/assets/photos/ouverture-pierre.jpg', cap: ['Ouverture dans un mur en pierre', 'Rénovation dans le Gard'] })
    + `<section class="section"><div class="wrap">${mCards(METIERS)}</div></section>` + cercle() + cta()
});

for (const m of METIERS) {
  const reals = SHOWN.filter(r => r.metier === m.slug);
  const villes = COMMUNES.filter(c => c.focus.includes(m.slug));
  const art = ARTICLES.filter(a => a.metier === m.slug);
  const withCercle = ['renovation', 'salles-de-bain', 'piscines', 'construction-extension'].includes(m.slug);
  const items = [['Accueil', '/'], ['Savoir-faire', '/metiers/'], [m.nom, `/metiers/${m.slug}/`]];
  const HEROS = { 'renovation': 'voute-pierre-2', 'salles-de-bain': 'sdb-verte', 'toitures-genoises': 'toiture-apres', 'terrasses-exterieurs': 'opus-escaliers-maison', 'piscines': 'piscine-travertin-2', 'construction-extension': 'bassin', 'murs-clotures': 'murs-rue', 'enduits-facades': 'mas-pierre-2' };
  const img = HEROS[m.slug] ? `/assets/photos/${HEROS[m.slug]}.jpg` : realPhoto(m.slug, 0);
  add(`/metiers/${m.slug}/`, {
    title: m.metaTitle, desc: m.metaDesc,
    schema: [crumbsLd(items), faqLd(m.faq), { '@context': 'https://schema.org', '@type': 'Service', name: m.nom, serviceType: m.nom, provider: { '@id': S.url + '/#entreprise' }, areaServed: COMMUNES.map(c => c.nom) }],
    body: pageHero({ kicker: m.nom, h1: m.h1, lead: m.accroche, crumbItems: items, img, cap: img ? [(REAL.find(r => r.image === img || (r.galerie || []).includes(img)) || reals[0] || { titre: m.nom }).titre, ''] : null }) + `
<section class="section"><div class="wrap intro">
  <div class="reveal"><span class="eyebrow">Notre approche</span><h2>Bien fait, et fait pour durer.</h2><p class="lead" style="margin-top:26px">${esc(m.intro)}</p></div>
  <div class="reveal"><h3>Ce que nous réalisons</h3><ul class="ticks">${m.prestations.map(p => `<li>${esc(p)}</li>`).join('')}</ul><a class="btn btn-primary" href="/contact/">Demander un devis</a></div>
</div></section>
<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">Nos engagements</span><h2>Ce qui fait la différence.</h2></div></div>
  <div class="points">${m.points.map(p => `<div class="point reveal"><h3>${esc(p.titre)}</h3><p>${esc(p.texte)}</p></div>`).join('')}</div></div></section>
${m.slug === 'piscines' ? `<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">Étape par étape</span><h2>De l'idée <em>à la mise en eau.</em></h2></div></div>
  <div class="steps">
    <div class="step reveal"><h3>Le projet</h3><p>Visite sur place, dessin du bassin avec vous, devis détaillé et démarches en mairie.</p></div>
    <div class="step reveal"><h3>Le gros œuvre</h3><p>Implantation, terrassement, ferraillage et béton : la structure du bassin.</p></div>
    <div class="step reveal"><h3>Les équipements</h3><p>Filtration, électricité, revêtement : posés par nos artisans partenaires, coordonnés par nous.</p></div>
    <div class="step reveal"><h3>Les abords</h3><p>Margelles, plage, local technique ou pool-house, puis la mise en eau.</p></div>
  </div></div></section>
` : ''}${reals.length ? `<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">Réalisations</span><h2>Quelques chantiers.</h2></div><a class="link" href="/realisations/">Toutes nos réalisations ${I.arrow}</a></div>${worksGrid(reals.slice(0, 3))}</div></section>` : ''}
<section class="section"><div class="wrap split" style="align-items:start">
  <div class="reveal"><span class="eyebrow">Questions fréquentes</span><h2>Vous vous demandez…</h2>
    ${villes.length ? `<p class="lead" style="margin-top:16px">Nous le faisons souvent à ${villes.map(c => `<a href="/zone-intervention/${c.slug}/">${esc(c.nom)}</a>`).join(', ')}.</p>` : ''}
    ${art.map(a => `<p style="margin-top:24px"><a class="link" href="/conseils/${a.slug}/">À lire : ${esc(a.titre)} ${I.arrow}</a></p>`).join('')}</div>
  <div class="faq reveal">${m.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.r)}</p></details>`).join('')}</div>
</div></section>
${withCercle ? cercle() : ''}
<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">Aussi</span><h2>Nos autres <em>métiers.</em></h2></div></div>${mCards(METIERS.filter(x => x.slug !== m.slug), true)}</div></section>
${cta(`Votre projet : <em>${esc(m.court.toLowerCase())}</em> ?`)}`
  });
}


// ---------- Réalisations ----------
add('/realisations/', {
  title: 'Nos réalisations de maçonnerie dans le Gard | CRM Maçonnerie',
  desc: 'Murs, façades, terrasses, toitures, rénovations et extensions réalisés par CRM Maçonnerie autour de Quissac. Photos avant / après.',
  schema: [crumbsLd([['Accueil', '/'], ['Réalisations', '/realisations/']])],
  body: pageHero({ kicker: 'Réalisations', h1: 'Nos chantiers, <em>en images.</em>', lead: 'Une sélection de nos chantiers dans le Gard. Faites glisser le curseur pour comparer avant et après.', crumbItems: [['Accueil', '/'], ['Réalisations', '/realisations/']], btns: false })
    + `<section class="section"><div class="wrap"><h2 class="sr-only">Tous nos chantiers</h2>${filters('reals', [...new Set(SHOWN.map(r => r.metier))])}<div class="works" id="reals">${SHOWN.map((r, i) => realCard(r, i ? '' : 'lead')).join('')}</div></div></section>`
    + (posts().length ? `<section class="section" id="en-direct"><div class="wrap direct">
  <div class="direct-t reveal"><span class="eyebrow">En direct de Facebook</span><h2>Sur le chantier <em>en ce moment.</em></h2>
    <p>Nous publions nos chantiers au fil de l'eau : coulage, pose, finitions, avant et après. Les dernières publications de notre page apparaissent ici.</p>
    <a class="btn btn-line" href="${S.facebook}" rel="noopener" target="_blank"><span style="width:18px;display:inline-flex;color:#1877F2">${I.fb}</span> Suivre sur Facebook</a></div>
  <div class="journal n${Math.min(3, posts().slice(0, 6).length)}">${posts().slice(0, 6).map(postCard).join('')}</div>
</div></section>` : '') + cta()
});


// ---------- Secteur ----------
add('/zone-intervention/', {
  title: "Zone d'intervention : maçon autour de Quissac, du Vidourle aux Cévennes | CRM Maçonnerie",
  desc: `CRM Maçonnerie intervient dans un rayon de ${S.rayonKm} km autour de Quissac : ${COMMUNES.slice(0, 10).map(c => c.nom).join(', ')}… Vérifiez si votre commune est dans le secteur.`,
  schema: [crumbsLd([['Accueil', '/'], ["Zone d'intervention", '/zone-intervention/']])],
  body: pageHero({ kicker: "Zone d'intervention", h1: 'Du Vidourle <em>aux Cévennes.</em>', lead: `Basés à ${S.adresse.ville}, nous intervenons dans un rayon de ${S.rayonKm}&nbsp;km : de Nîmes à Alès, de Sommières à Ganges.`, crumbItems: [['Accueil', '/'], ["Zone d'intervention", '/zone-intervention/']], wall: villageWall() })
    + `<section class="section zone"><div class="wrap zone-grid">
  <div class="zone-l">
    <div class="zone-check reveal">${zoneCheck('zc-page')}</div>
    ${GROUPES.map(({ g, list }) => `<div class="zgroup reveal"><h2 class="zg-t">${g}</h2><ul>${list.map(c => `<li><a href="/zone-intervention/${c.slug}/"><b>${esc(c.nom)}</b><span class="zg-a">${esc(c.accroche)}</span><span class="zg-k">${c.slug === 'macon-quissac' ? 'Notre base' : `${c.km} km`}</span>${I.arrow}</a></li>`).join('')}</ul></div>`).join('')}
  </div>
  <div class="zone-r reveal">${zoneMap()}</div>
</div></section>` + cta()
});

for (const c of COMMUNES) {
  const items = [['Accueil', '/'], ["Zone d'intervention", '/zone-intervention/'], [c.nom, `/zone-intervention/${c.slug}/`]];
  const fm = c.focus.map(s => M[s]);
  const reals = SHOWN.filter(r => r.lieu === c.nom).concat(SHOWN.filter(r => r.lieu !== c.nom && c.focus.includes(r.metier))).slice(0, 3);
  const realsAny = reals.length ? reals : SHOWN.slice(0, 3);
  add(`/zone-intervention/${c.slug}/`, {
    title: c.metaTitle, desc: c.metaDesc, schema: [crumbsLd(items)],
    body: pageHero({ kicker: `${c.nom} · ${c.cp}`, h1: `Votre maçon <em>à ${esc(c.nom)}.</em>`, lead: c.accroche, crumbItems: items, bg: c.photo ? { src: c.photo.src, credit: credit(c.photo) } : null }) + `
<section class="section"><div class="wrap split" style="align-items:start">
  <div class="reveal"><div class="eyebrow">Travaux à ${esc(c.nom)}</div><h2>Le bâti d'ici, <em>nous le connaissons.</em></h2>${c.texte.map(t => `<p class="lead" style="color:var(--ink)">${esc(t)}</p>`).join('')}
    <h3 style="margin-top:32px">Les demandes les plus fréquentes</h3>
    <ul class="ticks">${fm.map(m => `<li><a href="/metiers/${m.slug}/">${esc(m.nom)}</a> — ${esc(m.prestations.slice(0, 2).join(', ').toLowerCase())}</li>`).join('')}</ul>
    <p class="muted">Et tous les autres travaux : ${METIERS.filter(m => !c.focus.includes(m.slug)).map(m => `<a href="/metiers/${m.slug}/">${esc(m.nom.toLowerCase())}</a>`).join(', ')}.</p></div>
  <div class="contact-card reveal"><h3>Devis gratuit à ${esc(c.nom)}</h3><p style="color:var(--mute)">Nous nous déplaçons pour étudier votre projet sur place.</p>
    <div class="line">${I.phone}<div><b>Téléphone</b><a class="big" href="tel:${S.telephoneLien}">${esc(S.telephone)}</a></div></div>
    <div class="line">${I.clock}<div><b>Disponibilité</b>${esc(S.horaires)}</div></div>
    <div class="line">${I.pin}<div><b>Depuis</b>${esc(S.adresse.ville)} (${esc(S.adresse.codePostal)})</div></div>
    <a class="btn btn-primary" href="/contact/" style="width:100%;margin-top:18px">Demander un devis</a></div>
</div></section>
${realsAny.length ? `<section class="section"><div class="wrap"><div class="head"><div><div class="eyebrow">Réalisations</div><h2>Dans le <em>secteur.</em></h2></div></div>${worksGrid(realsAny)}</div></section>` : ''}
<section class="section vil"><div class="wrap"><div class="head"><div><span class="eyebrow">Aux alentours</span><h2>Nous intervenons aussi <em>à côté.</em></h2></div><a class="link" href="/zone-intervention/">Toutes nos communes ${I.arrow}</a></div>
  <div class="vtiles">${COMMUNES.filter(x => x.slug !== c.slug && x.photo).map(x => ({ x, d: Math.max(1, Math.round(dist(c, x))) })).sort((p, q) => p.d - q.d).slice(0, 4).map(({ x, d }) => vTile(x, d)).join('')}</div></div></section>
${cta(`Un projet <em>à ${esc(c.nom)}</em> ?`)}`
  });
}

// ---------- Conseils ----------
add('/conseils/', {
  title: 'Conseils travaux de maçonnerie | CRM Maçonnerie Générale',
  desc: 'Les conseils de Cyril Rives, maçon à Quissac : enduits de façade, murs de clôture, terrasses… pour préparer vos travaux dans le Gard.',
  schema: [crumbsLd([['Accueil', '/'], ['Conseils', '/conseils/']])],
  body: pageHero({ kicker: 'Conseils', h1: 'Bien préparer <em>ses travaux.</em>', lead: "Nos réponses aux questions qu'on nous pose le plus souvent.", crumbItems: [['Accueil', '/'], ['Conseils', '/conseils/']], btns: false })
    + `<section class="section"><div class="wrap"><div class="grid arts">${ARTICLES.map((a, i) => `<a class="card reveal${i ? '' : ' feat'}" href="/conseils/${a.slug}/"><div class="ph">${pimg(a.image, '(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw', 'alt="" loading="lazy" width="800" height="600"')}</div><div class="body"><span class="tag">${esc(M[a.metier].nom)}</span><h3>${esc(a.titre)}</h3><p>${esc(a.resume)}</p><span class="link">Lire ${I.arrow}</span></div></a>`).join('')}</div></div></section>` + cta()
});
for (const a of ARTICLES) {
  const items = [['Accueil', '/'], ['Conseils', '/conseils/'], [a.titre, `/conseils/${a.slug}/`]];
  add(`/conseils/${a.slug}/`, {
    title: `${a.titre} | CRM Maçonnerie`, desc: a.metaDesc,
    schema: [crumbsLd(items), { '@context': 'https://schema.org', '@type': 'Article', headline: a.titre, datePublished: a.date, dateModified: a.date, author: { '@type': 'Person', name: S.dirigeant }, publisher: { '@id': S.url + '/#entreprise' }, image: S.url + a.image, mainEntityOfPage: `${S.url}/conseils/${a.slug}/` }],
    body: pageHero({ kicker: `Conseils · ${M[a.metier].nom}`, h1: esc(a.titre), lead: esc(a.resume), crumbItems: items, btns: false, img: a.image,
      extra: `<div class="sig byline"><img src="/assets/img/cyril-avatar.jpg" alt="" width="96" height="96"><span>Par ${esc(S.dirigeant)}<small>${frDate(a.date)} · ${Math.max(2, Math.round(a.corps.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 200))} min de lecture</small></span></div>` }) + `
<section class="section"><div class="wrap art-grid">
<nav class="art-toc" aria-label="Dans cet article"><p class="art-k">Dans cet article</p><ol>${[...a.corps.matchAll(/<h2>(.*?)<\/h2>/g)].map(m => `<li><a href="#${slugify(m[1])}">${m[1].replace(/^\d+\.\s*/, '')}</a></li>`).join('')}</ol></nav>
<article class="prose">${a.corps.replace(/<h2>(.*?)<\/h2>/g, (m, t) => `<h2 id="${slugify(t)}">${t}</h2>`)}
  <div class="prose-end"><div class="sig"><img src="/assets/img/cyril-avatar.jpg" alt="Cyril Rives" width="96" height="96" loading="lazy"><span>Cyril Rives<small>Fondateur de CRM Maçonnerie Générale</small></span></div>
  <a class="btn btn-primary" href="/metiers/${a.metier}/">${esc(M[a.metier].nom)} : nos prestations ${I.arrow}</a></div>
</article>
<aside class="art-side">
  <div class="contact-card"><h3>Un projet en tête ?</h3><p style="color:var(--mute)">Visite et devis gratuits, dans un rayon de ${S.rayonKm} km autour de ${esc(S.adresse.ville)}.</p>
    <div class="line">${I.phone}<div><b>Téléphone</b><a class="big" href="tel:${S.telephoneLien}">${esc(S.telephone)}</a></div></div>
    <a class="btn btn-primary" href="/contact/" style="width:100%;margin-top:14px">Demander un devis</a></div>
  <a class="art-met" href="/metiers/${a.metier}/">${pimg(`/assets/photos/${MENU_PH[a.metier] || 'mas-pierre'}.jpg`, '320px', 'alt="" loading="lazy" width="600" height="450"')}<span><small>Notre métier</small><b>${esc(M[a.metier].nom)}</b></span>${I.arrow}</a>
</aside></div></section>
<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">À lire aussi</span><h2>D'autres <em>conseils.</em></h2></div><a class="link" href="/conseils/">Tous nos conseils ${I.arrow}</a></div>
  <div class="grid g3">${ARTICLES.filter(x => x.slug !== a.slug).sort((x, y) => (y.metier === a.metier) - (x.metier === a.metier) || y.date.localeCompare(x.date)).slice(0, 3).map(x => `<a class="card reveal" href="/conseils/${x.slug}/"><div class="ph">${pimg(x.image, '(max-width: 600px) 100vw, 33vw', 'alt="" loading="lazy" width="800" height="600"')}</div><div class="body"><span class="tag">${esc(M[x.metier].nom)}</span><h3>${esc(x.titre)}</h3><span class="link">Lire ${I.arrow}</span></div></a>`).join('')}</div></div></section>${cta()}`
  });
}

// ---------- Qui sommes-nous ----------
add('/a-propos/', {
  title: 'Qui sommes-nous — CRM Maçonnerie Générale, Quissac',
  desc: 'CRM Maçonnerie Générale, entreprise de maçonnerie fondée à Quissac par Cyril Rives : notre façon de travailler, nos chantiers, nos engagements.',
  schema: [crumbsLd([['Accueil', '/'], ['Qui sommes-nous', '/a-propos/']]), { '@context': 'https://schema.org', '@type': 'Person', name: S.dirigeant, jobTitle: 'Artisan maçon', worksFor: { '@id': S.url + '/#entreprise' }, workLocation: { '@type': 'Place', name: `${S.adresse.ville}, ${S.adresse.departement}` } }],
  body: pageHero({ kicker: 'Qui sommes-nous', h1: 'Une entreprise d’artisan, <em>à Quissac.</em>', lead: 'Nous préférons montrer notre travail plutôt que d’en parler. Alors nous vous le montrons.', crumbItems: [['Accueil', '/'], ['Qui sommes-nous', '/a-propos/']], img: '/assets/photos/mas-pierre.jpg', cap: ['Façade de mas en pierre', 'Rejointoiement à l\u2019ancienne'] }) + `
<section class="section"><div class="wrap intro">
  <div class="reveal"><span class="eyebrow">Notre métier</span><h2>Une maçonnerie complète.</h2>
    <figure class="portrait"><img src="/assets/img/cyril.jpg" alt="Cyril Rives, fondateur de CRM Maçonnerie Générale" width="700" height="788" loading="lazy"><figcaption><b>Cyril Rives</b>Fondateur, artisan maçon à ${esc(S.adresse.ville)}</figcaption></figure></div>
  <div class="txt reveal">
    <p>CRM Maçonnerie Générale a été fondée à ${esc(S.adresse.ville)} par Cyril Rives. Notre terrain, c'est la maçonnerie au sens large : couler un plancher béton, remplacer une poutre de sept mètres, refaire une toiture après un incendie, puis poser une faïence en chevrons au millimètre.</p>
    <p>Cette polyvalence, construite en plus de dix ans de métier, est rare. C'est ce qui fait la différence pour vous : un seul interlocuteur pour tout le chantier, et une entreprise qui garde la main sur le résultat, du gros œuvre aux finitions.</p>
    <p>CRM est une entreprise artisanale à taille humaine, inscrite à la Chambre de métiers et de l'artisanat. Celui qui vous répond au téléphone est celui qui réalise vos travaux. Pour la plomberie, l'électricité ou la menuiserie, nous travaillons avec un cercle d'artisans qualifiés que nous connaissons bien, et nous restons votre seul interlocuteur.</p>
    <p>Et il y a la piscine : le chantier que nous préférons. Dessiner un bassin pour un terrain, le construire, puis le voir se remplir, c'est ce qui nous plaît le plus dans ce métier. <a href="/metiers/piscines/">Voir nos piscines</a>.</p>
    <p class="notice">À compléter avec Cyril : son parcours, ses débuts dans le métier, l'année de création de CRM, ce qu'il préfère dans son travail. Quelques phrases dans ses mots suffisent.</p>
    <div class="sig"><img src="/assets/img/cyril-avatar.jpg" alt="Cyril Rives" width="96" height="96" loading="lazy"><span>Cyril Rives<small>Fondateur de CRM Maçonnerie Générale</small></span></div>
  </div>
</div></section>

<section class="section"><div class="wrap">
  <div class="head"><div><span class="eyebrow">Notre façon de travailler</span><h2>Ce qui se voit sur nos chantiers.</h2></div></div>
  <div class="proofs">${[
    ['/assets/photos/extension-ferraillage.jpg', 'Ferraillage d\'une dalle avant coulage', 'Nous montrons tout', "Nos chantiers sont filmés et publiés étape par étape : ferraillage, coulage, pose, finitions. Rien n'est caché sous l'enduit."],
    ['/assets/realisations/poutre-7m.jpg', 'Remplacement d\'une poutre de sept mètres', 'Nous traitons la cause', "Une poutre qui menace de céder après des années d'infiltration : nous ne masquons pas, nous remplaçons."],
    ['/assets/photos/piece-renovee.jpg', 'Pièce de vie entièrement rénovée', "Nous allons jusqu'au bout", "Une maison de village reprise du plancher aux joints de faïence, en passant par l'isolation et le placo."],
    ['/assets/photos/faience-chevrons.jpg', 'Faïence posée en chevrons', 'Nous soignons le détail', 'Chevrons, carreaux de ciment, génoises : les poses qui ne pardonnent rien sont celles que nous préférons.'],
  ].map(([src, alt, t, p]) => `<figure class="proof reveal"><div class="proof-ph">${pimg(src, '(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 25vw', `alt="${esc(alt)}" loading="lazy" width="600" height="450"`)}</div><figcaption><h3>${t}</h3><p>${p}</p></figcaption></figure>`).join('')}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="head"><div><span class="eyebrow">Carnet de chantier</span><h2>Nos chantiers, racontés sur le moment.</h2></div><a class="link" href="${S.facebook}" rel="noopener" target="_blank">Notre page Facebook ${I.arrow}</a></div>
  <div class="quotes">${REAL.filter(r => r.parole).slice(0, 4).map(r => `<figure class="quote has-ph reveal"><div class="quote-ph">${pimg(r.image, '160px', 'alt="" loading="lazy" width="160" height="160"')}</div><div><blockquote>« ${esc(r.parole)} »</blockquote><figcaption>${esc(r.titre)}${r.video ? ` · <a href="${r.video}" rel="noopener" target="_blank">voir la vidéo</a>` : ''}</figcaption></div></figure>`).join('')}</div>
</div></section>

<section class="section"><div class="wrap"><div class="head"><div><span class="eyebrow">Nos engagements</span><h2>Ce que vous pouvez attendre de nous.</h2></div></div>
  <div class="points g4 with-ic">
    <div class="point reveal"><span class="etape-ic">${ICS.user}</span><h3>Un seul interlocuteur</h3><p>Celui qui chiffre votre projet est celui qui le réalise, et qui coordonne nos artisans partenaires pour les autres corps de métier.</p></div>
    <div class="point reveal"><span class="etape-ic">${ICS.devis}</span><h3>Des devis clairs</h3><p>Poste par poste, sans ligne floue ni supplément surprise.</p></div>
    <div class="point reveal"><span class="etape-ic">${ICS.shield}</span><h3>Assuré et déclaré</h3><p>Assurance décennale et responsabilité civile professionnelle.</p></div>
    <div class="point reveal"><span class="etape-ic">${ICS.home}</span><h3>Le respect des lieux</h3><p>Abords protégés, chantier rangé, gravats évacués.</p></div>
  </div></div></section>${cta('Un chantier à nous <em>confier ?</em>')}`
});

// ---------- Contact ----------
const I_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const I_CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const STEPS = ['Votre projet', 'Où et quand', 'Les détails', 'Vos coordonnées'];
const HINTS = { 'renovation': ['Ouvrir un mur porteur', 'Reprise de plancher', 'Rénovation de voûte'], 'salles-de-bain': ["Douche à l'italienne", 'Pose de faïence', 'Salle de bain complète'], 'toitures-genoises': ['Tuiles à reprendre', 'Génoise abîmée', 'Fuite de toiture'], 'terrasses-exterieurs': ['Terrasse en pierre', 'Escalier extérieur', 'Dalle béton'], 'piscines': ['Piscine neuve', 'Margelles et plage', 'Pool-house'], 'construction-extension': ['Extension de maison', 'Garage', 'Dalle et fondations'], 'murs-clotures': ['Mur de clôture', 'Mur de soutènement', 'Piliers de portail'], 'enduits-facades': ['Enduit à la chaux', 'Enduit monocouche', 'Rejointoiement de pierres'] };
add('/contact/', {
  title: 'Contact et devis gratuit | CRM Maçonnerie Générale, Quissac',
  desc: 'Demandez un devis gratuit à CRM Maçonnerie Générale, maçon à Quissac : demande guidée en 4 étapes avec photos, téléphone, WhatsApp ou e-mail. Réponse sous 48 h.',
  schema: [crumbsLd([['Accueil', '/'], ['Contact', '/contact/']])],
  body: pageHero({ kicker: 'Contact & devis gratuit', h1: 'Parlons de <em>votre projet.</em>', lead: 'Quatre petites étapes, deux minutes, et nous vous rappelons sous 48 h pour venir voir sur place. Pressé ? Le téléphone reste le plus rapide.', crumbItems: [['Accueil', '/'], ['Contact', '/contact/']], btns: false, bg: { src: '/assets/hero/mas.jpg' },
    extra: `<div class="qc">
      <a class="qc-i" href="tel:${S.telephoneLien}"><span class="qc-ic">${I.phone}</span><span><small>Appeler</small><b>${esc(S.telephone)}</b></span></a>
      <a class="qc-i" href="${WA}" target="_blank" rel="noopener"><span class="qc-ic wa">${I.wa}</span><span><small>WhatsApp</small><b>Message et photos</b></span></a>
      <a class="qc-i" href="mailto:${esc(S.email)}"><span class="qc-ic">${I.mail}</span><span><small>E-mail</small><b>Nous écrire</b></span></a>
    </div>` })
    + `<section class="section devis-sec" id="demande"><div class="wrap devis-grid">
  <form class="wz" id="devis" data-mail="${esc(S.email)}" data-wa="${S.whatsapp}" data-tel="${S.telephoneLien}" data-tel-aff="${esc(S.telephone)}" data-lat="${BASE.lat}" data-lng="${BASE.lng}" data-r="${S.rayonKm}" novalidate>
    <div class="wz-head">
      <p class="wz-k">Demande de devis gratuit</p>
      <ol class="wz-prog">${STEPS.map((s, i) => `<li${i === 0 ? ' class="on"' : ''}><span>${i + 1}</span>${s}</li>`).join('')}</ol>
      <div class="wz-bar"><i></i></div>
    </div>

    <fieldset class="wz-step on" data-step="1">
      <legend class="wz-t">Quels travaux envisagez-vous ? <small>Plusieurs choix possibles</small></legend>
      <div class="wz-tiles">${METIERS.map(m => `<label class="wz-tile"><input type="checkbox" name="travaux" value="${esc(m.nom)}" data-slug="${m.slug}"><span class="wz-tile-in"><span class="wz-tic">${I[m.icone] || ''}</span><b>${esc(m.nom)}</b><i class="wz-ok">${I_OK}</i></span></label>`).join('')}
        <label class="wz-tile"><input type="checkbox" name="travaux" value="Autre" data-slug="autre"><span class="wz-tile-in"><span class="wz-tic">${I.doc}</span><b>Autre projet</b><i class="wz-ok">${I_OK}</i></span></label></div>
      <p class="wz-err" hidden>Choisissez au moins un type de travaux.</p>
    </fieldset>

    <fieldset class="wz-step" data-step="2">
      <legend class="wz-t">Où se trouve le chantier, et pour quand ?</legend>
      <div class="field"><label for="commune">Commune du chantier</label><input id="commune" name="commune" list="communes" autocomplete="address-level2" placeholder="Ex. : Sauve, Sommières, Anduze…" required><datalist id="communes">${COMMUNES.map(c => `<option value="${esc(c.nom)}">`).join('')}</datalist><p class="wz-zone" aria-live="polite"></p></div>
      <div class="field"><span class="flabel">Quand souhaitez-vous commencer ?</span><div class="wz-pills">${['Dès que possible', 'Dans les 3 mois', "Dans l'année", 'Je me renseigne'].map((d, i) => `<label><input type="radio" name="delai" value="${esc(d)}"${i === 0 ? ' checked' : ''}><span>${esc(d)}</span></label>`).join('')}</div></div>
      <p class="wz-err" hidden>Indiquez la commune du chantier.</p>
    </fieldset>

    <fieldset class="wz-step" data-step="3">
      <legend class="wz-t">Décrivez votre projet en quelques mots</legend>
      <div class="wz-hints" aria-label="Idées pour commencer"></div>
      <div class="field"><label for="message">Votre projet</label><textarea id="message" name="message" placeholder="Ex. : mur de clôture de 25 m de long, environ 1,60 m de haut, enduit gratté…" required></textarea></div>
      <div class="field"><span class="flabel">Des photos ? <small>Facultatif, mais très utile pour chiffrer (4 photos maximum)</small></span>
        <label class="wz-drop"><input type="file" accept="image/*" multiple><span>${I_CAM}<b>Ajouter des photos</b><small>Glissez-les ici ou cliquez</small></span></label>
        <div class="wz-thumbs"></div></div>
      <p class="wz-err" hidden>Décrivez votre projet en une phrase ou deux.</p>
    </fieldset>

    <fieldset class="wz-step" data-step="4">
      <legend class="wz-t">Comment vous recontacter ?</legend>
      <div class="row"><div class="field"><label for="nom">Nom</label><input id="nom" name="nom" autocomplete="name" required></div><div class="field"><label for="tel">Téléphone</label><input id="tel" name="tel" type="tel" autocomplete="tel" required></div></div>
      <div class="field"><label for="email">E-mail <small>(facultatif)</small></label><input id="email" name="email" type="email" autocomplete="email"></div>
      <div class="field"><span class="flabel">Le meilleur moment pour vous appeler</span><div class="wz-pills">${['Peu importe', 'Le matin', 'Le midi', 'En fin de journée'].map((d, i) => `<label><input type="radio" name="rappel" value="${esc(d)}"${i === 0 ? ' checked' : ''}><span>${esc(d)}</span></label>`).join('')}</div></div>
      <input class="hp" type="text" name="site_web" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="consent"><input type="checkbox" name="rgpd" required><span>J'accepte que mes informations soient utilisées pour me recontacter au sujet de ma demande. <a href="/confidentialite/">En savoir plus</a></span></label>
      <p class="wz-err" hidden>Indiquez votre nom, votre téléphone et cochez la case.</p>
    </fieldset>

    <div class="form-status" role="status" aria-live="polite"></div>
    <div class="wz-nav"><button class="btn btn-line wz-prev" type="button" hidden>← Retour</button><button class="btn btn-primary wz-next" type="button">Continuer ${I.arrow}</button><button class="btn btn-primary wz-send" type="submit">Envoyer ma demande</button></div>

    <div class="wz-done" hidden><span class="wz-done-ic">${I_OK}</span><h2>Merci<span class="wz-name"></span>, <em>c'est bien reçu.</em></h2><p class="lead">Nous vous rappelons sous 48 h pour convenir d'une visite sur place. Le devis est gratuit et sans engagement.</p><div class="btns"><a class="btn btn-primary" href="/realisations/">Voir nos réalisations</a><a class="btn btn-line" href="tel:${S.telephoneLien}">${I.phone} ${esc(S.telephone)}</a></div></div>
  </form>

  <aside class="devis-side">
    <div class="recap" aria-live="polite">
      <p class="recap-k">Votre demande</p>
      <dl><div><dt>Travaux</dt><dd data-r="travaux">—</dd></div><div><dt>Commune</dt><dd data-r="commune">—</dd></div><div><dt>Délai</dt><dd data-r="delai">Dès que possible</dd></div><div><dt>Photos</dt><dd data-r="photos">Aucune</dd></div></dl>
    </div>
    <div class="next">
      <p class="recap-k">Et ensuite ?</p>
      <ol><li><b>On vous rappelle</b><span>Sous 48 h, au moment qui vous arrange.</span></li><li><b>On vient voir</b><span>Visite gratuite sur place, pour mesurer et comprendre le projet.</span></li><li><b>Vous recevez le devis</b><span>Détaillé, poste par poste, sans engagement.</span></li><li><b>On planifie</b><span>Une date de début, et un seul interlocuteur jusqu'au bout.</span></li></ol>
    </div>
    <ul class="assure"><li>${I.doc}Devis gratuit et détaillé</li><li>${I.medal}Artisan, ${esc(S.chiffres && S.chiffres.annees ? S.chiffres.annees : 'plus de 10 ans')} de métier</li><li>${I.pin}${S.rayonKm} km autour de ${esc(S.adresse.ville)}</li><li>${I.clock}${esc(S.horaires)}</li></ul>
  </aside>
</div></section>

<section class="section faq-c"><div class="wrap split" style="align-items:start">
  <div><span class="eyebrow">Questions fréquentes</span><h2>Avant de <em>nous écrire.</em></h2><p class="lead" style="margin-top:20px">Une autre question ? Appelez-nous au <a href="tel:${S.telephoneLien}">${esc(S.telephone)}</a>, ou écrivez-nous sur <a href="${WA}" target="_blank" rel="noopener">WhatsApp</a>.</p></div>
  <div class="faq">
    <details><summary>Le devis est-il vraiment gratuit ?</summary><p>Oui. La visite sur place et le devis sont gratuits et sans engagement.</p></details>
    <details><summary>Faut-il des plans pour demander un devis ?</summary><p>Non. Une description et quelques photos suffisent pour une première approche. Nous venons ensuite voir sur place pour mesurer et chiffrer précisément.</p></details>
    <details><summary>Venez-vous jusque chez moi ?</summary><p>Nous intervenons dans un rayon de ${S.rayonKm} km autour de ${esc(S.adresse.ville)}, de Nîmes à Alès et de Sommières à Ganges. <a href="/zone-intervention/">Vérifiez votre commune</a>.</p></details>
    <details><summary>Et pour la plomberie ou l'électricité ?</summary><p>Nous les confions à des artisans qualifiés de notre cercle de partenaires, et nous restons votre seul interlocuteur pour tout le chantier.</p></details>
  </div>
</div></section>`
});

if (AVIS_URL) add('/avis/', {
  title: 'Laisser un avis | CRM Maçonnerie Générale', desc: 'Laissez un avis Google sur CRM Maçonnerie Générale.', noindex: true,
  body: `<section class="section avis-qr"><div class="wrap" style="text-align:center">
  <img src="/assets/img/logo.svg" alt="CRM — Cyril Rives Maçonnerie, maçonnerie générale" width="240" height="126">
  <h1 style="margin:30px 0 10px">Merci pour <em>votre confiance.</em></h1>
  <p class="lead" style="margin:0 auto 30px">Votre avis compte : il aide d'autres familles à nous trouver. Scannez le code ou cliquez ci-dessous.</p>
  ${existsSync(join(ROOT, 'src/assets/img/qr-avis.svg')) ? '<img class="qr" src="/assets/img/qr-avis.svg" alt="QR code pour laisser un avis Google" width="260" height="260">' : ''}
  <p style="margin-top:28px"><a class="btn btn-primary" href="${AVIS_URL}" rel="noopener" target="_blank">Laisser un avis Google</a></p>
</div></section>`
});

// ---------- Légal ----------
const L = S.legal;
add('/mentions-legales/', {
  title: 'Mentions légales | CRM Maçonnerie Générale', desc: 'Mentions légales du site crm-maconnerie.fr.',
  body: pageHero({ kicker: 'Informations légales', h1: 'Mentions légales', btns: false }) + `
<section class="section"><div class="wrap legal">
  <h2>Éditeur du site</h2><p>${esc(S.nom)} — ${esc(L.formeJuridique)}${L.capital ? ', ' + esc(L.capital) : ''}<br>Dirigeant et directeur de la publication : ${esc(S.dirigeant)}<br>Adresse : ${esc(S.adresse.rue)}, ${esc(S.adresse.codePostal)} ${esc(S.adresse.ville)}<br>${esc(L.rcsOuRm)} — SIREN ${esc(L.siren)}${L.siret && !L.siret.startsWith('[') ? ' — SIRET ' + esc(L.siret) : ''}<br>TVA : ${esc(L.tva)}<br>Téléphone : ${esc(S.telephone)} — E-mail : ${esc(S.email)}</p>
  <h2>Assurance professionnelle</h2><p>${esc(L.assuranceDecennale)}</p>
  <h2>Hébergement</h2><p>${esc(S.hebergeur)}</p>
  <h2>Conception et réalisation</h2><p>${esc(S.webmaster.nom)} — <a href="${S.webmaster.url}">${S.webmaster.url.replace('https://', '')}</a></p>
  <h2>Propriété intellectuelle</h2><p>Les textes, les photographies de chantier et le logo de ce site sont la propriété de ${esc(S.nom)}. Toute reproduction sans autorisation est interdite.</p>
  <h2>Crédits photos des communes</h2><p>Les photos des pages consacrées aux communes proviennent de Wikimedia Commons, sous licence libre. Elles ont été recadrées et assombries pour la mise en page ; les versions modifiées restent sous la même licence.</p><ul>${COMMUNES.filter(c => c.photo).map(c => `<li>${esc(c.nom)} — ${credit(c.photo)}</li>`).join('')}</ul>
  <h2>Médiation de la consommation</h2><p>Conformément au Code de la consommation, le client peut recourir gratuitement à un médiateur de la consommation : ${esc(L.mediateur)}.</p>
</div></section>`
});
add('/confidentialite/', {
  title: 'Politique de confidentialité | CRM Maçonnerie Générale', desc: 'Comment CRM Maçonnerie Générale traite vos données personnelles.',
  body: pageHero({ kicker: 'Vos données', h1: 'Politique de confidentialité', btns: false }) + `
<section class="section"><div class="wrap legal">
  <h2>Responsable du traitement</h2><p>${esc(S.nom)}, ${esc(S.dirigeant)} — ${esc(S.email)}</p>
  <h2>Données collectées</h2><p>Via le formulaire de devis : nom, téléphone, e-mail (facultatif), commune et description du projet. Ces données servent uniquement à vous recontacter et à établir un devis.</p>
  <h2>Base légale et durée</h2><p>Le traitement repose sur votre consentement et sur les mesures précontractuelles prises à votre demande. Les demandes sans suite sont supprimées au bout de 3 ans après le dernier contact ; les données des clients sont conservées le temps de la relation commerciale et des obligations légales.</p>
  <h2>Destinataires</h2><p>Vos données ne sont ni vendues ni cédées. Elles sont transmises par e-mail via un prestataire d'envoi technique, puis conservées par ${esc(S.nom)}.</p>
  <h2>Cookies et mesure d'audience</h2><p>Ce site ne dépose aucun cookie publicitaire. La mesure d'audience (Cloudflare Web Analytics) ne dépose pas de cookie et ne permet pas de vous identifier. Les cartes sont fournies par OpenStreetMap.</p>
  <h2>Vos droits</h2><p>Vous pouvez accéder à vos données, les rectifier, les supprimer ou vous opposer à leur traitement en écrivant à ${esc(S.email)}. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
</div></section>`
});
add('/404.html', {
  title: 'Page introuvable | CRM Maçonnerie', desc: 'Cette page n’existe pas ou plus.', noindex: true,
  body: pageHero({ kicker: 'Erreur 404', h1: 'Ce mur-là <em>n’existe pas encore.</em>', lead: 'La page demandée est introuvable.', btns: false }) + `<section class="section"><div class="wrap btns"><a class="btn btn-primary" href="/">Retour à l'accueil</a><a class="btn btn-line" href="/contact/">Contact</a></div></section>`
});


// ---------- Écriture ----------
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'src'), OUT, { recursive: true });
for (const p of pages) {
  const file = p.path.endsWith('.html') ? join(OUT, p.path) : join(OUT, p.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, layout(p));
}
const indexed = pages.filter(p => !p.noindex && !p.path.endsWith('.html'));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map(p => `  <url><loc>${S.url}${p.path}</loc><lastmod>${BUILD_DATE}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), INDEX ? `User-agent: *\nAllow: /\n\nSitemap: ${S.url}/sitemap.xml\n` : `User-agent: *\nAllow: /\n`);
writeFileSync(join(OUT, '_redirects'), '/journal-de-chantier/ /realisations/#en-direct 301\n/journal-de-chantier /realisations/#en-direct 301\n');
writeFileSync(join(OUT, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n/assets/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/*\n  Cache-Control: public, max-age=86400\n`);
console.log(`✓ ${pages.length} pages générées dans dist/ (${indexed.length} dans le sitemap) — indexation ${INDEX ? 'ACTIVÉE' : 'bloquée (INDEXATION≠on)'}`);

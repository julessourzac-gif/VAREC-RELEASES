// Vérifie le recalage des liens de téléchargement sur des données de releases
// identiques à celles que renvoie l'API GitHub aujourd'hui (v1.5.37 et v1.5.36
// sans aucun asset, macOS servi par 1.5.35, Windows/Linux par 1.5.28).
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const DL = 'https://github.com/julessourzac-gif/VAREC-RELEASES/releases/download';

const RELEASES = [
  { tag_name: 'v1.5.37', draft: false, published_at: '2026-08-05T22:11:28Z', assets: [] },
  { tag_name: 'v1.5.36', draft: false, published_at: '2026-08-02T07:08:17Z', assets: [] },
  { tag_name: 'v1.5.35', draft: false, published_at: '2026-07-31T09:18:12Z', assets: [
    { name: 'VAREC-1.5.35-arm64.dmg', size: 98924606, browser_download_url: `${DL}/v1.5.35/VAREC-1.5.35-arm64.dmg` },
    { name: 'VAREC-1.5.35.dmg',       size: 106445090, browser_download_url: `${DL}/v1.5.35/VAREC-1.5.35.dmg` },
  ]},
  { tag_name: 'v1.5.28', draft: false, published_at: '2026-07-27T09:27:36Z', assets: [
    { name: 'VAREC-1.5.28-arm64.dmg',  size: 98964752, browser_download_url: `${DL}/v1.5.28/VAREC-1.5.28-arm64.dmg` },
    { name: 'VAREC-1.5.28.AppImage',   size: 113095006, browser_download_url: `${DL}/v1.5.28/VAREC-1.5.28.AppImage` },
    { name: 'VAREC-1.5.28.dmg',        size: 106410342, browser_download_url: `${DL}/v1.5.28/VAREC-1.5.28.dmg` },
    { name: 'VAREC.Setup.1.5.28.exe',  size: 84812867, browser_download_url: `${DL}/v1.5.28/VAREC.Setup.1.5.28.exe` },
    { name: 'varec_1.5.28_amd64.deb',  size: 77848944, browser_download_url: `${DL}/v1.5.28/varec_1.5.28_amd64.deb` },
    // Les .blockmap accompagnent les binaires et ne doivent jamais être servis.
    { name: 'VAREC-1.5.28.dmg.blockmap', size: 112603, browser_download_url: `${DL}/v1.5.28/VAREC-1.5.28.dmg.blockmap` },
  ]},
];

let failures = 0;
function check(label, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        attendu: ${expected}\n        obtenu : ${actual}`);
}

// Les deux accueils sont des jumelles structurelles : mêmes id, mêmes data-*,
// mêmes ancres. Seuls changent la langue du document et le libellé du bandeau,
// que script.js lit dans data-v-label — c'est exactement ce que ce test couvre.
const LOCALES = [
  { page: 'index.html',    url: 'https://varec.bernik.io/',    banner: 'Dernière version : v1.5.35 · 31 juillet 2026' },
  { page: 'en/index.html', url: 'https://varec.bernik.io/en/', banner: 'Latest version: v1.5.35 · 31 July 2026' },
];

async function run(fetchImpl, scenario, locale) {
  console.log(`\n── ${scenario} ──`);
  const html = fs.readFileSync(path.join(ROOT, locale.page), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: locale.url });
  const { window } = dom;
  window.fetch = fetchImpl;
  window.requestAnimationFrame = () => 0;
  // Non implémenté par jsdom, utilisé par le menu burger.
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.eval(fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8'));
  // Laisse les promesses du recalage se résoudre.
  await new Promise((r) => setTimeout(r, 50));
  return window.document;
}

async function scenarios(locale) {
  console.log(`\n════ ${locale.page} ════`);

  // ── Cas nominal : l'API répond ──
  const okFetch = async () => ({ ok: true, status: 200, json: async () => RELEASES });
  let doc = await run(okFetch, 'API disponible', locale);

  const href = (arch) => doc.querySelector(`[data-arch="${arch}"]`).getAttribute('href');
  const sub = (arch) => doc.querySelector(`[data-arch="${arch}"] .btn-download-sub`).textContent;

  check('arm64 → dernier DMG arm64 réel (1.5.35, pas la 1.5.37 vide)',
    href('arm64'), `${DL}/v1.5.35/VAREC-1.5.35-arm64.dmg`);
  check('intel → DMG Intel 1.5.35 (et non le -arm64)',
    href('intel'), `${DL}/v1.5.35/VAREC-1.5.35.dmg`);
  // Windows et Linux ne sont plus proposés : leurs derniers binaires étaient
  // des versions gratuites d'avant la 2.0. Même si une release porte encore un
  // .exe ou un AppImage, la page ne doit offrir aucun bouton pour eux.
  check('aucun bouton Windows', doc.querySelector('[data-arch="win"]'), null);
  check('aucun bouton Linux', doc.querySelector('[data-arch="linux"]'), null);
  check('aucun lien vers un .exe ou un AppImage',
    doc.querySelectorAll('a[href$=".exe"], a[href$=".AppImage"]').length, 0);

  check('sous-titre arm64 porte sa version et sa taille réelle',
    sub('arm64'), 'macOS · arm64 · v1.5.35 · 94 MB');

  check('CTA de nav recalé sur la dernière version téléchargeable',
    doc.querySelector('.nav-cta').textContent.trim().replace(/\s+/g, ' '), '↓ v1.5.35');
  // Le libellé ET la date suivent la langue de la page : c'est le seul point
  // où les deux accueils divergent, et celui qui casserait si script.js
  // réintroduisait une chaîne française en dur.
  check('bandeau version recalé (libellé + tag + date de la locale)',
    doc.querySelector('.v-info').textContent.trim().replace(/\s+/g, ' '),
    locale.banner);
  check('pastille .v-dot préservée',
    !!doc.querySelector('.v-info .v-dot'), true);

  // ── Repli : l'API échoue (hors ligne, quota 403) ──
  // L'invariant est que le repli reste EXACTEMENT ce que porte le HTML, quelle
  // que soit la version qui y figure : update-version la fait bouger à chaque
  // release, un attendu codé en dur casserait ce test à chaque bump.
  const raw = new JSDOM(fs.readFileSync(path.join(ROOT, locale.page), 'utf8')).window.document;
  const rawHref = (arch) => raw.querySelector(`[data-arch="${arch}"]`).getAttribute('href');
  const rawCta = raw.querySelector('.nav-cta').textContent.trim().replace(/\s+/g, ' ');

  const koFetch = async () => ({ ok: false, status: 403, json: async () => ({}) });
  doc = await run(koFetch, 'API indisponible (403) → repli statique', locale);

  check('arm64 conserve le href statique du HTML', href('arm64'), rawHref('arm64'));
  check('intel conserve le href statique du HTML', href('intel'), rawHref('intel'));
  check('CTA de nav intact',
    doc.querySelector('.nav-cta').textContent.trim().replace(/\s+/g, ' '), rawCta);

  // Le repli doit être cohérent avec lui-même : c'est précisément l'invariant
  // qui a été violé en production (bandeau v1.5.38, liens v1.5.35).
  const tagOf = (s) => (s.match(/v\d[\d.]*\d/) || [''])[0];
  check('repli statique cohérent : CTA et lien macOS sur la même version',
    tagOf(rawCta), tagOf(rawHref('arm64')));

  // ── Assets déposés APRÈS la publication de la release ──
  // GitHub ne rejoue pas l'évènement `release: published` quand on ajoute un
  // binaire à une release déjà publiée : un pipeline qui ne réagit qu'à cet
  // évènement fige les liens pour toujours. La résolution au chargement, elle,
  // voit le nouvel asset sans qu'aucun workflow n'ait à être relancé.
  const LATE = JSON.parse(JSON.stringify(RELEASES));
  LATE[0].assets = [
    { name: 'VAREC-1.5.37-arm64.dmg', size: 98986125, browser_download_url: `${DL}/v1.5.37/VAREC-1.5.37-arm64.dmg` },
    { name: 'VAREC-1.5.37.dmg',       size: 106505880, browser_download_url: `${DL}/v1.5.37/VAREC-1.5.37.dmg` },
  ];
  const lateFetch = async () => ({ ok: true, status: 200, json: async () => LATE });
  doc = await run(lateFetch, 'DMG ajoutés après publication → repris sans relancer de workflow', locale);

  check('arm64 suit la release fraîchement pourvue',
    href('arm64'), `${DL}/v1.5.37/VAREC-1.5.37-arm64.dmg`);
  check('intel suit la release fraîchement pourvue',
    href('intel'), `${DL}/v1.5.37/VAREC-1.5.37.dmg`);
  check('CTA de nav suit la version désormais servable',
    doc.querySelector('.nav-cta').textContent.trim().replace(/\s+/g, ' '), '↓ v1.5.37');

  // ── Bêtas ──
  // Une pré-version ne doit jamais prendre la place de la stable (boutons,
  // CTA, bandeau) ; la plus avancée s'affiche dans son propre bloc, et
  // seulement si elle dépasse la stable.
  const betaBox = () => doc.getElementById('betaDownload');
  const betaHref = (arch) => doc.querySelector(`[data-beta-arch="${arch}"]`).getAttribute('href');
  const beta = (tag, date, prerelease) => {
    const v = tag.slice(1);
    return { tag_name: tag, draft: false, prerelease, published_at: date, assets: [
      { name: `VAREC-${v}-arm64.dmg`, size: 98986125, browser_download_url: `${DL}/${tag}/VAREC-${v}-arm64.dmg` },
      { name: `VAREC-${v}.dmg`,       size: 106505880, browser_download_url: `${DL}/${tag}/VAREC-${v}.dmg` },
      { name: `VAREC-${v}.dmg.blockmap`, size: 1126, browser_download_url: `${DL}/${tag}/VAREC-${v}.dmg.blockmap` },
    ]};
  };

  doc = await run(okFetch, 'aucune bêta publiée', locale);
  check('sans bêta : bloc bêta caché', betaBox().hidden, true);

  const WITH_BETA = [
    beta('v1.6.0-beta.10', '2026-08-09T10:00:00Z', true),
    beta('v1.6.0-beta.2',  '2026-08-08T10:00:00Z', true),
  ].concat(RELEASES);
  doc = await run(async () => ({ ok: true, status: 200, json: async () => WITH_BETA }),
    'bêta plus récente que la stable', locale);
  check('avec bêta : arm64 reste sur la stable', href('arm64'), `${DL}/v1.5.35/VAREC-1.5.35-arm64.dmg`);
  check('avec bêta : intel reste sur la stable', href('intel'), `${DL}/v1.5.35/VAREC-1.5.35.dmg`);
  check('avec bêta : CTA de nav reste sur la stable',
    doc.querySelector('.nav-cta').textContent.trim().replace(/\s+/g, ' '), '↓ v1.5.35');
  check('avec bêta : bandeau reste sur la stable',
    doc.querySelector('.v-info').textContent.trim().replace(/\s+/g, ' '), locale.banner);
  check('avec bêta : bloc bêta affiché', betaBox().hidden, false);
  check('bêta arm64 → la plus avancée (beta.10, pas beta.2)',
    betaHref('arm64'), `${DL}/v1.6.0-beta.10/VAREC-1.6.0-beta.10-arm64.dmg`);
  check('bêta intel → DMG Intel de la bêta (et non le -arm64 ni le .blockmap)',
    betaHref('intel'), `${DL}/v1.6.0-beta.10/VAREC-1.6.0-beta.10.dmg`);
  check('bêta : version et date de la locale',
    doc.querySelector('[data-beta-ver]').textContent,
    'v1.6.0-beta.10 · ' + (locale.page === 'index.html' ? '9 août 2026' : '9 August 2026'));
  check('bêta : sous-titre arm64 avec la taille réelle',
    doc.querySelector('[data-beta-arch="arm64"] .btn-download-sub').textContent, 'macOS · arm64 · 94 MB');

  // Bêta publiée sans le drapeau prerelease : le suffixe du tag suffit.
  const NO_FLAG = [beta('v1.6.0-beta.1', '2026-08-08T10:00:00Z', false)].concat(RELEASES);
  doc = await run(async () => ({ ok: true, status: 200, json: async () => NO_FLAG }),
    'bêta sans drapeau prerelease', locale);
  check('sans drapeau : arm64 reste sur la stable', href('arm64'), `${DL}/v1.5.35/VAREC-1.5.35-arm64.dmg`);
  check('sans drapeau : bloc bêta affiché', betaBox().hidden, false);

  // La stable est sortie : ses bêtas ne sont plus proposées.
  const SUPERSEDED = [
    { tag_name: 'v1.6.0', draft: false, prerelease: false, published_at: '2026-08-12T10:00:00Z',
      assets: beta('v1.6.0', '', false).assets },
    beta('v1.6.0-beta.2', '2026-08-08T10:00:00Z', true),
  ].concat(RELEASES);
  doc = await run(async () => ({ ok: true, status: 200, json: async () => SUPERSEDED }),
    'stable sortie après ses bêtas', locale);
  check('stable sortie : arm64 sur la 1.6.0', href('arm64'), `${DL}/v1.6.0/VAREC-1.6.0-arm64.dmg`);
  check('stable sortie : bloc bêta caché', betaBox().hidden, true);

  doc = await run(koFetch, 'API indisponible → pas de bloc bêta', locale);
  check('API indisponible : bloc bêta caché', betaBox().hidden, true);

}

(async () => {
  for (const locale of LOCALES) await scenarios(locale);

  console.log(failures === 0 ? '\n✓ tous les cas passent' : `\n✗ ${failures} échec(s)`);
  process.exit(failures === 0 ? 0 : 1);
})();

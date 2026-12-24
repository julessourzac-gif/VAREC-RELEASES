// ── Canvas preview désactivé ──
(function () {
  const canvas = document.getElementById('varecCanvas');
  if (!canvas) return;
  return; // désactivé
  const ctx = canvas.getContext('2d');

  let W, H, dpr;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const CH = 8;
  const LABELS = ['CH01','CH02','CH03','CH04','CH05','CH06','CH07','CH08'];
  // couleurs groupe issues de l'app
  const GC = ['#ff453a','#ff9f0a','#30d158','#5ac8fa','#0a84ff','#bf5af2','#ff6b81','#ffd60a'];
  const FREQS  = [0.9,1.5,2.2,0.6,1.9,3.2,0.8,1.3];
  const PHASES = [0,1.1,2.3,0.4,1.7,0.9,2.8,1.5];
  const AMPS   = [0.65,0.45,0.28,0.72,0.38,0.18,0.55,0.32];

  let t = 0;
  let tcH=1,tcM=23,tcS=14,tcF=0,tcAcc=0;
  let blinkOn=true,blinkN=0;
  const peaks = new Float32Array(CH);
  const peakHold = new Int32Array(CH);

  function pad2(n){return n<10?'0'+n:''+n;}
  function tcStr(){return pad2(tcH)+':'+pad2(tcM)+':'+pad2(tcS)+':'+pad2(tcF);}

  function drawVU(x,y,w,h,level,peakLevel){
    const SEGS=16, segH=(h-2)/SEGS;
    for(let i=0;i<SEGS;i++){
      const sy=y+h-(i+1)*segH-1, thr=i/SEGS;
      let col;
      if(thr>0.88) col='#ff453a';
      else if(thr>0.72) col='#ff9f0a';
      else col='#0a84ff';
      ctx.fillStyle=level>thr?col:'rgba(0,0,0,.35)';
      ctx.fillRect(x,sy,w,segH-1);
    }
    if(peakLevel>0.05){
      const py=(y+h-4)-peakLevel*(h-8);
      ctx.fillStyle=peakLevel>0.88?'#ff453a':(peakLevel>0.72?'#ff9f0a':'#5ac8fa');
      ctx.fillRect(x,py,w,2);
    }
  }

  function drawChannel(i,x,y,w,h){
    const amp=AMPS[i]*(h/2-4);
    const freq=FREQS[i], phase=PHASES[i], gc=GC[i];

    // background
    ctx.fillStyle=i%2===0?'rgba(44,44,46,.65)':'rgba(28,28,30,.65)';
    ctx.fillRect(x,y,w,h);

    // left color bar (groupe)
    ctx.fillStyle=gc;
    ctx.fillRect(x,y,3,h);

    // label
    ctx.fillStyle='rgba(200,200,220,.55)';
    ctx.font="bold 10px 'SF Mono',Menlo,monospace";
    ctx.fillText(LABELS[i],x+8,y+h/2+4);

    // waveform
    const wX=x+55, wW=Math.max(40,w-55-56), midY=y+h/2;
    ctx.beginPath();
    ctx.strokeStyle='rgba(90,200,250,.9)';
    ctx.lineWidth=1.3;
    ctx.shadowColor='#5ac8fa'; ctx.shadowBlur=5;
    for(let px=0;px<wW;px++){
      const tp=-(px/wW)*6*Math.PI+t*freq*2+phase;
      const v=Math.sin(tp)*0.7+Math.sin(tp*2.1)*0.2+Math.sin(tp*0.5)*0.1;
      const yy=midY+v*amp;
      if(px===0) ctx.moveTo(wX+px,yy); else ctx.lineTo(wX+px,yy);
    }
    ctx.stroke();
    ctx.shadowBlur=0;

    // level + peak
    const level=0.22+AMPS[i]*0.78*(0.6+0.4*Math.abs(Math.sin(t*freq*1.5)));
    if(level>peaks[i]){peaks[i]=level;peakHold[i]=55;}
    else if(peakHold[i]>0){peakHold[i]--;}
    else{peaks[i]=Math.max(0,peaks[i]-0.009);}

    drawVU(x+w-50,y+3,40,h-6,level,peaks[i]);
  }

  function draw(){
    ctx.clearRect(0,0,W,H);

    // grid
    ctx.strokeStyle='rgba(255,255,255,.06)'; ctx.lineWidth=1;
    for(let gx=0;gx<W;gx+=90){
      ctx.beginPath(); ctx.moveTo(gx+.5,0); ctx.lineTo(gx+.5,H); ctx.stroke();
    }

    const TOP=44, BOT=8;
    const chH=(H-TOP-BOT)/CH;
    for(let i=0;i<CH;i++) drawChannel(i,0,TOP+i*chH,W,chH);

    // toolbar
    ctx.fillStyle='rgba(20,20,22,.94)';
    ctx.fillRect(0,0,W,TOP);
    ctx.strokeStyle='rgba(255,255,255,.1)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(0,TOP+.5); ctx.lineTo(W,TOP+.5); ctx.stroke();

    // REC blink
    blinkN++; if(blinkN>=28){blinkOn=!blinkOn;blinkN=0;}
    ctx.shadowColor='#ff453a'; ctx.shadowBlur=blinkOn?16:0;
    ctx.fillStyle=blinkOn?'#ff453a':'rgba(255,69,58,.22)';
    ctx.beginPath(); ctx.arc(22,TOP/2,7,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur=0;
    ctx.fillStyle=blinkOn?'#ff453a':'rgba(255,69,58,.4)';
    ctx.font="bold 11px 'SF Mono',Menlo,monospace";
    ctx.fillText('REC',34,TOP/2+4);

    // TC
    const tcText=tcStr();
    ctx.font="bold 17px 'SF Mono',Menlo,monospace";
    const tcW=ctx.measureText(tcText).width;
    ctx.fillStyle='rgba(90,200,250,.08)';
    ctx.fillRect(W/2-tcW/2-12,7,tcW+24,28);
    ctx.strokeStyle='rgba(90,200,250,.22)'; ctx.lineWidth=1;
    ctx.strokeRect(W/2-tcW/2-12,7,tcW+24,28);
    ctx.fillStyle='#5ac8fa'; ctx.shadowColor='#5ac8fa'; ctx.shadowBlur=8;
    ctx.fillText(tcText,W/2-tcW/2,26);
    ctx.shadowBlur=0;

    // badges right
    ctx.fillStyle='rgba(255,255,255,.06)';
    ctx.fillRect(W-68,8,60,26);
    ctx.fillStyle='rgba(255,255,255,.5)';
    ctx.font="10px 'SF Mono',Menlo,monospace";
    ctx.fillText('48kHz·24',W-64,24);
    if(W>500){
      ctx.fillStyle='rgba(255,255,255,.06)';
      ctx.fillRect(W-136,8,62,26);
      ctx.fillStyle='rgba(255,255,255,.5)';
      ctx.fillText('8/512ch',W-132,24);
    }

    // TC advance
    tcAcc+=25/60;
    while(tcAcc>=1){tcAcc-=1;tcF++;if(tcF>=25){tcF=0;tcS++;}if(tcS>=60){tcS=0;tcM++;}if(tcM>=60){tcM=0;tcH++;}}

    t+=0.022;
    requestAnimationFrame(draw);
  }
  draw();
})();

// ── Animated VU bars in the CSS mockup ──
(function(){
  const fills = document.querySelectorAll('.m-vu-fill');
  if(!fills.length) return;
  const widths = [72,55,30,85,42,18,65,38];
  const freqs  = [0.9,1.4,2.1,0.7,1.8,3.0,1.1,1.6];
  const phases = [0,0.8,1.6,0.3,1.2,2.4,0.5,1.9];
  let t2=0;
  function tick(){
    fills.forEach((el,i)=>{
      const base=widths[i]/100;
      const v=base*(0.6+0.4*Math.abs(Math.sin(t2*freqs[i]+phases[i])));
      const pct=Math.round(v*100);
      el.style.width=pct+'%';
      el.classList.toggle('hot',pct>72);
      el.classList.toggle('clip',pct>88);
    });
    t2+=0.04;
    requestAnimationFrame(tick);
  }
  tick();
})();

// ── Hero : les fonctionnalités se succèdent sur une ligne ──
// Aucune transition : on bascule la visibilité d'un item à l'autre. Si
// l'utilisateur a demandé moins d'animations, on ne démarre rien et le CSS
// affiche à la place la liste complète (.hero-tags-static).
(function(){
  const rot=document.querySelector('.hero-rotator');
  if(!rot) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items=rot.querySelectorAll('.hero-rotator-item');
  if(items.length<2) return;
  let i=0;
  setInterval(function(){
    items[i].classList.remove('is-active');
    i=(i+1)%items.length;
    items[i].classList.add('is-active');
  },700);
})();


// ── Scène verrouillée (accueil) ──
// Portage du défilement section par section de bernik.io : molette, doigt et
// clavier font passer d'une boîte à l'autre, la page elle-même ne bouge pas.
// Le garde-fou essentiel est peutDefiler() : une section plus haute que
// l'écran défile d'abord jusqu'au bout, sinon son contenu devient
// inatteignable — la section des fonctionnalités est dans ce cas.
(function(){
  const scene = document.querySelector('.sidenav.locked .stage');
  if(!scene) return;
  const boxes = Array.prototype.slice.call(scene.children)
    .filter(function(el){ return el.matches('section, .box, .box-end'); });
  if(boxes.length < 2) return;
  const liens = Array.prototype.slice.call(document.querySelectorAll('.menu a[data-g]'));

  const hint = document.querySelector('.hint');
  const REDUIT = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GLISSE = window.matchMedia('(min-width: 901px)');   // au-delà, la scène est verrouillée
  const DUREE = 820;
  let cur = 0, lock = false, acc = 0;

  function doux(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2; }

  function activer(n){
    const id = boxes[n].id;
    boxes[n].classList.add('in');          // libère l'apparition du contenu
    liens.forEach(function(l){ l.classList.toggle('on', l.dataset.g === id); });
    if(hint) hint.classList.toggle('gone', n > 0);
    if(id) history.replaceState(null, '', '#' + id);
  }

  function aller(n, anim){
    n = Math.max(0, Math.min(boxes.length - 1, n));
    const depart = scene.scrollTop, arrivee = boxes[n].offsetTop;
    cur = n; activer(n);
    if(anim === false || REDUIT.matches || depart === arrivee){ scene.scrollTop = arrivee; return; }
    lock = true;
    const d = arrivee - depart, t0 = performance.now();
    requestAnimationFrame(function pas(t){
      const prog = Math.min(1, (t - t0) / DUREE);
      scene.scrollTop = depart + d * doux(prog);
      if(prog < 1) requestAnimationFrame(pas);
      else { lock = false; acc = 0; }
    });
  }
  function suivre(d){ if(!lock) aller(cur + d); }

  // Vrai tant que la boîte courante peut encore défiler dans la direction d.
  function peutDefiler(el, d){
    return el && el.scrollHeight > el.clientHeight + 1 &&
      (d > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0);
  }

  scene.addEventListener('wheel', function(e){
    if(!GLISSE.matches) return;                       // mobile : défilement natif
    if(peutDefiler(boxes[cur], e.deltaY)) return;
    e.preventDefault();
    if(lock) return;
    acc += e.deltaY;
    if(Math.abs(acc) > 40){ suivre(acc > 0 ? 1 : -1); acc = 0; }   // seuil : inertie des pavés tactiles
  }, {passive:false});

  let ty = null;
  scene.addEventListener('touchstart', function(e){ ty = e.touches[0].clientY; }, {passive:true});
  scene.addEventListener('touchend', function(e){
    if(!GLISSE.matches || ty === null || lock) return;
    const dy = e.changedTouches[0].clientY - ty; ty = null;
    if(Math.abs(dy) > 50) suivre(dy < 0 ? 1 : -1);
  }, {passive:true});

  addEventListener('keydown', function(e){
    const d = {ArrowDown:1, PageDown:1, ArrowUp:-1, PageUp:-1}[e.key];
    if(!d || !GLISSE.matches) return;
    if(e.target.closest('input, textarea, select')) return;
    if(peutDefiler(boxes[cur], d)) return;
    e.preventDefault();
    suivre(d);
  });

  // Les ancres du menu et du pied de page pilotent la scène plutôt que le
  // défilement natif, qui ne ferait rien dans une page verrouillée.
  //
  // Garde indispensable : sous 901px la scène repasse en position statique
  // et n'a plus aucun débordement à faire défiler. Sans ce retour anticipé,
  // le clic était annulé puis remplacé par une écriture dans un scrollTop
  // qui ne bouge pas — toutes les ancres du site devenaient inertes sur
  // téléphone. Les gestionnaires molette, toucher et clavier portaient déjà
  // cette garde ; celui-ci l'avait perdue.
  document.querySelectorAll('a[href^="#"]').forEach(function(a){
    a.addEventListener('click', function(e){
      if(!GLISSE.matches){                            // mobile : saut natif
        // Sauf si le lien nomme une cible plus précise (data-cible) : le
        // bouton « Acheter » du héros arrive sur le tableau et non sur le
        // titre de la section, sinon la case des CGV et le bouton d'achat
        // restent sous le bas de l'écran d'un téléphone.
        const cible = a.dataset.cible && document.getElementById(a.dataset.cible);
        if(cible){
          e.preventDefault(); cible.scrollIntoView();
          // Le contenu au-dessus bouge encore pendant le trajet (médias
          // différés, apparition des blocs) : on recale une fois à
          // l'arrivée, sauf si le visiteur est déjà reparti ailleurs.
          const recaler = function(){
            const ecart = cible.getBoundingClientRect().top - (parseFloat(getComputedStyle(cible).scrollMarginTop) || 0);
            if(Math.abs(ecart) > 4 && Math.abs(ecart) < 200) window.scrollBy(0, ecart);
          };
          if('onscrollend' in window) window.addEventListener('scrollend', function(){ setTimeout(recaler, 700); }, {once: true});
          else setTimeout(recaler, 1800);
        }
        return;
      }
      const k = boxes.findIndex(function(b){ return '#' + b.id === a.getAttribute('href'); });
      if(k > -1){ e.preventDefault(); if(!lock) aller(k); }
    });
  });

  // Sous 901px la scène redevient une page qui défile : on suit la section
  // visible par observation, et on rebranche à chaque changement de largeur.
  let io = null;
  function mode(){
    if(GLISSE.matches){
      if(io){ io.disconnect(); io = null; }
      aller(cur, false);
    } else if(!io && 'IntersectionObserver' in window){
      io = new IntersectionObserver(function(es){
        es.forEach(function(e){
          if(!e.isIntersecting) return;
          cur = boxes.indexOf(e.target); activer(cur);
        });
      }, {rootMargin: '-50% 0px -50% 0px'});
      boxes.forEach(function(b){ io.observe(b); });
    }
  }
  // Apparition : les cibles sont marquées ici et jamais dans le HTML, pour
  // que la page reste entièrement lisible si le script ne tourne pas. Le
  // décalage en cascade est porté par --d, comme sur bernik.io.
  boxes.forEach(function(b){
    const hote = b.querySelector('.hero-card') || b.querySelector('.container') || b;
    Array.prototype.slice.call(hote.children).forEach(function(el, i){
      el.classList.add('rv');
      el.style.setProperty('--d', i * 90 + 'ms');
    });
  });

  // L'ancre d'arrivée se lit AVANT tout appel à aller(), qui réécrit le hash
  // en passant par activer() — sinon on retomberait toujours sur la première
  // boîte, quelle que soit l'ancre demandée depuis Ressources ou Vidéos.
  const depart = boxes.findIndex(function(b){ return '#' + b.id === location.hash; });

  GLISSE.addEventListener('change', mode);
  mode();
  aller(depart > -1 ? depart : 0, false);
  if(hint) setTimeout(function(){ hint.classList.add('gone'); }, 7000);
})();


// ── FAQ dépliable ──
// Motif de dboite.pro : le bouton porte aria-expanded, le panneau qu'il
// commande porte hidden. Aucune règle CSS ne masque la réponse, elle reste
// donc dans le document pour les lecteurs d'écran et les moteurs. Plusieurs
// questions peuvent rester ouvertes.
(function(){
  const bascule = function(b){
    const ouvert = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!ouvert));
    const panneau = document.getElementById(b.getAttribute('aria-controls'));
    if(panneau) panneau.hidden = ouvert;
  };
  document.querySelectorAll('.faq-q').forEach(function(b){
    b.addEventListener('click', function(){ bascule(b); });
  });
})();


// ── Scroll reveal ──
(function(){
  const cards=document.querySelectorAll('.feature-block');
  if(!('IntersectionObserver' in window)){cards.forEach(c=>c.classList.add('visible'));return;}
  const obs=new IntersectionObserver((entries)=>{
    entries.forEach((e,i)=>{
      if(e.isIntersecting){
        setTimeout(()=>e.target.classList.add('visible'),i*70);
        obs.unobserve(e.target);
      }
    });
  },{threshold:.1,rootMargin:'0px 0px -30px 0px'});
  cards.forEach(c=>obs.observe(c));
})();


// ── Fond du bandeau au défilement ──
// Deux chromes, deux traitements.
//
// Barre horizontale : son fond se densifie au défilement, comme avant.
//
// Menu latéral : le bandeau est nu, comme chez bernik.io et dboite.pro. Il ne
// prend un fond que sur mobile et seulement une fois la page défilée — là,
// la scène n'est plus fixe et le contenu passerait derrière lui. Sur
// ordinateur la scène commence sous le bandeau : rien ne passe dessous, il
// reste nu en permanence.
(function(){
  const lateral = document.body.classList.contains('sidenav');
  const cible = lateral
    ? document.querySelector('header.top')
    : document.querySelector('body > nav:not(.menu)');
  if(!cible) return;

  const petit = window.matchMedia('(max-width: 900px)');
  function suivre(){
    if(lateral){
      cible.classList.toggle('posee', petit.matches && window.scrollY > 8);
    } else {
      cible.style.background = window.scrollY > 60
        ? 'rgba(12,17,22,.97)'
        : 'rgba(12,17,22,.88)';
    }
  }
  window.addEventListener('scroll', suivre, { passive: true });
  petit.addEventListener('change', suivre);
  suivre();
})();

// ── Mobile burger menu ──
(function(){
  // Deux chromes cohabitent : la barre horizontale, où le tiroir est le <nav>
  // lui-même, et le menu latéral, où c'est <body> qui porte l'état ouvert.
  const lateral = document.body.classList.contains('sidenav');
  const nav = lateral ? document.body : document.querySelector('body > nav');
  if (!nav) return;
  const burger = document.querySelector('.nav-burger');
  if (!burger) return;

  function close() {
    nav.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function toggle() {
    const opened = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', opened ? 'true' : 'false');
    document.body.style.overflow = opened ? 'hidden' : '';
  }

  burger.addEventListener('click', function(e){
    e.stopPropagation();
    toggle();
  });
  // Close when tapping a link
  nav.querySelectorAll('.nav-links a, .menu a').forEach(function(a){
    a.addEventListener('click', close);
  });
  // Close when tapping outside
  document.addEventListener('click', function(e){
    if (!nav.classList.contains('open')) return;
    const dedans = lateral
      ? e.target.closest('.top, .menu')
      : nav.contains(e.target);
    if (!dedans) close();
  });
  // Close on Escape
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') close();
  });
  // Close when crossing back to desktop width
  let lastIsMobile = window.matchMedia('(max-width: 768px)').matches;
  window.addEventListener('resize', function(){
    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    if (lastIsMobile && !isMobile) close();
    lastIsMobile = isMobile;
  });
})();

// ── Liens de téléchargement : recalage sur la dernière version publiée ──
//
// Les href du HTML sont un repli statique, pas la source de vérité : ils
// dérivent à chaque release (la page a servi 1.5.35 sous un bouton annoncé
// 1.5.37, et le lien Windows pointait sur un nom de fichier inexistant).
// Au chargement, on relit les releases et on recale chaque bouton.
//
// Chaque plateforme est résolue INDÉPENDAMMENT, sur la release la plus récente
// qui porte réellement SON binaire : une release publiée sans asset — ou ne
// portant que les DMG macOS — ne doit pas casser les autres plateformes.
//
// Les pré-versions (bêtas) ne comptent jamais pour ces boutons : ils servent la
// dernière version stable. La dernière bêta a son propre bloc (#betaDownload),
// affiché seulement si elle est plus récente que la stable.
(function () {
  var API = 'https://api.github.com/repos/julessourzac-gif/VAREC-RELEASES/releases?per_page=100';
  var CACHE_KEY = 'varec_releases_v2'; // v2 : le cache porte le drapeau `pre`
  var CACHE_TTL = 10 * 60 * 1000;

  // Ancrés sur $ : écarte les .blockmap qui accompagnent chaque binaire.
  var MATCHERS = {
    arm64: function (n) { return /-arm64\.dmg$/i.test(n); },
    // Tout DMG qui n'est pas l'arm64 : le nom d'une bêta porte un suffixe
    // (VAREC-2.2.0-beta.1.dmg), que [\d.]+ ne laissait pas passer.
    intel: function (n) { return /^VAREC-\d.*\.dmg$/i.test(n) && !/-arm64\.dmg$/i.test(n); },
    win:   function (n) { return /\.exe$/i.test(n); },
    linux: function (n) { return /\.AppImage$/i.test(n); }
  };

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      return (Date.now() - o.at < CACHE_TTL) ? o.data : null;
    } catch (_) { return null; }
  }

  function writeCache(data) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: data }));
    } catch (_) { /* quota ou navigation privée : le cache est optionnel */ }
  }

  function loadReleases() {
    var hit = readCache();
    if (hit) return Promise.resolve(hit);
    return fetch(API, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('GitHub ' + r.status);
        return r.json();
      })
      .then(function (all) {
        // La réponse brute pèse plusieurs centaines de Ko (corps des notes de
        // version) : on ne met en cache que ce qui sert aux boutons.
        var slim = all
          .filter(function (r) { return !r.draft; })
          .map(function (r) {
            return {
              tag: r.tag_name,
              // Le drapeau GitHub fait foi ; le suffixe du tag rattrape une
              // bêta publiée sans lui.
              pre: !!r.prerelease || /^v?\d+\.\d+\.\d+-/.test(r.tag_name || ''),
              published_at: r.published_at,
              assets: (r.assets || []).map(function (a) {
                return { name: a.name, url: a.browser_download_url, size: a.size };
              })
            };
          })
          .sort(function (a, b) {
            return new Date(b.published_at) - new Date(a.published_at);
          });
        writeCache(slim);
        return slim;
      });
  }

  function findFor(releases, match) {
    for (var i = 0; i < releases.length; i++) {
      var assets = releases[i].assets;
      for (var j = 0; j < assets.length; j++) {
        if (match(assets[j].name)) return { release: releases[i], asset: assets[j] };
      }
    }
    return null;
  }

  // Ordre semver réduit à ce qu'il faut ici : 2.2.0 > 2.2.0-beta.2 >
  // 2.2.0-beta.1 > 2.1.1. Les identifiants numériques se comparent en nombres.
  function parseVer(tag) {
    var m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(tag || '');
    if (!m) return null;
    return { n: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.') : null };
  }
  function verGt(a, b) {
    var x = parseVer(a), y = parseVer(b);
    if (!x || !y) return false;
    for (var i = 0; i < 3; i++) if (x.n[i] !== y.n[i]) return x.n[i] > y.n[i];
    if (!x.pre || !y.pre) return !x.pre && !!y.pre;
    for (var j = 0; j < Math.max(x.pre.length, y.pre.length); j++) {
      var p = x.pre[j], q = y.pre[j];
      if (p === undefined) return false;
      if (q === undefined) return true;
      if (p === q) continue;
      var pn = /^\d+$/.test(p), qn = /^\d+$/.test(q);
      if (pn && qn) return +p > +q;
      if (pn !== qn) return qn;
      return p > q;
    }
    return false;
  }

  function mb(bytes) { return Math.round(bytes / 1048576) + ' MB'; }

  // Le même script sert les pages FR (racine) et EN (/en/). La langue est lue
  // sur <html lang>, jamais devinée depuis le navigateur : l'URL demandée fait
  // foi. en-GB plutôt que en-US pour garder l'ordre jour-mois du français.
  function localeDate(iso) {
    var tag = document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR';
    try {
      return new Date(iso).toLocaleDateString(tag, {
        day: 'numeric', month: 'long', year: 'numeric'
      });
    } catch (_) { return ''; }
  }

  // Le CTA de nav et le bandeau version peuvent contenir d'autres nœuds (pastille,
  // badge) : on ne réécrit que le nœud texte, jamais l'innerHTML.
  function firstTextNode(el, re) {
    if (!el) return null;
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && re.test(n.nodeValue)) return n;
    }
    return null;
  }

  // Bloc « Version bêta » : la bêta la plus avancée qui porte un DMG, et
  // seulement si elle dépasse la dernière stable — une 2.2.0-beta.2 n'a plus
  // lieu d'être proposée une fois la 2.2.0 sortie. Sans bêta, le bloc reste
  // caché (attribut hidden du HTML).
  function applyBeta(betas, stableTag) {
    var box = document.getElementById('betaDownload');
    if (!box) return;
    var best = null;
    betas.forEach(function (r) {
      var hasDmg = r.assets.some(function (a) { return MATCHERS.arm64(a.name) || MATCHERS.intel(a.name); });
      if (!hasDmg) return;
      if (stableTag && !verGt(r.tag, stableTag)) return;
      if (!best || verGt(r.tag, best.tag)) best = r;
    });
    if (!best) { box.hidden = true; return; }

    ['arm64', 'intel'].forEach(function (arch) {
      var btn = box.querySelector('[data-beta-arch="' + arch + '"]');
      if (!btn) return;
      var asset = null;
      best.assets.forEach(function (a) { if (!asset && MATCHERS[arch](a.name)) asset = a; });
      btn.hidden = !asset;
      if (!asset) return;
      btn.href = asset.url;
      var sub = btn.querySelector('.btn-download-sub');
      if (sub) {
        var parts = sub.textContent.split('·').map(function (s) { return s.trim(); });
        sub.textContent = parts.slice(0, 2).concat([mb(asset.size)]).join(' · ');
      }
    });
    var ver = box.querySelector('[data-beta-ver]');
    if (ver) {
      var d = localeDate(best.published_at);
      ver.textContent = best.tag + (d ? ' · ' + d : '');
    }
    box.hidden = false;
  }

  function apply(all) {
    var newest = null;
    var releases = all.filter(function (r) { return !r.pre; });
    var betas = all.filter(function (r) { return r.pre; });

    Object.keys(MATCHERS).forEach(function (arch) {
      var hit = findFor(releases, MATCHERS[arch]);
      if (!hit) return;

      var btn = document.querySelector('.btn-download[data-arch="' + arch + '"]');
      if (btn) {
        btn.href = hit.asset.url;
        var sub = btn.querySelector('.btn-download-sub');
        if (sub) {
          // « macOS · arm64 · ~95 MB » → « macOS · arm64 · v1.5.35 · 95 MB ».
          // La version par bouton est nécessaire : les plateformes ne sont pas
          // toujours alignées sur la même release. Idempotent si rejoué.
          var parts = sub.textContent.split('·').map(function (s) { return s.trim(); });
          sub.textContent = parts.slice(0, 2)
            .concat([hit.release.tag, mb(hit.asset.size)])
            .join(' · ');
        }
      }

      if (!newest || new Date(hit.release.published_at) > new Date(newest.published_at)) {
        newest = hit.release;
      }
    });

    applyBeta(betas, newest && newest.tag);

    if (!newest) return; // aucune release téléchargeable : on garde le repli

    // CTA de nav, présent sur les quatre pages.
    var ctaText = firstTextNode(document.querySelector('.nav-cta'), /v\d/);
    if (ctaText) ctaText.nodeValue = ctaText.nodeValue.replace(/v\d[\d.]*\d/, newest.tag);

    // Bandeau « Dernière version : … », page d'accueil uniquement. Le libellé
    // vient du HTML (data-v-label) et non d'ici : il change avec la langue de
    // la page, alors que le repérage du nœud, lui, doit rester le même. .v-info
    // n'a qu'un seul nœud texte, après la pastille .v-dot.
    var vinfo = document.querySelector('.v-info');
    var infoText = firstTextNode(vinfo, /\S/);
    if (infoText) {
      var d = localeDate(newest.published_at);
      var label = vinfo.getAttribute('data-v-label') || 'Dernière version : ';
      infoText.nodeValue = label + newest.tag + (d ? ' · ' + d : '');
    }
  }

  if (typeof fetch !== 'function') return;
  loadReleases().then(apply).catch(function () {
    /* hors ligne, quota API atteint : les href statiques du HTML font foi */
  });
})();

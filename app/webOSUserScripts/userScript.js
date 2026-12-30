// Acadèmia.tv per TV LG (uso personale). webOS inietta questo file in ogni pagina aperta dall'app.
// Contiene: menu TV, navigazione con le frecce, modalità cinema con comandi propri, lezione successiva.
(function () {
  if (window.top !== window || window.__tv || !/(^|\.)academia\.tv$/.test(location.hostname)) return;
  window.__tv = true;

  /* ---------- stato e utilità ---------- */
  var API = 'https://api-app.academia.tv/v2';
  var LANG = (location.pathname.match(/^\/(it|en|es)\b/) || [0, 'it'])[1];
  var testate = null, lezione = null, corso = null, cur = null, visti = new WeakSet();
  function leggi(k, d) { try { var v = localStorage.getItem('tv_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function salva(k, v) { try { localStorage.setItem('tv_' + k, JSON.stringify(v)); } catch (e) {} }
  function sess(k, v) { try { if (v === undefined) return sessionStorage.getItem('tv_' + k); if (v === null) sessionStorage.removeItem('tv_' + k); else sessionStorage.setItem('tv_' + k, v); } catch (e) { return null; } }
  function el(tag, cls, testo, padre) { var e = document.createElement(tag); if (cls) e.className = cls; if (testo) e.textContent = testo; if (padre) padre.appendChild(e); return e; }
  function tempo(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2); }
  function parti() { var m = location.pathname.match(/^(.*\/([^/]+)\/lezioni\/)([^/]+)\/?$/); return m && { base: m[1], corso: m[2], slug: m[3] }; }

  /* ---------- dati: ascolta le risposte che il sito riceve già ---------- */
  var xo = XMLHttpRequest.prototype.open, xh = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__u = String(u); this.__h = {};
    if (this.__u.indexOf(API) === 0) this.addEventListener('load', function () {
      if (this.status === 200) testate = this.__h;       // solo in memoria, usate verso la stessa API
      if (/\/(lessons|courses|course-packages)\//.test(this.__u)) try { registra(JSON.parse(this.responseText).result); } catch (e) {}
    });
    return xo.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { if (this.__h) this.__h[k] = v; return xh.apply(this, arguments); };
  function api(path) {
    return new Promise(function (ok, ko) {
      var n = 0; (function prova() {
        if (!testate) return ++n > 40 ? ko(new Error('sessione non pronta')) : setTimeout(prova, 250);
        fetch(API + path, { headers: testate }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error(r.status)); }).then(function (j) { ok(j.result); }, ko);
      })();
    });
  }
  // Il sito usa formati diversi (MasterClass, Scuola...): qui diventano tutti {titolo, lezioni}.
  var corsi = [];
  function registra(r) {
    if (!r) return;
    var c = r.lessons ? r : r.course && r.course.lessons ? r.course : null, l = c && c.lessons, tit = c && c.title;
    if (!l && r.lesson) { l = [r.lesson]; if (r.lesson_next) l.push(r.lesson_next); tit = r.lesson.course && r.lesson.course.title; }
    l = (l || []).filter(function (x) { return x && x.slug && x.title; }).sort(function (a, b) { return a.lesson_num - b.lesson_num; });
    if (l.length) { corsi.push({ titolo: tit || '', lezioni: l }); if (corsi.length > 12) corsi.shift(); trova(); if (hudTitolo) aggiornaTitolo(); }
  }
  function trova() {
    var p = parti(), best = null;
    if (p) corsi.forEach(function (c) { if (c.lezioni.some(function (x) { return x.slug === p.slug; }) && (!best || c.lezioni.length >= best.lezioni.length)) best = c; });
    corso = best; lezione = best && best.lezioni.filter(function (x) { return x.slug === p.slug; })[0];
    return best;
  }
  function vicina(d) { return trova() ? corso.lezioni[corso.lezioni.indexOf(lezione) + d] || null : null; }
  function vai(url) { copri(); location.href = url; }
  function vaiLezione(l) { var p = parti(); if (l && p) { copri(); location.replace(p.base + l.slug); } }   // replace: Indietro torna al corso, non alla lezione prima

  /* ---------- interfaccia sovrapposta ---------- */
  var ui, box, hint, velo, menu, pannello, hud, hudTitolo, hudCorso, hudBarra, hudTempo, hudPlay, hudRiga, fine, toast, tHud, tToast;
  var CSS = [
    '#tvui,#tvui *{box-sizing:border-box;visibility:visible;font-family:Raleway,"LG Smart UI",sans-serif}',
    '#tvui button{font:600 26px Raleway,"LG Smart UI",sans-serif;color:#fff;background:#2b2f36;border:0;border-radius:12px;cursor:pointer}',
    '#tvbox{position:fixed;z-index:2147483646;pointer-events:none;border:5px solid #ffb400;border-radius:12px;box-shadow:0 0 0 3px #000;display:none}',
    '#tvhint{position:fixed;right:40px;bottom:40px;z-index:2147483000;padding:16px 28px;border-radius:40px!important;background:#111!important;display:none}',
    '#tvvelo{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483600;background:#0c0d0f;color:#fff;display:none;align-items:center;justify-content:center;font-size:34px}',
    '#tvmenu{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483200;background:#0f1114;color:#fff;display:none;padding:34px 70px;overflow-y:auto}',
    '#tvmenu h1{font-size:44px;margin:0 0 10px}#tvmenu h2{font-size:26px;margin:16px 0 6px;color:#c9ced6}',
    '.tvriga{display:flex;gap:22px;overflow-x:auto;padding:10px}.tvriga::-webkit-scrollbar,#tvmenu::-webkit-scrollbar,.tvlista::-webkit-scrollbar{display:none}',
    '#tvui .tvcard{flex:0 0 340px;padding:0;overflow:hidden;text-align:left;background:#1c1f24}',
    '.tvimg{height:180px;background:#2b2f36 center/cover;position:relative}.tvprog{position:absolute;left:0;bottom:0;height:8px;background:#ffb400}',
    '.tvtxt{padding:14px 16px;height:112px;overflow:hidden}.tvtxt b{display:block;font-size:23px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tvtxt span{display:block;font-size:19px;color:#aab1bb;margin-top:6px;max-height:48px;overflow:hidden}',
    '.tvgriglia{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;padding:10px}#tvui .tvgriglia button{height:96px;font-size:29px}',
    '#tvui .tvgriglia.tvpic button{height:76px;font-size:23px;background:#1c1f24}',
    '#tvhud{position:fixed;left:0;right:0;bottom:0;z-index:2147483100;padding:150px 70px 46px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.92) 45%);display:none}',
    '#tvhud b{display:block;font-size:40px}#tvhud .c{font-size:25px;color:#c9ced6;margin-top:6px}',
    '#tvpista{height:14px;border-radius:7px;background:rgba(255,255,255,.28);margin:24px 0 10px;cursor:pointer}#tvpista div{height:100%;width:0;border-radius:7px;background:#ffb400;pointer-events:none}',
    '#tvhud .t{font-size:23px;color:#dfe3e8}#tvcmd{display:flex;gap:16px;margin-top:20px}#tvui #tvcmd button{padding:16px 22px;font-size:24px;white-space:nowrap}',
    '#tvhud.solo #tvcmd{display:none}',
    '#tvpan{position:fixed;right:0;top:0;bottom:0;width:680px;z-index:2147483300;background:#14171b;color:#fff;display:none;padding:50px 40px;flex-direction:column}',
    '#tvpan h2{font-size:34px;margin:0 0 24px}.tvlista{overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:14px}#tvui .tvlista button{text-align:left;padding:20px 24px;font-size:25px;flex:none;line-height:1.3}#tvui .tvlista button.ora{background:#7a5600}',
    '#tvfine{position:fixed;right:70px;bottom:70px;width:640px;z-index:2147483250;background:#14171b;color:#fff;border-radius:20px;padding:34px;display:none;box-shadow:0 10px 60px #000}#tvfine p{font-size:23px;margin:0 0 8px;color:#c9ced6}#tvfine b{display:block;font-size:31px;margin-bottom:24px}#tvui #tvfine button{padding:16px 26px;margin-right:16px}',
    '#tvtoast{position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:2147483500;background:#111;color:#fff;font-size:27px;padding:18px 34px;border-radius:40px;display:none}',
    // cinema: il player riempie lo schermo, il resto della pagina è nascosto ma resta vivo
    'html.tvcin{overflow:hidden!important;background:#000!important}html.tvcin body{visibility:hidden!important;background:#000!important}',
    'html.tvcin .tvcat{transform:none!important;filter:none!important;contain:none!important;perspective:none!important;will-change:auto!important;overflow:visible!important}',
    'html.tvcin .video-js.tvplayer{visibility:visible!important;position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;border-radius:0!important;z-index:2147480000!important;background:#000!important}',
    'html.tvcin .video-js.tvplayer .vjs-control-bar,html.tvcin .video-js.tvplayer .vjs-big-play-button{display:none!important}'
  ].join('\n');

  function monta() {
    if (ui) { if (!ui.isConnected && document.documentElement) document.documentElement.appendChild(ui); return true; }
    if (!document.documentElement) return false;
    ui = el('div'); ui.id = 'tvui';
    el('style', '', CSS, ui);
    function id(tag, i, p) { var e = el(tag, '', '', p || ui); e.id = i; return e; }
    box = id('div', 'tvbox'); velo = id('div', 'tvvelo'); velo.textContent = 'Caricamento…';
    hint = id('button', 'tvhint'); hint.textContent = '🔇 Attiva audio';
    hint.onclick = function () { var v = videoPrincipale(); if (v) audioSi(v); aggiorna(); };
    menu = id('div', 'tvmenu'); pannello = id('div', 'tvpan'); fine = id('div', 'tvfine'); toast = id('div', 'tvtoast');
    hud = id('div', 'tvhud');
    hudTitolo = el('b', '', '', hud); hudCorso = el('div', 'c', '', hud);
    var pista = id('div', 'tvpista', hud); hudBarra = el('div', '', '', pista);
    pista.onclick = function (ev) { var v = lezVideo(), r = pista.getBoundingClientRect(); if (v && v.duration) { v.currentTime = v.duration * (ev.clientX - r.left) / r.width; mostraHud(); } };
    hudTempo = el('div', 't', '', hud); hudRiga = id('div', 'tvcmd', hud);
    function cmd(t, f) { var b = el('button', '', t, hudRiga); b.onclick = function () { f(); mostraHud(); }; return b; }
    hudPlay = cmd('Pausa', function () { var v = lezVideo(); if (v) alterna(v); });
    cmd('⏮ Precedente', function () { var l = vicina(-1); if (l) vaiLezione(l); else avviso('È la prima lezione'); });
    cmd('Successiva ⏭', function () { var l = vicina(1); if (l) vaiLezione(l); else avviso('È l’ultima lezione'); });
    cmd('Lezioni', pannelloLezioni);
    cmd('Sottotitoli', pannelloSottotitoli);
    cmd('Audio', pannelloAudio);
    cmd('Menu', function () { esciCinema(); apriMenu(); });
    document.documentElement.appendChild(ui);
    return true;
  }
  function avviso(t) { toast.textContent = t; toast.style.display = 'block'; clearTimeout(tToast); tToast = setTimeout(function () { toast.style.display = 'none'; }, 2500); }
  function copri() { if (monta()) velo.style.display = 'flex'; }
  function aperto(e) { return !!e && e.style.display !== 'none' && e.style.display !== ''; }

  /* ---------- inattività: un video in riproduzione impedisce alla TV di andare in standby ---------- */
  var FERMA_SFONDI = 2 * 60e3, ANCORA_LI = 60 * 60e3, tUso = 0;
  function uso() { var o = Date.now(); if (o - tUso > 1000) { tUso = o; sess('uso', String(o)); } }
  function inattivoDa() { return Date.now() - Number(sess('uso') || 0); }
  if (!sess('uso')) uso();
  ['keydown', 'mousemove', 'wheel', 'click'].forEach(function (n) { addEventListener(n, function (ev) { if (ev.isTrusted) uso(); }, { capture: true, passive: true }); });
  function fermaSfondi() {
    if (!aperto(menu) && inattivoDa() < FERMA_SFONDI) return;
    [].forEach.call(document.querySelectorAll('video'), function (v) { if (!v.paused && (aperto(menu) || decorativo(v))) v.pause(); });
  }
  document.addEventListener('playing', fermaSfondi, true);

  /* ---------- menu TV ---------- */
  function voce(padre, testo, f) { var b = el('button', '', testo, padre); b.onclick = f; return b; }
  function apriMenu() {
    monta(); menu.textContent = '';
    [].forEach.call(document.querySelectorAll('video'), function (v) { if (!decorativo(v)) v.pause(); });
    el('h1', '', 'Acadèmia.tv', menu);
    var tit = el('h2', '', 'Continua a guardare', menu), riga = el('div', 'tvriga', '', menu), att = el('div', '', 'Caricamento…', riga);
    el('h2', '', 'Esplora', menu);
    var g = el('div', 'tvgriglia', '', menu), L = '/' + LANG;
    [['Corsi MasterClass', '/corsi'], ['La scuola', '/scuola'], ['Ricette', '/ricette'], ['Cerca', '/cerca'],
     ['Tecniche', '/cerca/tecniche?p=1'], ['Benessere', '/benessere'], ['HoReCa', '/horeca'], ['I maestri', '/maestri']]
      .forEach(function (x) { voce(g, x[0], function () { vai(L + x[1]); }); });
    el('h2', '', 'Il tuo spazio', menu);
    var h = el('div', 'tvgriglia tvpic', '', menu);
    voce(h, 'I miei progressi', function () { vai(L + '/user/progress'); });
    voce(h, 'Ricette preferite', function () { vai(L + '/user/recipes'); });
    voce(h, 'Lista della spesa', function () { vai(L + '/user/shopping-list'); });
    voce(h, 'Percorsi', function () { vai(L + '/percorsi'); });
    var a = voce(h, '', function () { salva('auto', !leggi('auto', true)); testoAuto(); });
    function testoAuto() { a.textContent = 'Lezione dopo lezione: ' + (leggi('auto', true) ? 'sì' : 'no'); } testoAuto();
    voce(h, 'Pagina iniziale del sito', function () { if (/^\/(it|en|es)\/?$/.test(location.pathname)) chiudiMenu(); else vai(L); });
    voce(h, 'Chiudi menu', chiudiMenu);
    voce(h, 'Esci dall’app', function () { window.close(); });
    menu.style.display = 'block'; menu.scrollTop = 0;
    seleziona(g.firstChild);
    api('/user/lessons?p=1&c=20&s=desc').then(function (r) {
      att.remove(); var fatti = {}, basi = leggi('basi', {}), n = 0, primo = null;
      (r.lessons || []).forEach(function (l) {
        if (fatti[l.course_slug] || !l.can_watch) return;
        var base = basi[l.course_slug] || (l.course_type === 'standard' ? L + '/corsi/' + l.course_slug + '/lezioni/' : null);
        if (!base) return;
        fatti[l.course_slug] = 1; n++;
        var c = el('button', 'tvcard', '', riga), im = el('div', 'tvimg', '', c), t = el('div', 'tvtxt', '', c);
        var img = String(l.img_cover || '').replace(/\$(\{|%7B)variant(\}|%7D)/i, '548');
        if (/^https:\/\/[^"\\\s]+$/.test(img)) im.style.backgroundImage = 'url("' + img + '")';
        el('div', 'tvprog', '', im).style.width = Math.min(100, l.is_progress_completed ? 100 : 100 * (l.progress || 0) / (l.duration || 1)) + '%';
        el('b', '', l.course_title, t); el('span', '', l.lesson_num + '. ' + l.title, t);
        c.onclick = function () { sess('cinema', '1'); vai(base + l.slug); };
        primo = primo || c;
      });
      if (!n) { tit.remove(); riga.remove(); }
      if (primo && aperto(menu) && cur === g.firstChild) seleziona(primo); else disegna();
    }, function () { tit.remove(); riga.remove(); disegna(); });
  }
  function chiudiMenu() { menu.style.display = 'none'; cur = null; disegna(); }

  /* ---------- pannelli laterali del player ---------- */
  function apriPannello(titolo, voci) {
    pannello.textContent = ''; el('h2', '', titolo, pannello);
    var l = el('div', 'tvlista', '', pannello), sel = null;
    voci.forEach(function (v) { var b = voce(l, (v.ora ? '✓ ' : '') + v.t, function () { chiudiPannello(); v.f(); }); if (v.ora) { b.className = 'ora'; sel = b; } });
    if (!voci.length) voce(l, 'Nessuna opzione disponibile', chiudiPannello);
    pannello.style.display = 'flex';
    setTimeout(function () { seleziona(sel || l.firstChild); }, 0);
  }
  function chiudiPannello() { pannello.style.display = 'none'; cur = null; if (cinema()) { mostraHud(); seleziona(hudPlay); } }
  function player() { var p = lezPlayer(); return p && p.player; }
  function pannelloLezioni() {
    var p = parti(), l = trova() ? corso.lezioni : [];
    apriPannello(corso && corso.titolo || 'Lezioni', l.map(function (x) {
      return { t: x.lesson_num + '. ' + x.title + (x.duration ? '  (' + Math.round(x.duration / 60) + ' min)' : ''), ora: p && x.slug === p.slug, f: function () { if (!p || x.slug !== p.slug) vaiLezione(x); } };
    }));
  }
  function tracce() { var p = player(), t = p && p.textTracks ? p.textTracks() : [], o = []; for (var i = 0; i < t.length; i++) if (/subtitles|captions/.test(t[i].kind)) o.push(t[i]); return o; }
  function applicaSottotitoli(lingua) { tracce().forEach(function (t) { t.mode = lingua && t.language === lingua ? 'showing' : 'disabled'; }); }
  function pannelloSottotitoli() {
    var t = tracce(), att = t.filter(function (x) { return x.mode === 'showing'; })[0];
    apriPannello('Sottotitoli', !t.length ? [] : [{ t: 'Disattivati', ora: !att, f: function () { salva('sub', ''); applicaSottotitoli(''); } }].concat(t.map(function (x) {
      return { t: x.label || x.language, ora: x === att, f: function () { salva('sub', x.language); applicaSottotitoli(x.language); } };
    })));
  }
  function pannelloAudio() {
    var p = player(), t = p && p.audioTracks ? p.audioTracks() : [], o = [];
    for (var i = 0; i < t.length; i++) (function (x) { o.push({ t: x.label || x.language || 'Traccia', ora: x.enabled, f: function () { x.enabled = true; } }); })(t[i]);
    apriPannello('Lingua audio', o);
  }

  /* ---------- video e modalità cinema ---------- */
  function decorativo(v) { var p = v.closest('.video-js'); return p ? p.classList.contains('vjs-controls-disabled') : (v.loop && !v.controls); }
  function lezPlayer() {
    if (!parti()) return null;
    return [].filter.call(document.querySelectorAll('.video-js'), function (p) { var v = p.querySelector('video'); return v && !decorativo(v); })[0] || null;
  }
  function lezVideo() { var p = lezPlayer(); return p && p.querySelector('video'); }
  function cinema() { return document.documentElement.classList.contains('tvcin'); }
  function entraCinema() {
    var p = lezPlayer(); if (!p) return false;
    sess('cinema', '1');
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    if (!p.classList.contains('tvplayer')) p.classList.add('tvplayer');
    for (var e = p.parentElement; e && e !== document.documentElement; e = e.parentElement) if (!e.classList.contains('tvcat')) e.classList.add('tvcat');
    if (!cinema()) { document.documentElement.classList.add('tvcin'); cur = null; mostraHud(true); }
    velo.style.display = 'none';
    return true;
  }
  function spegniCinema() {
    document.documentElement.classList.remove('tvcin');
    [].forEach.call(document.querySelectorAll('.tvcat,.tvplayer'), function (e) { e.classList.remove('tvcat', 'tvplayer'); });
    if (hud) hud.style.display = 'none'; if (pannello) pannello.style.display = 'none'; if (fine) chiudiFine();
  }
  function esciCinema() { sess('cinema', null); spegniCinema(); cur = lezPlayer(); disegna(); }
  function aggiornaTitolo() {
    if (!trova()) return;
    var n = lezione.lesson_count || corso.lezioni.length;
    hudTitolo.textContent = lezione.title;
    hudCorso.textContent = (corso.titolo ? corso.titolo + ' · ' : '') + 'Lezione ' + lezione.lesson_num + (n > 2 ? ' di ' + n : '');
  }
  function aggiornaHud() {
    var v = lezVideo(); if (!v || !aperto(hud)) return;
    var d = v.duration || 0;
    hudBarra.style.width = (d ? 100 * v.currentTime / d : 0) + '%';
    hudTempo.textContent = tempo(v.currentTime) + ' / ' + tempo(d);
    hudPlay.textContent = v.paused ? '▶ Riprendi' : '⏸ Pausa';
  }
  function mostraHud(solo) {
    if (!cinema()) return;
    hud.className = solo ? 'solo' : ''; hud.style.display = 'block';
    aggiornaTitolo(); aggiornaHud();
    clearTimeout(tHud); tHud = setTimeout(nascondiHud, solo ? 2500 : 6000);
  }
  function nascondiHud() {
    var v = lezVideo();
    if (aperto(pannello) || (v && v.paused && !hud.classList.contains('solo') && !v.ended)) { tHud = setTimeout(nascondiHud, 3000); return; }
    hud.style.display = 'none'; if (cur && hud.contains(cur)) cur = null; disegna();
  }
  function hudComandi() { return aperto(hud) && !hud.classList.contains('solo'); }
  function audioSi(v) {
    v.muted = false; if (v.volume === 0) v.volume = 1;
    setTimeout(function () { if (v.paused && !v.ended) v.play().catch(function () { v.muted = true; v.play().catch(function () {}); }); }, 150);
  }
  function alterna(v) { if (v.paused) { v.muted = false; v.play().catch(function () {}); } else v.pause(); }
  var tTasto = 0, nTasto = 0;
  function sposta(v, segno) {                       // tenendo premuto accelera: 10, 30, 60 secondi
    var o = Date.now(); nTasto = o - tTasto < 350 ? nTasto + 1 : 0; tTasto = o;
    v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + segno * (nTasto > 14 ? 60 : nTasto > 5 ? 30 : 10)));
  }
  function videoPrincipale() {
    var best = null, area = 0;
    [].forEach.call(document.querySelectorAll('video'), function (v) {
      var r = v.getBoundingClientRect(), w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (w > 0 && h > 0 && w * h > area) { area = w * h; best = v; }
    });
    return best;
  }
  document.addEventListener('playing', function (ev) {
    var v = ev.target; if (v.tagName !== 'VIDEO') return;
    if (!decorativo(v)) chiudiFine();
    if (visti.has(v)) return; visti.add(v);
    if (decorativo(v)) return;
    if (v.muted || v.volume === 0) audioSi(v);
    if (v === lezVideo()) { var s = leggi('sub', null); if (s !== null) setTimeout(function () { applicaSottotitoli(s); }, 800); }
  }, true);

  /* ---------- fine lezione ---------- */
  var tFine;
  function chiudiFine() { clearInterval(tFine); if (fine) { if (cur && fine.contains(cur)) cur = null; fine.style.display = 'none'; } }
  document.addEventListener('ended', function (ev) {
    if (ev.target !== lezVideo() || !leggi('auto', true)) return;
    var l = vicina(1), p = parti(), n = 10, assente = inattivoDa() > ANCORA_LI; chiudiFine(); fine.textContent = '';
    var et = el('p', '', l ? '' : 'Hai finito il corso', fine); el('b', '', l ? l.lesson_num + '. ' + l.title : corso ? corso.titolo : '', fine);
    var ok = voce(fine, l ? (assente ? 'Continua' : 'Avvia ora') : 'Torna al corso', function () { chiudiFine(); if (l) vaiLezione(l); else { sess('cinema', null); vai(p.base.replace(/\/lezioni\/$/, '')); } });
    voce(fine, l ? 'Annulla' : 'Resta qui', function () { chiudiFine(); });
    fine.style.display = 'block'; hud.style.display = 'none'; seleziona(ok);
    if (!l) return;
    if (assente) { et.textContent = 'Stai ancora guardando? Prossima lezione:'; return; }
    function conta() { et.textContent = 'Prossima lezione tra ' + n + ' secondi'; if (n-- <= 0) { chiudiFine(); vaiLezione(l); } }
    conta(); tFine = setInterval(conta, 1000);
  }, true);

  /* ---------- navigazione con le frecce ---------- */
  var SEL = 'a[href],button,input:not([type=hidden]),textarea,select,[role=button],[role=tab],[role=menuitem],[tabindex]:not([tabindex="-1"]),.video-js';
  function testuale(e) { return !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/.test(e.type))); }
  function ePlayer(e) { return !!e && e.classList.contains('video-js'); }
  function visibile(e) {
    var r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || e.disabled) return false;
    var s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && s.pointerEvents !== 'none';
  }
  function ambito() {
    if (aperto(pannello)) return pannello;
    if (aperto(menu)) return menu;
    if (aperto(fine)) return fine;
    if (cinema()) return hudRiga;
    var d = [].filter.call(document.querySelectorAll('[role=dialog],[role=alertdialog],.MuiDrawer-root,.MuiDialog-root,.MuiPopover-root'), function (x) {
      return !x.closest('.video-js') && visibile(x) && x.querySelector('a[href],button,input,[role=menuitem],[tabindex="0"]');
    });
    return d.length ? d[d.length - 1] : document;
  }
  function schede(root) {
    return [].filter.call(root.querySelectorAll('div,li,article,img'), function (e) {
      var r = e.getBoundingClientRect();
      if (r.width < 60 || r.height < 40 || r.bottom < -innerHeight || r.top > innerHeight * 2.5) return false;
      if (getComputedStyle(e).cursor !== 'pointer' || (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer')) return false;
      return !e.closest(SEL) && !e.querySelector(SEL);
    });
  }
  function elenco(root) {
    if (ui.contains(root)) return [].filter.call(root.querySelectorAll('button'), visibile);
    var l = [].slice.call(root.querySelectorAll(SEL)).concat(schede(root)).filter(function (e) {
      if (ui.contains(e) || !visibile(e) || (!ePlayer(e) && e.closest('.video-js'))) return false;
      if (e.matches('a[href*="/paywall"]')) return false;                       // banner: solo col puntatore
      var r = e.getBoundingClientRect();
      if (ePlayer(e)) { var pv = e.querySelector('video'); if (!pv || decorativo(pv) || e.closest('a')) return false; }
      else if (r.width > innerWidth * 0.7 && r.height > innerHeight * 0.6) return false;
      if (r.right < 0 || r.left > innerWidth) return false;
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x > 0 && y > 0 && x < innerWidth && y < innerHeight) { var t = document.elementFromPoint(x, y); if (t && !ui.contains(t) && !e.contains(t) && !t.contains(e)) return false; }
      return true;
    });
    if (aperto(hint)) l.push(hint);
    return l;
  }
  function disegna() {
    if (!box) return;
    if (!cur || !cur.isConnected || !visibile(cur)) { box.style.display = 'none'; return; }
    var r = cur.getBoundingClientRect();
    box.style.display = 'block'; box.style.left = r.left - 7 + 'px'; box.style.top = r.top - 7 + 'px'; box.style.width = r.width + 14 + 'px'; box.style.height = r.height + 14 + 'px';
  }
  function seleziona(e) {
    cur = e; var r = e.getBoundingClientRect();
    if (e !== hint && !hud.contains(e) && (r.top < 120 || r.bottom > innerHeight - 80 || r.left < 60 || r.right > innerWidth - 60)) e.scrollIntoView({ block: 'center', inline: 'center' });
    disegna();
  }
  function muovi(dir) {
    var root = ambito(), l = elenco(root), mia = ui.contains(root);
    if (!cur || !cur.isConnected || l.indexOf(cur) < 0) {
      var vis = l.filter(function (e) { var r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
      if (parti() && !mia) { var pl = l.filter(ePlayer)[0]; if (pl) return seleziona(pl); }
      if (vis.length || l.length) return seleziona(vis[0] || l[0]);
      return scrollBy(0, dir === 'down' ? 400 : dir === 'up' ? -400 : 0);
    }
    var a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, best = null, bs = Infinity;
    l.forEach(function (e) {
      if (e === cur) return;
      var b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, main, side;
      if (dir === 'left' || dir === 'right') {
        main = dir === 'right' ? bx - ax : ax - bx; side = Math.max(0, b.top - a.bottom, a.top - b.bottom);
        if (side > 40) return; side += Math.abs(by - ay) * 0.3;
      } else { main = dir === 'down' ? by - ay : ay - by; side = Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(bx - ax) * 0.2; }
      if (main < 6) return;
      var s = main + side * 2 + (e === hint ? 700 : 0); if (s < bs) { bs = s; best = e; }
    });
    if (best && (mia || dir === 'left' || dir === 'right' || bs < innerHeight * 1.5)) seleziona(best);
    else if (!mia && (dir === 'up' || dir === 'down')) { scrollBy(0, dir === 'down' ? 400 : -400); setTimeout(disegna, 50); }
    else if (!mia && dir === 'left' && root === document) apriMenu();          // oltre il bordo sinistro: menu TV
  }

  /* ---------- tasti, rotella, puntatore ---------- */
  function indietro() {
    if (aperto(pannello)) return chiudiPannello();
    if (aperto(menu)) return /^\/(it|en|es)?\/?$/.test(location.pathname) ? window.close() : chiudiMenu();
    if (aperto(fine)) return chiudiFine();
    if (cinema()) { if (hudComandi()) { hud.style.display = 'none'; cur = null; return disegna(); } return esciCinema(); }
    if (document.fullscreenElement) return document.exitFullscreen();
    if (ambito() !== document) return (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    if (/^\/(it|en|es)?\/?$/.test(location.pathname)) return apriMenu();
    if (history.length > 1) history.back(); else apriMenu();
  }
  addEventListener('keydown', function (ev) {
    if (!monta()) return;
    var k = ev.keyCode, a = document.activeElement, v = lezVideo() || videoPrincipale(), fatto = true;
    var dir = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' }[k], libero = cinema() && !aperto(pannello) && !aperto(fine) && !aperto(menu);
    if (k === 27 && !ev.isTrusted) return;
    if (testuale(a) && k !== 38 && k !== 40 && k !== 461) return;
    if (dir) {
      if (testuale(a)) a.blur();
      if (libero && !hudComandi()) {
        if (v && (dir === 'left' || dir === 'right')) { sposta(v, dir === 'right' ? 1 : -1); mostraHud(true); }
        else { mostraHud(); seleziona(hudPlay); }
      } else if (libero) { mostraHud(); if (dir === 'up') { hud.style.display = 'none'; cur = null; disegna(); } else muovi(dir); }
      else muovi(dir);
    } else if (k === 13) {
      if (libero && !hudComandi()) { if (v) alterna(v); mostraHud(); seleziona(hudPlay); }
      else if (ePlayer(cur)) { entraCinema(); if (v && v.paused) alterna(v); }
      else if (cur && cur.isConnected) { if (testuale(cur)) cur.focus(); else cur.click(); setTimeout(disegna, 60); }
      else fatto = false;
    } else if (k === 415 || k === 19 || k === 10252 || k === 413) {
      if (v) { if (k === 415 ? v.paused : k === 10252 || !v.paused) alterna(v); mostraHud(true); }
    } else if (k === 417 || k === 412) { if (v) { v.currentTime += k === 417 ? 30 : -30; mostraHud(true); }
    } else if (k === 425 || k === 424 || k === 33 || k === 34) {               // traccia/canale: lezione successiva o precedente
      var l = parti() && vicina(k === 425 || k === 33 ? 1 : -1); if (l) vaiLezione(l); else fatto = false;
    } else if (k === 403) { if (aperto(menu)) chiudiMenu(); else { esciCinema(); apriMenu(); }
    } else if (k === 404) { if (v) { if (v.muted) audioSi(v); else v.muted = true; }
    } else if (k === 461) { if (testuale(a)) a.blur(); else indietro();
    } else fatto = false;
    if (fatto) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);

  addEventListener('click', function (ev) {
    var t = ev.target; if (!t.closest || (ui && ui.contains(t))) return;
    if (t.closest('.vjs-fullscreen-control') && lezPlayer() && lezPlayer().contains(t)) { ev.preventDefault(); ev.stopImmediatePropagation(); if (cinema()) esciCinema(); else entraCinema(); return; }
    var b = t.closest('button'); if (b && /^menu$/i.test((b.innerText || '').trim())) { ev.preventDefault(); ev.stopImmediatePropagation(); apriMenu(); }
  }, true);
  addEventListener('dblclick', function (ev) { var p = lezPlayer(); if (p && p.contains(ev.target)) { ev.preventDefault(); ev.stopImmediatePropagation(); if (cinema()) esciCinema(); else entraCinema(); } }, true);
  var ux = -1, uy = -1;
  addEventListener('mousemove', function (ev) {
    if (!ev.isTrusted || (Math.abs(ev.clientX - ux) < 4 && Math.abs(ev.clientY - uy) < 4)) return;
    ux = ev.clientX; uy = ev.clientY; if (box) box.style.display = 'none';
    if (cinema() && !aperto(pannello) && !aperto(fine)) mostraHud();
  }, true);
  addEventListener('scroll', function () { disegna(); }, true);
  addEventListener('wheel', function (ev) {
    if (ev.ctrlKey || !ev.deltaY) return;
    var passo = (ev.deltaY > 0 ? 1 : -1) * Math.max(200, Math.min(600, Math.abs(ev.deltaY)));
    var e = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement, fatto = false;
    for (; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      if (e.scrollHeight <= e.clientHeight + 4 || !/auto|scroll/.test(getComputedStyle(e).overflowY)) continue;
      var prima = e.scrollTop; e.scrollTop += passo; if (e.scrollTop !== prima) { fatto = true; break; }
    }
    if (!fatto && !cinema() && !aperto(menu)) scrollBy(0, passo);
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, { capture: true, passive: false });

  /* ---------- ciclo di controllo ---------- */
  var ultimo = '', inizio = Date.now();
  function aggiorna() {
    if (!monta()) return;
    var p = parti(), v;
    if (location.pathname !== ultimo) {
      ultimo = location.pathname; chiudiFine();
      if (p) { var b = leggi('basi', {}); if (b[p.corso] !== p.base) { b[p.corso] = p.base; salva('basi', b); } }
      else { lezione = null; sess('cinema', null); }
    }
    if (p && sess('cinema')) entraCinema(); else if (cinema()) spegniCinema();
    if (aperto(velo) && Date.now() - inizio > 12000) velo.style.display = 'none';
    v = videoPrincipale();
    hint.style.display = v && !v.paused && v.muted && !cinema() && !aperto(menu) ? 'block' : 'none';
    if (cur === hint && !aperto(hint)) cur = null;
    fermaSfondi(); aggiornaHud(); disegna();
  }
  if (parti() && sess('cinema')) copri();                                       // niente lampo della pagina tra due lezioni
  setInterval(aggiorna, 400);
  if (!sess('avviato')) { sess('avviato', '1'); if (/^\/(it|en|es)?\/?$/.test(location.pathname)) { (function p() { if (monta()) apriMenu(); else setTimeout(p, 30); })(); } }
})();

(function () {
  const code = (new URLSearchParams(location.search).get('g') || '').toUpperCase();
  const hostToken = localStorage.getItem('gs-host-' + code);
  const stage = document.getElementById('stage'), msg = document.getElementById('msg');
  let st = null;
  function say(t) { msg.style.display = t ? 'flex' : 'none'; msg.textContent = t || ''; stage.style.display = t ? 'none' : ''; }
  if (!code || !hostToken) { say('Open the presenter window from the facilitator page (host.html).'); return; }
  GS.connect({
    hello: () => ({ t: 'hello', role: 'display', code, hostToken }),
    onMsg: (m) => { if (m.t === 'nogame') say('Game not found.'); else if (m.t === 'state') { st = m; if (m.role !== 'display') { say('This window is not authorised. Open it from the facilitator page.'); return; } say(''); GS.renderSlide(stage, st); GS.fit(stage); } },
    onStatus: (s) => { if (s === 'offline' && st) { /* keep showing the last slide while reconnecting */ } }
  });
  setInterval(() => { if (st) GS.tick(stage, st.timer); }, 200);
  window.addEventListener('resize', () => GS.fit(stage));
  document.addEventListener('keydown', (e) => { if ((e.key === 'f' || e.key === 'F') && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); });
})();

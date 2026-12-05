/* 울보 달력 — AI 누끼 워커 (같은 출처의 모듈 워커)
   메인 화면을 멈추지 않으려고 @imgly/background-removal 을 여기서 실행합니다.
   모듈은 CDN(esm.sh → jsdelivr)에서 한 번만 받아 재사용합니다. */
let modP = null;

function loadMod(srcs) {
  return (async () => {
    let err = null;
    for (let i = 0; i < srcs.length; i++) {
      try {
        const m = await import(srcs[i]);
        if (m && typeof (m.removeBackground || m.default) === 'function') return m;
        err = new Error('removeBackground 없음');
      } catch (e) { err = e; }
    }
    throw err || new Error('AI 모듈을 받지 못했어요');
  })();
}

self.onmessage = async function (ev) {
  const d = ev.data || {};
  const post = (m, transfer) => { try { transfer ? self.postMessage(m, transfer) : self.postMessage(m); } catch (e) { } };
  try {
    if (!modP) modP = loadMod(d.srcs || []);
    const mod = await modP;
    const fn = mod.removeBackground || mod.default;
    if (typeof fn !== 'function') throw new Error('removeBackground 없음');
    const cfg = {
      model: d.model || 'isnet_quint8',
      device: 'cpu',
      publicPath: d.publicPath,
      output: { format: 'image/png' },
      progress: (k, cur, tot) => post({ t: 'p', id: d.id, k: k, cur: cur, tot: tot })
    };
    if (d.preload) {
      /* 모델만 미리 받아 둡니다(결과 사진 없음). */
      if (typeof mod.preload === 'function') { try { await mod.preload(cfg); } catch (e) { } }
      post({ t: 'ok', id: d.id });
      return;
    }
    if (!d.blob) throw new Error('사진이 없어요');
    const out = await fn(d.blob, cfg);
    const buf = await out.arrayBuffer();
    post({ t: 'ok', id: d.id, buf: buf, type: out.type || 'image/png' }, [buf]);
  } catch (e) {
    modP = null;
    post({ t: 'err', id: d.id, msg: String((e && e.message) || e) });
  }
};

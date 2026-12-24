// 合言葉(生産管理システム・申請書アプリで共通)
//  - GASへの書き込みに、このブラウザに覚えている合言葉を付けて送る
//  - 合言葉が無い・違うと言われたら、入力してもらい、同じ書き込みをもう一度送る(合言葉で断られた書き込みは実行されていない)
//  - 合言葉そのものは、このファイルにもページにも書かない(GASの「スクリプト プロパティ」の AIKOTOBA にだけ置く)
(function () {
  const KEY = "gasAikotoba", real = window.fetch.bind(window);
  let mem = "", asking = null, noUntil = 0;
  const get = () => { try { return localStorage.getItem(KEY) || mem; } catch (e) { return mem; } };
  const set = v => { mem = v; try { localStorage.setItem(KEY, v); } catch (e) { /* 覚えられないブラウザでは、開いている間だけ使う */ } };
  const isGas = u => /^https:\/\/script\.google\.com\/macros\/s\/[^/?]+\/exec/.test(String(u && u.url || u));

  function ask(wrong) {   // 同時にいくつも断られても、入力の窓は1つだけ出す
    if (asking) return asking;
    if (Date.now() < noUntil) return Promise.resolve("");   // 「やめる」を押した直後は、続けて出さない
    asking = new Promise(ok => {
      const ov = document.createElement("div");
      ov.id = "aikotobaBox";
      ov.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:'Noto Sans JP',sans-serif;";
      ov.innerHTML = '<form autocomplete="off" style="background:#f3f2f2;color:#201e1d;width:340px;padding:16px 18px;border-top:4px solid #ec3013;font-size:13px;">' +
        '<div style="font-size:15px;font-weight:700;margin-bottom:6px;">合言葉を入れてください</div>' +
        '<div style="line-height:1.6;margin-bottom:10px;">保存するには合言葉が必要です。このパソコンでは最初の1回だけです。</div>' +
        '<input type="password" autocomplete="off" style="width:100%;height:32px;padding:0 8px;font-size:15px;border:1px solid #888;background:#fff;color:#201e1d;box-sizing:border-box;">' +
        '<label style="display:block;margin:6px 0;font-size:12px;"><input type="checkbox"> 文字を見る</label>' +
        '<div class="ng" style="color:#c0392b;min-height:18px;"></div>' +
        '<div style="text-align:right;"><button type="button" style="height:30px;padding:0 14px;margin-right:6px;border:1px solid #888;background:#fff;color:#201e1d;cursor:pointer;">やめる</button>' +
        '<button type="submit" style="height:30px;padding:0 18px;border:0;background:#ec3013;color:#fff;font-weight:700;cursor:pointer;">OK</button></div></form>';
      const f = ov.querySelector("form"), inp = ov.querySelector('input[type="password"]'), ng = ov.querySelector(".ng");
      if (wrong) ng.textContent = "合言葉が違います。もう一度入れてください。";
      const end = v => { if (!v) noUntil = Date.now() + 5000; ov.remove(); asking = null; ok(v); };
      ov.querySelector('input[type="checkbox"]').addEventListener("change", e => { inp.type = e.target.checked ? "text" : "password"; });
      f.addEventListener("submit", e => { e.preventDefault(); const v = inp.value.trim(); if (!v) { ng.textContent = "合言葉を入れてください。"; return; } end(v); });
      ov.querySelector('button[type="button"]').addEventListener("click", () => end(""));
      ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") end(""); });
      document.body.appendChild(ov); inp.focus();
    });
    return asking;
  }

  window.fetch = async function (url, opt) {
    if (!isGas(url) || !opt || String(opt.method).toUpperCase() !== "POST" || typeof opt.body !== "string" || opt.body[0] !== "{") return real(url, opt);
    const send = (k, o) => real(url, Object.assign({}, o, { body: k ? '{"aikotoba":' + JSON.stringify(k) + (opt.body === "{}" ? "" : ",") + opt.body.slice(1) : opt.body }));
    let key = get(), res = await send(key, opt), typed = "";
    for (;;) {
      const t = await res.clone().text().catch(() => "");
      if (t.length > 600 || t.indexOf('"code":"aikotoba"') === -1) { if (typed) set(typed); return res; }   // 通った合言葉だけを覚える
      const now = get();
      if (now && now !== key) { key = now; typed = ""; }   // 待っている間に、ほかの保存で入力済みになっていた
      else { typed = await ask(!!key); if (!typed) return res; key = typed; }
      res = await send(key, Object.assign({}, opt, { signal: undefined }));   // 入力に時間がかかっても、時間切れにしない
    }
  };
})();

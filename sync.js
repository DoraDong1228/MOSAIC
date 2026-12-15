// sync.js —— GoEasy 国内杭州节点 + 稳定生成二维码面板
(function () {
  const GOEASY_APPKEY = 'BC-a5691750022e446dbb5c7f4933a16fbf';

  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('room');
  const isPhone = !!roomFromUrl;
  const room = roomFromUrl || Math.random().toString(36).slice(2, 8).toUpperCase();

  const s = document.createElement('script');
  s.src = 'https://cdn.goeasy.io/goeasy-2.13.24.min.js';
  s.onload = initGoEasy;
  s.onerror = () => {
    document.querySelectorAll('.goeasy-status').forEach(el => {
      el.textContent = 'GoEasy SDK 加载失败';
    });
  };
  document.head.appendChild(s);

  function initGoEasy() {
    const goEasy = GoEasy.getInstance({
      host: 'hangzhou.goeasy.io',
      appkey: GOEASY_APPKEY,
      modules: ['pubsub']
    });

    goEasy.connect({
      onSuccess: () => {
        document.querySelectorAll('.goeasy-status').forEach(el => {
          el.textContent = '已连接';
          el.style.color = '#7CFC9A';
        });
      },
      onFailed: (error) => {
        document.querySelectorAll('.goeasy-status').forEach(el => {
          el.textContent = '连接失败: ' + (error && error.content ? error.content : '网络错误');
        });
      }
    });

    if (!isPhone) {
      goEasy.pubsub.subscribe({
        channel: `mosaic-room-${room}`,
        onMessage: (message) => {
          try {
            const payload = JSON.parse(message.content);
            handleRemoteAction(payload);
          } catch (e) {
            console.error(e);
          }
        }
      });
    }

    window.__sendRemote = (action) => {
      goEasy.pubsub.publish({
        channel: `mosaic-room-${room}`,
        message: JSON.stringify({ action, ts: Date.now() })
      });
    };
  }

  function handleRemoteAction(payload) {
    const action = payload && payload.action;
    const step = window.innerHeight * 0.85;
    if (action === 'next') window.scrollBy({ top: step, behavior: 'smooth' });
    if (action === 'prev') window.scrollBy({ top: -step, behavior: 'smooth' });
    if (action === 'down') window.scrollBy({ top: window.innerHeight * 0.35, behavior: 'smooth' });
    if (action === 'up') window.scrollBy({ top: -window.innerHeight * 0.35, behavior: 'smooth' });
    if (action === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (action === 'fullscreen') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    }
  }

  function showPanel() {
    if (isPhone) {
      buildPhonePanel();
      return;
    }

    const phoneUrl = `${location.origin + location.pathname}?room=${room}`;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;background:rgba(0,0,0,.85);color:#fff;padding:12px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;max-width:250px;box-shadow:0 4px 16px rgba(0,0,0,.35);';

    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;margin-bottom:4px;';
    title.textContent = '手机扫码控制';

    const roomEl = document.createElement('div');
    roomEl.style.cssText = 'margin-bottom:8px;';
    roomEl.textContent = '房间号：' + room;

    const img = document.createElement('img');
    img.width = 160;
    img.height = 160;
    img.alt = '二维码';
    img.style.cssText = 'background:#fff;border-radius:6px;display:block;margin-bottom:8px;';
    img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(phoneUrl);
    img.onerror = () => {
      img.style.display = 'none';
    };

    const statusEl = document.createElement('div');
    statusEl.className = 'goeasy-status';
    statusEl.style.cssText = 'margin-bottom:6px;color:#ffd166;';
    statusEl.textContent = '连接中...';

    const linkEl = document.createElement('div');
    linkEl.style.cssText = 'word-break:break-all;opacity:.85;font-size:12px;margin-bottom:8px;';
    linkEl.textContent = phoneUrl;

    const copyBtn = document.createElement('button');
    copyBtn.textContent = '复制手机链接';
    copyBtn.style.cssText = 'width:100%;padding:8px;border:0;border-radius:8px;background:#fff;color:#111;cursor:pointer;';
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(phoneUrl);
        copyBtn.textContent = '已复制';
      } catch {
        copyBtn.textContent = '请手动复制上方链接';
      }
    };

    box.appendChild(title);
    box.appendChild(roomEl);
    box.appendChild(img);
    box.appendChild(statusEl);
    box.appendChild(linkEl);
    box.appendChild(copyBtn);
    document.body.appendChild(box);
  }

  function buildPhonePanel() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:100000;padding:12px;background:rgba(0,0,0,.86);display:grid;grid-template-columns:repeat(2,1fr);gap:10px;font:16px system-ui,sans-serif;';

    const statusEl = document.createElement('div');
    statusEl.className = 'goeasy-status';
    statusEl.style.cssText = 'grid-column:1/-1;color:#ffd166;font-size:13px;text-align:center;';
    statusEl.textContent = '连接中...';
    wrap.appendChild(statusEl);

    const buttons = [
      ['prev', '上一页'],
      ['next', '下一页'],
      ['up', '向上滚动'],
      ['down', '向下滚动'],
      ['top', '回到顶部'],
      ['fullscreen', '切换全屏']
    ];

    buttons.forEach(([action, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'padding:14px;border:0;border-radius:10px;background:#fff;color:#111;font-size:16px;';
      b.onclick = () => {
        if (window.__sendRemote) window.__sendRemote(action);
      };
      wrap.appendChild(b);
    });

    document.body.appendChild(wrap);
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', showPanel);
  } else {
    showPanel();
  }
})();
(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* -----------------------------------------------------------------------
     Shared Utilities: Cryptographic Scramble-Decode & Mechanical Odometer
     ----------------------------------------------------------------------- */
  const SCRAMBLE_CHARS = '0123456789ABCDEF·';
  function scrambleDecode(el, targetText, durationMs = 360) {
    if (!el) return;
    if (reducedMotion) {
      el.textContent = targetText;
      return;
    }
    const start = performance.now();
    const chars = Array.from(targetText);
    function tick(now) {
      const p = Math.min(1, (now - start) / durationMs);
      const locked = Math.floor(p * chars.length);
      let out = '';
      for (let i = 0; i < chars.length; i += 1) {
        const ch = chars[i];
        if (i < locked || ch === ' ' || ch === '.' || ch === '$' || ch === '·' || ch === '-') {
          out += ch;
        } else {
          out += SCRAMBLE_CHARS[(Math.floor(now / 28) + i * 7) % SCRAMBLE_CHARS.length];
        }
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = targetText;
    }
    requestAnimationFrame(tick);
  }

  function createOdometer(el, initialValue) {
    if (!el) return { set: () => {} };
    let builtLen = 0;

    function build(val) {
      el.replaceChildren();
      el.setAttribute('aria-label', val);
      el.dataset.value = val;
      builtLen = val.length;
      for (const ch of val) {
        if (/\d/.test(ch)) {
          const reel = document.createElement('span');
          reel.className = 'gw-odo-reel';
          reel.setAttribute('aria-hidden', 'true');
          const strip = document.createElement('span');
          strip.className = 'gw-odo-strip';
          for (let d = 0; d <= 9; d += 1) {
            const sp = document.createElement('span');
            sp.textContent = String(d);
            strip.appendChild(sp);
          }
          reel.appendChild(strip);
          el.appendChild(reel);
          strip.style.transform = `translate3d(0, -${Number(ch) * 26}px, 0)`;
        } else {
          const lit = document.createElement('span');
          lit.className = 'gw-odo-char';
          lit.setAttribute('aria-hidden', 'true');
          lit.textContent = ch;
          el.appendChild(lit);
        }
      }
    }

    function set(val) {
      el.setAttribute('aria-label', val);
      el.dataset.value = val;
      if (reducedMotion) {
        el.textContent = val;
        return;
      }
      if (val.length !== builtLen) {
        build(val);
        return;
      }
      const children = el.children;
      for (let i = 0; i < val.length; i += 1) {
        const ch = val[i];
        const node = children[i];
        if (/\d/.test(ch) && node?.classList.contains('gw-odo-reel')) {
          const strip = node.firstElementChild;
          if (strip) strip.style.transform = `translate3d(0, -${Number(ch) * 26}px, 0)`;
        } else if (node) {
          node.textContent = ch;
        }
      }
    }

    build(initialValue);
    return { set };
  }

  let darkCardScrollPitch = { rx: 0, ry: 0, ty: 0 };

  /* -----------------------------------------------------------------------
     Shared True Inertial 3D Card Physics Controller (Hover + Grab-Spin + Flip)
     ----------------------------------------------------------------------- */
  function attachInertial3DCard({
    sceneEl,
    cardEl,
    shadowEl = null,
    flipToBackBtn = null,
    flipToFrontBtn = null,
    baseZ = 0,
    baseScale = 1,
    useScrollCoupling = false,
  }) {
    if (!sceneEl || !cardEl) return { impulse: () => {}, flip: () => {} };

    let rotX = 0, rotY = 0;
    let velX = 0, velY = 0;
    let targetRotX = 0, targetRotY = 0;
    let baseFlipY = 0; // 0 or 180
    let isFlipped = false;
    let dragging = false;
    let dragDist = 0;
    let lastPX = 0, lastPY = 0;
    let rafId = null;
    let lastTs = 0;
    const K = 190, D = 19;

    function updateOptics() {
      const normalizedY = ((rotY % 360) + 360) % 360;
      const showingBack = normalizedY > 90 && normalizedY < 270;
      cardEl.dataset.flipped = String(showingBack);

      const angle = 125 + rotY * 1.4 - rotX * 0.9;
      const gx = Math.max(8, Math.min(92, 50 + Math.sin((rotY * Math.PI) / 180) * 44));
      const gy = Math.max(8, Math.min(92, 40 - rotX * 2.1));
      cardEl.style.setProperty('--foil-deg', `${angle.toFixed(1)}deg`);
      cardEl.style.setProperty('--foil-alpha', `${Math.min(0.88, 0.38 + (Math.abs(rotX) + Math.abs(rotY - baseFlipY)) * 0.012).toFixed(2)}`);
      cardEl.style.setProperty('--hc-gx', `${gx.toFixed(1)}%`);
      cardEl.style.setProperty('--hc-gy', `${gy.toFixed(1)}%`);
      cardEl.style.setProperty('--gx', `${gx.toFixed(1)}%`);
      cardEl.style.setProperty('--gy', `${gy.toFixed(1)}%`);

      // Slight lift scale during mid-flip transitions + optional scroll-coupled depth sweep
      const flipProgress = Math.abs(Math.sin(((rotY - baseFlipY) * Math.PI) / 180));
      const dynScale = baseScale * (1 + flipProgress * 0.045);
      const sRx = useScrollCoupling && !dragging ? darkCardScrollPitch.rx : 0;
      const sRy = useScrollCoupling && !dragging ? darkCardScrollPitch.ry : 0;
      const sTy = useScrollCoupling && !dragging ? darkCardScrollPitch.ty : 0;
      cardEl.style.transform = `translate3d(0,${sTy.toFixed(1)}px,${baseZ}px) scale(${dynScale.toFixed(4)}) rotateX(${(rotX + sRx).toFixed(2)}deg) rotateY(${(rotY + sRy).toFixed(2)}deg)`;

      if (shadowEl) {
        const sx = Math.max(-22, Math.min(22, -Math.sin((rotY * Math.PI) / 180) * 18));
        shadowEl.style.transform = `translate3d(${sx.toFixed(1)}px, 0, -40px) scaleX(${(1 - flipProgress * 0.28).toFixed(3)})`;
      }
    }

    function step(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.032);
      lastTs = now;

      if (!dragging) {
        const goalY = baseFlipY + targetRotY;
        const goalX = targetRotX;
        velX += (K * (goalX - rotX) - D * velX) * dt;
        velY += (K * (goalY - rotY) - D * velY) * dt;
        rotX += velX * dt;
        rotY += velY * dt;
      }

      updateOptics();

      const settled =
        !dragging &&
        Math.abs(targetRotX - rotX) < 0.06 &&
        Math.abs(baseFlipY + targetRotY - rotY) < 0.06 &&
        Math.abs(velX) < 0.2 &&
        Math.abs(velY) < 0.2;

      if (!settled) {
        rafId = requestAnimationFrame(step);
      } else {
        rotX = targetRotX;
        rotY = baseFlipY + targetRotY;
        velX = velY = 0;
        updateOptics();
        rafId = null;
      }
    }

    function kick() {
      if (reducedMotion) {
        rotX = 0;
        rotY = baseFlipY;
        updateOptics();
        return;
      }
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(step);
      }
    }

    function flip(forceVal) {
      isFlipped = typeof forceVal === 'boolean' ? forceVal : !isFlipped;
      baseFlipY = isFlipped ? 180 : 0;
      velY += isFlipped ? 160 : -160;
      kick();
    }

    function impulse(vy = 220, vx = -45) {
      velY += vy;
      velX += vx;
      kick();
    }

    sceneEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      dragDist = 0;
      lastPX = e.clientX;
      lastPY = e.clientY;
      velX = velY = 0;
      sceneEl.classList.add('is-dragging');
      sceneEl.setPointerCapture?.(e.pointerId);
      kick();
    });

    sceneEl.addEventListener('pointermove', (e) => {
      if (dragging) {
        const dx = e.clientX - lastPX;
        const dy = e.clientY - lastPY;
        lastPX = e.clientX;
        lastPY = e.clientY;
        dragDist += Math.hypot(dx, dy);
        rotY += dx * 0.65;
        rotX = Math.max(-32, Math.min(32, rotX - dy * 0.45));
        velY = dx * 18;
        velX = -dy * 10;
        updateOptics();
        return;
      }
      if (!finePointer || e.target.closest('button')) return;
      const rect = sceneEl.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      targetRotX = -ny * 13;
      targetRotY = nx * 16;
      kick();
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      sceneEl.classList.remove('is-dragging');
      if (e?.pointerId !== undefined) sceneEl.releasePointerCapture?.(e.pointerId);
      if (dragDist < 6) {
        flip();
      } else {
        // Snap cleanly to nearest front (0 + 360k) or back (180 + 360k)
        const projected = rotY + velY * 0.08;
        baseFlipY = Math.round(projected / 180) * 180;
        isFlipped = Math.abs(Math.round(baseFlipY / 180) % 2) === 1;
        targetRotX = 0;
        targetRotY = 0;
        kick();
      }
    }

    sceneEl.addEventListener('pointerup', endDrag);
    sceneEl.addEventListener('pointercancel', endDrag);

    sceneEl.addEventListener('pointerleave', () => {
      if (dragging) return;
      targetRotX = 0;
      targetRotY = 0;
      kick();
    });

    flipToBackBtn?.addEventListener('click', (e) => { e.stopPropagation(); flip(true); });
    flipToFrontBtn?.addEventListener('click', (e) => { e.stopPropagation(); flip(false); });
    cardEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
    });

    updateOptics();
    return { impulse, flip, updateOptics };
  }

  /* -----------------------------------------------------------------------
     Shared 2nd-Order Hooke Spring Segmented Track Controller
     ----------------------------------------------------------------------- */
  function attachSpringSegmented(container) {
    if (!container) return { sync: () => {} };
    const thumb = container.querySelector('.uv-seg-thumb');
    if (!thumb) return { sync: () => {} };

    let curX = 0, curW = 0, velX = 0, velW = 0, targetX = 0, targetW = 0;
    let rafId = null, initialized = false, lastTs = 0;
    const K = 420, D = 32;

    function sync(snap = false) {
      const active = container.querySelector('.uv-radio-btn.is-active');
      if (!active) return;
      targetX = active.offsetLeft;
      targetW = active.offsetWidth;
      if (!initialized || snap || reducedMotion) {
        curX = targetX; curW = targetW; velX = velW = 0; initialized = true;
        thumb.style.width = `${curW}px`;
        thumb.style.transform = `translate3d(${curX}px, 0, 0)`;
        return;
      }
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(step);
      }
    }

    function step(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.032);
      lastTs = now;
      velX += (K * (targetX - curX) - D * velX) * dt;
      velW += (K * (targetW - curW) - D * velW) * dt;
      curX += velX * dt;
      curW += velW * dt;
      thumb.style.width = `${Math.max(0, curW).toFixed(2)}px`;
      thumb.style.transform = `translate3d(${curX.toFixed(2)}px, 0, 0)`;
      if (Math.abs(targetX - curX) > 0.25 || Math.abs(velX) > 1.2 || Math.abs(targetW - curW) > 0.25) {
        rafId = requestAnimationFrame(step);
      } else {
        curX = targetX; curW = targetW;
        thumb.style.width = `${curW}px`;
        thumb.style.transform = `translate3d(${curX}px, 0, 0)`;
        rafId = null;
      }
    }

    let lastW = 0;
    new ResizeObserver(() => {
      const w = Math.round(container.getBoundingClientRect().width);
      if (Math.abs(w - lastW) > 2 && rafId === null) {
        lastW = w;
        sync(true);
      }
    }).observe(container);

    requestAnimationFrame(() => sync(true));
    return { sync };
  }

  function wireCopyButton(btn, getText) {
    if (!btn) return;
    let timer = null;
    btn.addEventListener('click', () => {
      const text = typeof getText === 'function' ? getText() : String(getText || '');
      navigator.clipboard?.writeText(text).catch(() => {});
      btn.classList.add('is-copied');
      clearTimeout(timer);
      timer = setTimeout(() => btn.classList.remove('is-copied'), 1600);
    });
  }

  /* -----------------------------------------------------------------------
     Act 1: Interactive 3-Rail Live Pipeline + Inertial Hero 3D Card
     ----------------------------------------------------------------------- */
  function initHeroWorkbench() {
    wireCopyButton(
      document.getElementById('heroCliCopyBtn'),
      () => document.getElementById('heroCliCmd')?.textContent || 'npm run start:gateway'
    );

    const heroCardCtrl = attachInertial3DCard({
      sceneEl: document.getElementById('heroCardScene'),
      cardEl: document.getElementById('heroTiltCard'),
      shadowEl: document.getElementById('heroCardShadow'),
      flipToBackBtn: document.getElementById('heroCardFlipBtn'),
      flipToFrontBtn: document.getElementById('heroCardFlipFrontBtn'),
      baseZ: 40,
      baseScale: 0.96,
    });

    const HERO_SKUS = {
      cursor: {
        orderSn: '"DJ20261211088"',
        skuCode: '"AI_VCARD_CURSOR_20"',
        lock: 'LOCKED · cursor.com',
        amt: '$22.00 USD',
        tag: '72H · 0% RECHARGE',
        pan: '4000 · 8420 · 1900 · 4821',
        exp: '12/29',
        cvc: '842',
        reuse: '5–6 accts',
        route: '/r/rdm_demo_cursor',
        step1: '通过 · $0.00 预扣',
        step2: '单商户锁卡 · 免交密码',
        linkHref: '/r/rdm_demo_cursor_card72h',
        linkText: '打开真实 Cursor 72h 核销券 →',
      },
      midjourney: {
        orderSn: '"DJ20261211092"',
        skuCode: '"AI_VCARD_MJ_30"',
        lock: 'LOCKED · midjourney.com',
        amt: '$33.00 USD',
        tag: '72H · +10% FX BUFFER',
        pan: '5100 · 4290 · 8810 · 9914',
        exp: '09/29',
        cvc: '319',
        reuse: '5 accts',
        route: '/r/rdm_demo_mj_72h',
        step1: '通过 · $0.00 预扣',
        step2: 'MJ 专用卡 · 余款退回',
        linkHref: '/r/rdm_demo_cursor_card72h',
        linkText: '打开 72h 虚拟卡白板台 →',
      },
      chatgpt: {
        orderSn: '"DJ20261211104"',
        skuCode: '"GPT_PLUS_1M"',
        lock: 'DIRECT · chatgpt.com',
        amt: 'Plus 1M Rail',
        tag: 'AUTO-CANCEL ARMED',
        pan: 'PREFLIGHT · 0-DEBIT',
        exp: '30D',
        cvc: 'JWT',
        reuse: 'Single',
        route: '/r/rdm_demo_chatgpt',
        step1: '离线体检 · 防重扣',
        step2: '直充协议 · 自动关续费',
        linkHref: '/r/rdm_demo_chatgpt_direct',
        linkText: '打开真实 ChatGPT 直充核销券 →',
      },
    };

    let activeSku = 'cursor';
    let seq = 88;
    const pulse1 = document.getElementById('railPulse1');
    const pulse2 = document.getElementById('railPulse2');
    const codeBox = document.getElementById('heroWebhookCode');

    function fireRailSequence(skuKey) {
      const spec = HERO_SKUS[skuKey] || HERO_SKUS.cursor;
      activeSku = skuKey;
      seq += 1;

      const snEl = document.getElementById('hwOrderSn');
      const skuEl = document.getElementById('hwSkuCode');
      if (snEl) snEl.textContent = `"DJ20261211${String(seq).padStart(3, '0')}"`;
      if (skuEl) skuEl.textContent = spec.skuCode;

      if (codeBox) {
        codeBox.classList.remove('is-flashing');
        void codeBox.offsetWidth;
        codeBox.classList.add('is-flashing');
      }

      // Pulse 1: Left -> Center
      if (pulse1) {
        pulse1.classList.remove('is-firing');
        void pulse1.offsetWidth;
        pulse1.classList.add('is-firing');
      }

      // Center 3D Card Kinetic Impulse + Scramble Decode
      setTimeout(() => {
        heroCardCtrl.impulse(240, -55);
        scrambleDecode(document.getElementById('heroCardLock'), spec.lock, 300);
        scrambleDecode(document.getElementById('heroCardAmt'), spec.amt, 280);
        scrambleDecode(document.getElementById('heroCardPan'), spec.pan, 420);
        const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
        setTxt('heroCardTag', spec.tag);
        setTxt('heroCardExp', spec.exp);
        setTxt('heroCardCvc', spec.cvc);
        setTxt('heroCardBackCvc', spec.cvc);
        setTxt('heroCardReuse', spec.reuse);
      }, 110);

      // Pulse 2: Center -> Right Delivery
      setTimeout(() => {
        if (pulse2) {
          pulse2.classList.remove('is-firing');
          void pulse2.offsetWidth;
          pulse2.classList.add('is-firing');
        }
        const routeEl = document.getElementById('hwRedeemRoute');
        if (routeEl) routeEl.textContent = spec.route;
        const s1 = document.getElementById('hwDelivStep1');
        const s2 = document.getElementById('hwDelivStep2');
        if (s1) s1.textContent = spec.step1;
        if (s2) s2.textContent = spec.step2;
        const link = document.getElementById('hwOpenVoucherLink');
        if (link) {
          link.href = spec.linkHref;
          link.textContent = spec.linkText;
        }

        document.querySelectorAll('#heroDeliveryRows .gw-deliv-row').forEach((row, idx) => {
          setTimeout(() => {
            row.classList.remove('is-pulsing');
            void row.offsetWidth;
            row.classList.add('is-pulsing');
          }, idx * 80);
        });
      }, 240);
    }

    document.getElementById('heroSkuTabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hero-sku]');
      if (!btn) return;
      document.querySelectorAll('#heroSkuTabs .gw-wb-sku-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      fireRailSequence(btn.getAttribute('data-hero-sku'));
    });

    document.getElementById('heroFireHookBtn')?.addEventListener('click', () => {
      fireRailSequence(activeSku);
    });
  }

  /* -----------------------------------------------------------------------
     Act 2: Live Interactive POST /api/preflight Studio (Scanning Beam + ZH)
     ----------------------------------------------------------------------- */
  const CHECK_ZH = {
    json_valid: (ok) => (ok ? 'ChatGPT Session JSON 结构合法' : 'Session JSON 格式无效，请粘贴完整对象'),
    token_present: (ok) => (ok ? 'accessToken 凭据字段完整' : '缺少 accessToken 或 sessionToken 字段'),
    jwt_exp: (ok) => (ok ? 'JWT 令牌有效期健康，未过期' : '会话令牌已过期，已拦截防废单（$0.00 扣款）'),
    existing_sub: (ok) => (ok ? '当前账号无生效订阅冲突，可安全放行' : '检测到账号已有生效订阅，已熔断防重扣（$0.00 扣款）'),
    claude_prefix: (ok) => (ok ? '匹配 Anthropic sk-ant-sid 会话前缀' : '需要以 sk-ant-sid 开头的有效 sessionKey'),
    claude_len: (ok) => (ok ? '会话密钥长度达标（>= 24 字符）' : '会话密钥长度过短，请完整复制'),
    manual_cancel_notice: () => '透明边界提示：Claude 激活后需在官方账单页手动关闭自动续费',
    format: () => '凭据格式结构校验通过',
    non_empty: (ok) => (ok ? '已检测到凭据载荷' : '请先粘贴账号凭据载荷再运行体检'),
    card_scene_ready: () => '72h 单商户锁虚拟卡免交账号密码，就绪可签发',
  };

  function initPreflightStudio() {
    const PRE_PRESETS = {
      chatgpt_ok: {
        protocol: 'chatgpt',
        simulateAlreadyActive: false,
        payload: '{"accessToken":"eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjE5MDAwMDAwMDB9.demo_sig","account":{"plan_type":"free"}}',
      },
      claude_ok: {
        protocol: 'claude',
        simulateAlreadyActive: false,
        payload: 'sk-ant-sid01-demo_redacted_preflight_example_9876543210',
      },
      active_conflict: {
        protocol: 'chatgpt',
        simulateAlreadyActive: true,
        payload: '{"accessToken":"eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjE5MDAwMDAwMDB9.demo_sig","account":{"plan_type":"free"}}',
      },
    };

    let proto = 'chatgpt';
    const presetTrack = document.getElementById('homePrePresets');
    const presetSpring = attachSpringSegmented(presetTrack);
    const scanWrap = document.getElementById('homeScanWrap');
    const inputEl = document.getElementById('homePreInput');
    const simCheck = document.getElementById('homePreSimActive');
    const runBtn = document.getElementById('homePreRunBtn');
    const verdictEl = document.getElementById('homePreVerdict');
    const metaEl = document.getElementById('homePreMeta');
    const checksEl = document.getElementById('homePreChecks');

    async function runPreflight() {
      if (!inputEl || !verdictEl || !metaEl || !checksEl) return;
      if (scanWrap && !reducedMotion) {
        scanWrap.classList.remove('is-scanning');
        void scanWrap.offsetWidth;
        scanWrap.classList.add('is-scanning');
      }
      try {
        const res = await fetch('/api/preflight', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            protocol: proto,
            credentialPayload: inputEl.value,
            simulateAlreadyActive: !!simCheck?.checked,
          }),
        });
        const data = await res.json();
        const ok = !!data.ok;
        verdictEl.textContent = data.code || (ok ? 'PREFLIGHT_PASSED' : 'PREFLIGHT_BLOCKED');
        verdictEl.className = `gw-verdict ${ok ? 'is-pass' : 'is-fail'}`;
        const deducted = ((data.balance_deducted_minor ?? 0) / 100).toFixed(2);
        metaEl.textContent = `HTTP ${res.status} · 预扣费用: $${deducted}`;

        checksEl.replaceChildren();
        const list = Array.isArray(data.checks) && data.checks.length ? data.checks : [];
        if (list.length) {
          list.forEach((c, idx) => {
            const li = document.createElement('li');
            li.style.animationDelay = `${idx * 55}ms`;
            const zhFn = CHECK_ZH[c.id];
            li.textContent = zhFn ? zhFn(c.passed) : `${c.label}${c.detail ? ` — ${c.detail}` : ''}`;
            checksEl.appendChild(li);
          });
        } else {
          const li = document.createElement('li');
          li.textContent = ok ? '离线预检通过，可安全进入履约流程' : '已被离线预检拦截（$0.00 扣款）';
          checksEl.appendChild(li);
        }
      } catch (err) {
        verdictEl.textContent = 'NETWORK_ERROR';
        verdictEl.className = 'gw-verdict is-fail';
        metaEl.textContent = err?.message || '请求失败';
      }
    }

    presetTrack?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pre-preset]');
      if (!btn) return;
      presetTrack.querySelectorAll('.uv-radio-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      presetSpring.sync(false);
      const p = PRE_PRESETS[btn.getAttribute('data-pre-preset')];
      if (!p) return;
      proto = p.protocol;
      if (inputEl) inputEl.value = p.payload;
      if (simCheck) simCheck.checked = p.simulateAlreadyActive;
      runPreflight();
    });

    runBtn?.addEventListener('click', runPreflight);
    simCheck?.addEventListener('change', runPreflight);
  }

  /* -----------------------------------------------------------------------
     Act 3: Inertial 3D Card + Mechanical Odometer + Panel Spotlight
     ----------------------------------------------------------------------- */
  function initCardAtelier() {
    const SCENE_MAP = {
      cursor: { lock: 'LOCKED · cursor.com', amt: '$22.00 (+10% FX)', pan: '4000 · 8420 · 1900 · 4821' },
      midjourney: { lock: 'LOCKED · midjourney.com', amt: '$33.00 (+10% FX)', pan: '5100 · 4290 · 8810 · 9914' },
      openai: { lock: 'LOCKED · platform.openai.com', amt: '$55.00 (+10% FX)', pan: '4820 · 9104 · 3320 · 7741' },
    };

    const cardCtrl = attachInertial3DCard({
      sceneEl: document.getElementById('homeCardScene'),
      cardEl: document.getElementById('homeMetalCard'),
      shadowEl: document.querySelector('#homeCardScene .px-3d-shadow'),
      flipToBackBtn: document.getElementById('homeCardFlipBack'),
      flipToFrontBtn: document.getElementById('homeCardFlipFront'),
      baseZ: 96,
      baseScale: 0.92,
      useScrollCoupling: true,
    });
    window.__darkCardCtrl = cardCtrl;

    // Cursor spotlight on #homeHwPanel
    const hwPanel = document.getElementById('homeHwPanel');
    if (hwPanel && finePointer && !reducedMotion) {
      hwPanel.addEventListener('pointermove', (e) => {
        const r = hwPanel.getBoundingClientRect();
        hwPanel.style.setProperty('--pmx', `${(e.clientX - r.left).toFixed(0)}px`);
        hwPanel.style.setProperty('--pmy', `${(e.clientY - r.top).toFixed(0)}px`);
      }, { passive: true });
    }

    const cardPresetTrack = document.getElementById('homeCardPresets');
    const seatTrack = document.getElementById('homeSeatTabs');
    const tierTrack = document.getElementById('homeTierTabs');
    const cardPresetSpring = attachSpringSegmented(cardPresetTrack);
    const seatSpring = attachSpringSegmented(seatTrack);
    const tierSpring = attachSpringSegmented(tierTrack);

    cardPresetTrack?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-card-scene]');
      if (!btn) return;
      cardPresetTrack.querySelectorAll('.uv-radio-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      cardPresetSpring.sync(false);
      const spec = SCENE_MAP[btn.getAttribute('data-card-scene')];
      if (!spec) return;
      cardCtrl.impulse(210, -40);
      scrambleDecode(document.getElementById('homeCardLock'), spec.lock, 300);
      scrambleDecode(document.getElementById('homeCardAmt'), spec.amt, 280);
      scrambleDecode(document.getElementById('homeCardPan'), spec.pan, 400);
    });

    let seats = 5;
    let tier = 'standard';
    const feeOdo = createOdometer(document.getElementById('homeAmortizedFee'), '$0.52');

    function updateAmortized() {
      const base = tier === 'tier8' ? 1.1 : 2.6;
      feeOdo.set(`$${(base / seats).toFixed(2)}`);
      cardCtrl.impulse(95, -18);
    }

    seatTrack?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-seat]');
      if (!btn) return;
      seatTrack.querySelectorAll('.uv-radio-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      seatSpring.sync(false);
      seats = Number(btn.getAttribute('data-seat') || 5);
      updateAmortized();
    });

    tierTrack?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tier]');
      if (!btn) return;
      tierTrack.querySelectorAll('.uv-radio-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      tierSpring.sync(false);
      tier = btn.getAttribute('data-tier') || 'standard';
      updateAmortized();
    });

    const sw = document.getElementById('homeProviderSwitch');
    const swLabel = document.getElementById('homeProviderLabel');
    const envEl = document.getElementById('homeEnvSnippet');
    const envBar = envEl?.parentElement;
    const copyEnvBtn = document.getElementById('homeCopyEnvBtn');

    function syncEnv() {
      const isCloud = !!sw?.checked;
      if (swLabel) {
        swLabel.textContent = isCloud
          ? '启用云端 72h 自动履约（当前：已开启 subrail）'
          : '启用云端 72h 自动履约（当前：本地离线 manual）';
      }
      if (envEl) {
        const nextText = isCloud
          ? 'FULFILLMENT_PROVIDER=subrail · SUBRAIL_API_KEY=sk_test_demo'
          : 'FULFILLMENT_PROVIDER=manual · SEED_DEMO=true';
        scrambleDecode(envEl, nextText, 320);
      }
      if (envBar) {
        envBar.classList.remove('is-sweeping');
        void envBar.offsetWidth;
        envBar.classList.add('is-sweeping');
      }
    }

    sw?.addEventListener('change', syncEnv);
    wireCopyButton(copyEnvBtn, () => envEl?.textContent || '');
  }

  /* -----------------------------------------------------------------------
     Lookup Dialog (closedby="any" + Modern Web Guidance Backdrop Fallback)
     ----------------------------------------------------------------------- */
  function initLookupAndHealth() {
    const dlg = document.getElementById('lookupDialog');
    const openBtn = document.getElementById('openLookupBtn');
    const closeBtn = document.getElementById('closeLookupBtn');
    const cancelBtn = document.getElementById('cancelLookupBtn');
    const modalForm = document.getElementById('modalLookupForm');
    const modalInput = document.getElementById('modalTokenInput');
    const inlineForm = document.getElementById('inlineLookupForm');
    const inlineInput = document.getElementById('inlineTokenInput');

    function navigateToToken(raw) {
      const tok = String(raw || '').trim().replace(/^.*\/r\//, '').replace(/[^A-Za-z0-9._-]/g, '');
      if (tok) window.location.href = `/r/${encodeURIComponent(tok)}`;
    }

    openBtn?.addEventListener('click', () => {
      if (dlg && !dlg.open) dlg.showModal();
    });
    closeBtn?.addEventListener('click', () => dlg?.close());
    cancelBtn?.addEventListener('click', () => dlg?.close());

    if (dlg && !('closedBy' in HTMLDialogElement.prototype)) {
      dlg.addEventListener('click', (e) => {
        if (e.target !== dlg) return;
        const r = dlg.getBoundingClientRect();
        const inside = r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right;
        if (!inside) dlg.close();
      });
    }

    modalForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      navigateToToken(modalInput?.value);
    });

    inlineForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      navigateToToken(inlineInput?.value);
    });

    fetch('/healthz')
      .then((r) => r.json())
      .then((h) => {
        const badge = document.getElementById('homeHealthBadge');
        const heroLine = document.getElementById('heroHealthLine');
        if (h?.ok) {
          const eng = String(h.storage_engine || 'sqlite').toUpperCase();
          const mode = h.active_provider?.mode || 'offline_self_hosted';
          if (badge) badge.textContent = `${eng} · ${mode}`;
          if (heroLine) heroLine.textContent = `网关在线 · ${eng} 幂等锁就绪`;
        }
      })
      .catch(() => {});
  }

  /* -----------------------------------------------------------------------
     Lenis-Style Damped Inertial Smooth Wheel Scroll + Scroll Choreography
     Eliminates clunky Windows wheel stepping + drives 60fps depth, ScrollExpand,
     Chameleon Topbar, Scroll-Coupled 3D Card Pitch, and Progressive Reveals
     ----------------------------------------------------------------------- */
  function initScrollPhysicsAndChoreography() {
    const headerEl = document.getElementById('topHeader');
    const progressEl = document.getElementById('scrollProgressBar');
    const heroHead = document.querySelector('.gw-hero-head');
    const workbench = document.getElementById('heroWorkbench');
    const darkBand = document.getElementById('card-hardware');
    const hwPanel = document.getElementById('homeHwPanel');
    const navLinks = Array.from(document.querySelectorAll('#topNavLinks a[data-nav-section]'));
    const sections = ['preflight-studio', 'card-hardware', 'demos-and-repos']
      .map((id) => ({ id, el: document.getElementById(id) }))
      .filter((s) => s.el);

    if (!reducedMotion) {
      document.documentElement.classList.add('js-kinetic');
      const reveals = document.querySelectorAll('[data-reveal]');
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              en.target.classList.add('is-revealed');
              io.unobserve(en.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
      );
      reveals.forEach((el) => io.observe(el));
    }

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smoothstep = (e0, e1, x) => {
      const t = clamp01((x - e0) / (e1 - e0 || 1e-6));
      return t * t * (3 - 2 * t);
    };

    function applyScrollEffects(y) {
      const vh = window.innerHeight || 900;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      const docProgress = clamp01(y / maxScroll);
      if (progressEl) {
        progressEl.style.transform = `scaleX(${docProgress.toFixed(4)})`;
      }

      // Chameleon Topbar switches to obsidian dark glass while over #card-hardware
      if (headerEl && darkBand) {
        const dr = darkBand.getBoundingClientRect();
        const overDark = dr.top <= 58 && dr.bottom >= 58;
        headerEl.classList.toggle('is-dark-nav', overDark);
      }

      // Highlight active topbar nav section
      let currentSec = '';
      for (const s of sections) {
        const r = s.el.getBoundingClientRect();
        if (r.top <= vh * 0.48 && r.bottom >= 100) currentSec = s.id;
      }
      navLinks.forEach((a) => {
        a.classList.toggle('is-active', a.getAttribute('data-nav-section') === currentSec);
      });

      if (reducedMotion) return;

      // 1. Hero Recede & Subtle 3D Workbench Lift as user scrolls down
      const heroP = smoothstep(0, vh * 0.72, y);
      if (heroHead) {
        heroHead.style.transform = `translate3d(0, ${(-heroP * 34).toFixed(1)}px, 0) scale(${(1 - heroP * 0.035).toFixed(4)})`;
        heroHead.style.opacity = `${(1 - heroP * 0.72).toFixed(3)}`;
      }
      if (workbench) {
        workbench.style.transform = `perspective(1400px) rotateX(${(heroP * 3.8).toFixed(2)}deg) translate3d(0, ${(-heroP * 14).toFixed(1)}px, 0) scale(${(1 - heroP * 0.024).toFixed(4)})`;
      }

      // 2. Dark Hardware Stage: Apple-Keynote ScrollExpand Frame + Scroll-Coupled 3D Card Sweep
      if (darkBand) {
        const r = darkBand.getBoundingClientRect();
        const enterP = smoothstep(vh * 0.96, vh * 0.14, r.top);
        const isDesktop = window.innerWidth >= 1024;
        if (isDesktop) {
          const insetX = (1 - enterP) * 4.5;
          const radius = (1 - enterP) * 26;
          darkBand.style.clipPath =
            enterP >= 0.995
              ? 'none'
              : `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`;
        } else {
          darkBand.style.clipPath = 'none';
        }

        // Scroll-coupled 3D card sweep as dark stage glides into center
        const centerOffset = (r.top + r.height * 0.5 - vh * 0.5) / vh; // +1 below, 0 center, -1 above
        const clamped = Math.max(-1, Math.min(1, centerOffset));
        darkCardScrollPitch.rx = clamped * 11;
        darkCardScrollPitch.ry = -clamped * 14;
        darkCardScrollPitch.ty = clamped * 24;
        window.__darkCardCtrl?.updateOptics?.();

        if (hwPanel) {
          hwPanel.style.transform = `translate3d(0, ${(clamped * 18).toFixed(1)}px, 0)`;
        }
      }
    }

    // Damped Inertial Smooth Wheel Scrolling (Desktop fine-pointer, skips reducedMotion & inner scrollables)
    let curY = window.scrollY;
    let targetY = window.scrollY;
    let wheelRaf = 0;
    let lastTs = 0;
    let isSmoothAnimating = false;

    function maxScrollY() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function stepSmoothScroll(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const diff = targetY - curY;
      // Exponential critically-damped glide (feels like Lenis / macOS inertial trackpad)
      const alpha = 1 - Math.exp(-10.5 * dt);
      curY += diff * alpha;

      if (Math.abs(targetY - curY) < 0.45) {
        curY = targetY;
        window.scrollTo(0, Math.round(curY));
        applyScrollEffects(curY);
        isSmoothAnimating = false;
        wheelRaf = 0;
        return;
      }

      window.scrollTo(0, curY);
      applyScrollEffects(curY);
      wheelRaf = requestAnimationFrame(stepSmoothScroll);
    }

    function kickSmoothScroll() {
      if (reducedMotion) {
        window.scrollTo(0, targetY);
        applyScrollEffects(targetY);
        return;
      }
      isSmoothAnimating = true;
      if (!wheelRaf) {
        lastTs = performance.now();
        wheelRaf = requestAnimationFrame(stepSmoothScroll);
      }
    }

    if (!reducedMotion && finePointer) {
      window.addEventListener(
        'wheel',
        (e) => {
          if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
          if (document.querySelector('dialog[open]')) return;
          // Allow native scrolling inside scrollable inputs/code boxes
          const scrollable = e.target.closest('textarea, .gw-code-block, .gw-env-bar');
          if (scrollable && scrollable.scrollHeight > scrollable.clientHeight + 2) return;

          e.preventDefault();
          if (!isSmoothAnimating) {
            curY = window.scrollY;
            targetY = curY;
          }
          const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
          targetY = Math.max(0, Math.min(maxScrollY(), targetY + delta * 1.05));
          kickSmoothScroll();
        },
        { passive: false }
      );
    }

    // Intercept anchor link clicks for buttery smooth inertial glide
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (!href || href === '#') return;
        const target = href === '#top' ? null : document.querySelector(href);
        e.preventDefault();
        curY = window.scrollY;
        targetY = target
          ? Math.max(0, Math.min(maxScrollY(), target.getBoundingClientRect().top + window.scrollY - 68))
          : 0;
        kickSmoothScroll();
      });
    });

    // Sync cleanly when user drags scrollbar or uses keyboard
    let nativeRaf = 0;
    window.addEventListener(
      'scroll',
      () => {
        if (!isSmoothAnimating) {
          curY = window.scrollY;
          targetY = curY;
        }
        if (!nativeRaf) {
          nativeRaf = requestAnimationFrame(() => {
            nativeRaf = 0;
            applyScrollEffects(window.scrollY);
          });
        }
      },
      { passive: true }
    );

    window.addEventListener('resize', () => applyScrollEffects(window.scrollY), { passive: true });
    applyScrollEffects(window.scrollY);
  }

  initHeroWorkbench();
  initPreflightStudio();
  initCardAtelier();
  initLookupAndHealth();
  initScrollPhysicsAndChoreography();
})();

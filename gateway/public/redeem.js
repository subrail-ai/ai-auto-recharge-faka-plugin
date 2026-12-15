(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const qs = new URLSearchParams(window.location.search);

  const I18N = {
    'zh-CN': {
      brandName: '自助核销中心',
      brandSub: '单次凭证核销',
      backShowcase: '← 2.5D 展台',
      monoKickerDirect: 'SINGLE-SCOPE PREFLIGHT RAIL',
      monoKickerCard: 'MERCHANT-LOCKED REUSABLE CARD',
      lookupTitle: '输入您的兑换凭证',
      lookupSub: '仅校验单次核销权限，无需登录店铺账号，15 秒自助完成提取。',
      lookupLabel: '兑换码 / 链接凭证',
      lookupBtn: '查询核销券',
      actionHeading: '安全核销提取',
      actionSub: '离线通过核验后立即执行或入队，高权限密钥全程隔离在服务端。',
      credLead: '目标账号凭据',
      fillSample: '填入安全示例',
      howTo: '如何提取？',
      simActive: '演练：模拟已有生效订阅，验证 $0.00 离线预检拦截',
      preflightBtn: '离线体检 ($0)',
      redeemBtn: '立即自助核销提取',
      redeemSettledDemo: '已核销完成 · 点击重新演练',
      redeemSettledProd: '已完成核销',
      preflightTitle: '离线合规预检结果',
      manualStrong: '续费边界提醒',
      manualDesc: '当前订阅平台不支持自动关闭次月续费，激活成功后请在官方账单设置内手动取消续费。',
      polDomainK: '锁定使用商户',
      polBufferK: '汇率与税费缓冲',
      polReuseK: '单卡复用配额',
      polReuseV: '0 续充费 · 稳刷 5–6 号',
      support: '7×24 商户售后支持',
      expiry: '单次作用域凭证 · 本地脱敏校验',
      guideTitle: '如何 10 秒安全获取充值凭据',
      guideSub: '全程无需向任何人交出账号登录密码或二次验证码，单次凭证仅用于当笔开通或续费。',
      spec1Val: '$0.00',
      spec1Desc: '已订阅账号拦截不扣费',
      spec2Val: 'NO PASSWORD',
      spec2Desc: '免交主密码，单笔有效',
      spec3AutoVal: 'AUTO CANCEL',
      spec3AutoDesc: '旁路自动关闭次月续费',
      spec3CardVal: 'CLOSE ANYTIME',
      spec3CardDesc: '用完随时关卡，未用余额原路退回',
      spec3ManualVal: 'MANUAL CANCEL',
      spec3ManualDesc: '激活后请在账单页手动关续费',
      captionDirectIdle: 'PREFLIGHT SHIELD · $0.00 RISK GATE',
      captionDirectPass: 'PREFLIGHT PASSED · READY TO FULFILL',
      captionDirectDone: 'VERIFIED · PASS ACTIVATED',
      captionCardIdle: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
      captionCardDone: 'CARD ISSUED · SINGLE-MERCHANT LOCK ACTIVE',
      demoRibbonLbl: '演示凭证',
      copyInitial: '复制卡号',
      copyEnd: '已复制!',
      cardIssuedTitle: '单商户锁虚拟卡已签发',
      passActivatedTitle: '核销激活成功',
      passQueuedTitle: '已通过离线预检并进入本地待发队列',
      directDoneSummary: '已完成直充离线核验与交付（本地沙盒模式）。',
      directManualSummary: '已完成直充核验（本地模式），激活后请在官方账单页手动关闭自动续费。',
      queuedSummary: '凭据已通过离线预检并进入自托管待履约队列。',
      notFoundErr: (tok) => `未找到凭证 "${tok}"，请检查链接是否完整。`,
      checks: {
        json_valid: (ok) => (ok ? 'ChatGPT 会话 JSON 格式合法' : '未识别到有效的 ChatGPT 会话 JSON，请从一键获取页全选复制'),
        token_present: (ok) => (ok ? '已检测到账号登录令牌（不含登录密码）' : '缺少有效登录令牌，请确认已登录 ChatGPT 官网后重新复制'),
        jwt_exp: (ok) => (ok ? '登录会话在有效期内' : '登录会话已过期（$0.00 未扣费），请刷新官方会话页重新复制'),
        existing_sub: (ok) => (ok ? '当前账号无生效订阅冲突' : '检测到已有生效会员，已为您拦截防重扣（$0.00）'),
        claude_prefix: (ok) => (ok ? '已从粘贴内容提取到 Claude 登录凭证' : '未找到 Claude 登录凭证，请用 Cookie-Editor 导出 JSON 后完整粘贴'),
        claude_len: (ok) => (ok ? 'Claude 登录凭证完整度达标' : 'Claude 登录凭证不完整，请重新导出粘贴'),
        cookie_size: (ok) => (ok ? 'Google Cookie 体积符合 ≤256KB 上限' : 'Google Cookie 超过 256KB 上限'),
        cookie_keys: (ok) => (ok ? '已识别 Google / Gemini 核心登录状态（不含密码）' : '未检测到 Gemini 登录态，请先登录 gemini.google.com 后再导出 JSON'),
        grok_sso: (ok) => (ok ? '已识别 SuperGrok sso 登录凭证（不含密码）' : '未检测到 Grok 登录信息，请在 grok.com 登录后导出 JSON'),
        grok_autocancel: () => '旁路自动取消续费保护已就绪',
        x_auth: (ok) => (ok ? '已识别 X (Twitter) 登录凭证' : '未检测到 X 登录凭证，请在 x.com 登录后导出 JSON'),
        hermes_session: (ok) => (ok ? '已识别 Nous Hermes 登录凭证' : '请导出 Nous Cookie JSON 或粘贴 email----link'),
        devin_session: (ok) => (ok ? '已识别 Devin 工作区登录凭证' : '请导出 Devin 登录凭证（>=16 字符）'),
        manual_cancel_notice: () => '激活后请在官方账单页手动关闭次月自动续费',
        format: () => '凭据格式校验通过',
        non_empty: (ok) => (ok ? '凭据载荷已填写' : '请先粘贴导出的登录信息再继续'),
        card_scene_ready: () => '单商户锁虚拟卡免交密码，就绪可签发'
      },
      demoChips: {
        rdm_demo_chatgpt_direct: 'ChatGPT 直充',
        rdm_demo_claude_manual: 'Claude 直充',
        rdm_demo_gemini_pro: 'Gemini 直充',
        rdm_demo_grok_super: 'Grok 直充',
        rdm_demo_cursor_card72h: 'Cursor 专用卡'
      },
      subFallbacks: {
        chatgpt: '一键打开官方会话页全选复制即可，不支持账号密码。已订阅号 $0.00 自动拦截，旁路关续费。',
        claude: '无需找 sk-ant-sid 字段名：安装 Cookie-Editor 后在 claude.ai 一键 Export JSON 整段粘贴，系统自动提取。',
        gemini: '在 gemini.google.com 用 Cookie-Editor 一键 Export JSON 整段粘贴，系统自动裁剪无关 Cookie 至 ≤256KB。',
        grok: '在 grok.com 登录并使用 Cookie-Editor 一键 Export JSON 整段粘贴，激活后自动关闭次月续费。',
        cursor: '免交账号密码！一键领取锁定 cursor.com 的专用虚拟卡，含美国免税账单地址与邮编 97201，续充 0 费，用完随时关卡退余额。'
      }
    },
    en: {
      brandName: 'Redemption Portal',
      brandSub: 'Single-Scope',
      backShowcase: '← 2.5D Gallery',
      monoKickerDirect: 'SINGLE-SCOPE PREFLIGHT RAIL',
      monoKickerCard: 'MERCHANT-LOCKED REUSABLE CARD',
      lookupTitle: 'Enter your voucher token',
      lookupSub: 'Single-scope verification with zero store login required. Completes in 15 seconds.',
      lookupLabel: 'Voucher code / token',
      lookupBtn: 'Lookup voucher',
      actionHeading: 'Verified Pass Redemption',
      actionSub: 'Runs offline credential preflight before queuing or fulfilling; API keys stay server-side.',
      credLead: 'Account credential',
      fillSample: 'Fill safe sample',
      howTo: 'How to extract?',
      simActive: 'Dry-run: simulate an active subscription to test $0.00 preflight block',
      preflightBtn: 'Offline Preflight ($0)',
      redeemBtn: 'Redeem pass now',
      redeemSettledDemo: 'Redeemed · Run demo again',
      redeemSettledProd: 'Redeemed',
      preflightTitle: 'Offline preflight report',
      manualStrong: 'Renewal boundary notice',
      manualDesc: 'Auto-cancel is unsupported on this provider. Cancel auto-renewal manually in account billing.',
      polDomainK: 'Locked merchant',
      polBufferK: 'FX & tax cushion',
      polReuseK: 'Card reuse allowance',
      polReuseV: '$0 top-up fee · 5–6 accounts',
      support: '24/7 Merchant Support',
      expiry: 'Single-scope token · Local redaction',
      guideTitle: 'Extract account credentials safely in 10s',
      guideSub: 'Never share login passwords or 2FA secrets. Scoped session credentials apply once.',
      spec1Val: '$0.00',
      spec1Desc: 'Preflight shield blocks active plans at zero debit',
      spec2Val: 'NO PASSWORD',
      spec2Desc: 'Zero password handoff · single-order token',
      spec3AutoVal: 'AUTO CANCEL',
      spec3AutoDesc: 'Sidecar disables auto-renewal after top-up',
      spec3CardVal: 'CLOSE ANYTIME',
      spec3CardDesc: 'Close card anytime to refund unused funds',
      spec3ManualVal: 'MANUAL CANCEL',
      spec3ManualDesc: 'Disable renewal manually in provider billing',
      captionDirectIdle: 'PREFLIGHT SHIELD · $0.00 RISK GATE',
      captionDirectPass: 'PREFLIGHT PASSED · READY TO FULFILL',
      captionDirectDone: 'VERIFIED · PASS ACTIVATED',
      captionCardIdle: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
      captionCardDone: 'CARD ISSUED · SINGLE-MERCHANT LOCK ACTIVE',
      demoRibbonLbl: 'DEMO VOUCHERS',
      copyInitial: 'Copy PAN',
      copyEnd: 'Copied!',
      cardIssuedTitle: 'Merchant-Locked Virtual Card Issued',
      passActivatedTitle: 'Pass Activated',
      passQueuedTitle: 'Preflight Passed & Queued Locally',
      directDoneSummary: 'Direct fulfillment verified cleanly (offline self-hosted demo mode).',
      directManualSummary: 'Verified in demo mode. Remember to cancel auto-renewal manually in account billing.',
      queuedSummary: 'Credential passed offline preflight and entered your self-hosted fulfillment queue.',
      notFoundErr: (tok) => `Voucher "${tok}" not found. Check that your link is complete.`,
      checks: {
        json_valid: (ok) => (ok ? 'Valid ChatGPT Session JSON structure' : 'Invalid JSON — use the 1-click session link above and copy all text'),
        token_present: (ok) => (ok ? 'Session token detected (password-free)' : 'Missing login token — ensure you are signed in before copying'),
        jwt_exp: (ok) => (ok ? 'Session token is active and unexpired' : 'Session token expired ($0.00 deducted) — refresh and copy again'),
        existing_sub: (ok) => (ok ? 'No conflicting active subscription detected' : 'Active subscription detected — blocked at $0.00 debit'),
        claude_prefix: (ok) => (ok ? 'Claude sessionKey extracted cleanly' : 'Missing Claude sessionKey — export via Cookie-Editor JSON on claude.ai'),
        claude_len: (ok) => (ok ? 'Claude token completeness verified' : 'Claude session token looks truncated'),
        cookie_size: (ok) => (ok ? 'Google Cookie payload fits within 256KB' : 'Cookie export exceeds 256KB'),
        cookie_keys: (ok) => (ok ? 'Google / Gemini login session located' : 'Missing Gemini login cookies — export on gemini.google.com while signed in'),
        grok_sso: (ok) => (ok ? 'SuperGrok sso session located' : 'Missing Grok sso cookie — export on grok.com while signed in'),
        grok_autocancel: () => 'Sidecar auto-cancel renewal hook is armed',
        x_auth: (ok) => (ok ? 'X account session cookie verified' : 'Missing auth_token from x.com'),
        hermes_session: (ok) => (ok ? 'Nous Hermes session verified' : 'Provide Nous Cookie JSON or email----link'),
        devin_session: (ok) => (ok ? 'Devin workspace session verified' : 'Provide Devin session export (>= 16 chars)'),
        manual_cancel_notice: () => 'Manual renewal cancellation required in billing after activation',
        format: () => 'Credential syntax verified',
        non_empty: (ok) => (ok ? 'Credential payload present' : 'Paste your exported session JSON or cookie text first'),
        card_scene_ready: () => 'No account password required for merchant-locked card'
      },
      demoChips: {
        rdm_demo_chatgpt_direct: 'ChatGPT Direct',
        rdm_demo_claude_manual: 'Claude Direct',
        rdm_demo_gemini_pro: 'Gemini Direct',
        rdm_demo_grok_super: 'Grok Direct',
        rdm_demo_cursor_card72h: 'Cursor Card'
      },
      subFallbacks: {
        chatgpt: 'Open the 1-click session URL, copy all & paste. No password needed; blocks existing plans at $0.00.',
        claude: 'Zero field hunting: export JSON with Cookie-Editor on claude.ai and paste the full clipboard.',
        gemini: 'Export Google Cookies JSON on gemini.google.com; non-Google cookies are pruned cleanly under 256KB.',
        grok: 'Export Cookies JSON on grok.com and paste the whole output; sidecar auto-cancel arms automatically.',
        cursor: 'Locked to cursor.com with +10% tax/FX cushion and US tax-free billing ZIP 97201. Top up at $0 fee and close anytime to refund unused balance.'
      }
    },
    ru: {
      brandName: 'Центр выдачи',
      brandSub: 'Одноразовый токен',
      backShowcase: '← 2.5D Витрина',
      monoKickerDirect: 'SINGLE-SCOPE PREFLIGHT RAIL',
      monoKickerCard: 'MERCHANT-LOCKED REUSABLE CARD',
      lookupTitle: 'Введите код ваучера',
      lookupSub: 'Проверка одноразового токена без входа в магазин занимает 15 секунд.',
      lookupLabel: 'Код или токен ваучера',
      lookupBtn: 'Проверить ваучер',
      actionHeading: 'Активация заказа',
      actionSub: 'Офлайн-проверка данных до списания; приватные ключи остаются на сервере.',
      credLead: 'Данные аккаунта',
      fillSample: 'Вставить пример',
      howTo: 'Как получить?',
      simActive: 'Тест: симуляция активной подписки (блокировка без списания $0)',
      preflightBtn: 'Офлайн-проверка ($0)',
      redeemBtn: 'Активировать сейчас',
      redeemSettledDemo: 'Активировано · Повторить демо',
      redeemSettledProd: 'Активировано',
      preflightTitle: 'Отчет предпроверки',
      manualStrong: 'Напоминание о продлении',
      manualDesc: 'Автоотмена продления не поддерживается; отключите автосписание в настройках аккаунта.',
      polDomainK: 'Привязка мерчанта',
      polBufferK: 'Буфер налогов и FX',
      polReuseK: 'Повторное пополнение',
      polReuseV: '$0 комиссия · 5–6 аккаунтов',
      support: 'Поддержка продавца 24/7',
      expiry: 'Одноразовый токен · Маскирование',
      guideTitle: 'Как безопасно получить токен за 10 сек',
      guideSub: 'Пароль и коды 2FA не требуются. Токен используется однократно.',
      spec1Val: '$0.00',
      spec1Desc: 'Офлайн-щит блокирует повторное списание',
      spec2Val: 'NO PASSWORD',
      spec2Desc: 'Без передачи пароля · токен одного заказа',
      spec3AutoVal: 'AUTO CANCEL',
      spec3AutoDesc: 'Автоотмена продления после активации',
      spec3CardVal: 'CLOSE ANYTIME',
      spec3CardDesc: 'Закройте карту в любой момент — остаток вернётся на баланс',
      spec3ManualVal: 'MANUAL CANCEL',
      spec3ManualDesc: 'Отключите автопродление в биллинге сервиса',
      captionDirectIdle: 'PREFLIGHT SHIELD · $0.00 RISK GATE',
      captionDirectPass: 'PREFLIGHT PASSED · READY TO FULFILL',
      captionDirectDone: 'VERIFIED · PASS ACTIVATED',
      captionCardIdle: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
      captionCardDone: 'CARD ISSUED · SINGLE-MERCHANT LOCK ACTIVE',
      demoRibbonLbl: 'ДЕМО-ВАУЧЕРЫ',
      copyInitial: 'Копировать',
      copyEnd: 'Скопировано!',
      cardIssuedTitle: 'Виртуальная карта выпущена',
      passActivatedTitle: 'Активация выполнена',
      passQueuedTitle: 'Проверка пройдена · заказ в очереди',
      directDoneSummary: 'Проверка и выдача выполнены успешно (офлайн демо-режим).',
      directManualSummary: 'Активировано в демо-режиме. Отключите автопродление вручную в биллинге.',
      queuedSummary: 'Данные прошли офлайн-проверку и добавлены в локальную очередь выдачи.',
      notFoundErr: (tok) => `Ваучер "${tok}" не найден. Проверьте ссылку.`,
      checks: {
        json_valid: (ok) => (ok ? 'Структура Session JSON корректна' : 'Некорректный формат Session JSON'),
        token_present: (ok) => (ok ? 'Токен доступа обнаружен (без пароля)' : 'Отсутствует токен сессии'),
        jwt_exp: (ok) => (ok ? 'Срок действия токена действителен' : 'Токен истёк ($0.00 списано) — обновите и вставьте снова'),
        existing_sub: (ok) => (ok ? 'Конфликтующих подписок не найдено' : 'Найдена активная подписка — блокировка ($0.00)'),
        claude_prefix: (ok) => (ok ? 'Сессия Claude извлечена автоматически' : 'Экспортируйте Cookie-Editor JSON на claude.ai целиком'),
        claude_len: (ok) => (ok ? 'Длина токена Claude корректна' : 'Токен слишком короткий'),
        cookie_size: (ok) => (ok ? 'Размер Google Cookie в пределах 256 КБ' : 'Превышен лимит 256 КБ'),
        cookie_keys: (ok) => (ok ? 'Ключи входа Gemini / Google подтверждены' : 'Не найдены куки Google — экспортируйте на gemini.google.com'),
        grok_sso: (ok) => (ok ? 'Сессия SuperGrok sso обнаружена' : 'Отсутствует кука sso — экспортируйте на grok.com'),
        grok_autocancel: () => 'Автоотмена продления активна',
        x_auth: (ok) => (ok ? 'Токен входа X подтверждён' : 'Отсутствует auth_token с x.com'),
        hermes_session: (ok) => (ok ? 'Сессия Nous Hermes подтверждена' : 'Вставьте Cookie JSON или email----link'),
        devin_session: (ok) => (ok ? 'Сессия Devin подтверждена' : 'Некорректная сессия Devin'),
        manual_cancel_notice: () => 'После активации отключите автопродление в настройках биллинга',
        format: () => 'Синтаксис данных подтвержден',
        non_empty: (ok) => (ok ? 'Данные аккаунта введены' : 'Вставьте экспортированный JSON или токен'),
        card_scene_ready: () => 'Пароль аккаунта не требуется для карты с привязкой'
      },
      demoChips: {
        rdm_demo_chatgpt_direct: 'ChatGPT Прямое',
        rdm_demo_claude_manual: 'Claude Прямое',
        rdm_demo_gemini_pro: 'Gemini Прямое',
        rdm_demo_grok_super: 'Grok Прямое',
        rdm_demo_cursor_card72h: 'Cursor Карта'
      },
      subFallbacks: {
        chatgpt: 'Откройте ссылку сессии в 1 клик, скопируйте всё без пароля и вставьте ниже.',
        claude: 'Экспортируйте JSON через Cookie-Editor на claude.ai целиком — ключ извлечётся сам.',
        gemini: 'Экспортируйте JSON на gemini.google.com — система сама обрежет лишнее до 256 КБ.',
        grok: 'Экспортируйте JSON на grok.com целиком; автоотмена продления включится сама.',
        cursor: 'Привязка к cursor.com + буфер +10% FX + адрес США без налога (97201). Пополнение 0%, остаток возвращается при закрытии.'
      }
    },
    es: {
      brandName: 'Centro de Canje',
      brandSub: 'Ámbito único',
      backShowcase: '← Galería 2.5D',
      monoKickerDirect: 'SINGLE-SCOPE PREFLIGHT RAIL',
      monoKickerCard: 'MERCHANT-LOCKED REUSABLE CARD',
      lookupTitle: 'Introduce tu código de canje',
      lookupSub: 'Validación de un solo uso sin iniciar sesión en la tienda, en 15 segundos.',
      lookupLabel: 'Código o token de cupón',
      lookupBtn: 'Buscar cupón',
      actionHeading: 'Canje Verificado',
      actionSub: 'Ejecuta verificación offline antes de procesar; las claves privadas permanecen en el servidor.',
      credLead: 'Credencial de cuenta',
      fillSample: 'Rellenar ejemplo',
      howTo: '¿Cómo obtener?',
      simActive: 'Simular suscripción activa (bloqueo sin cobro $0)',
      preflightBtn: 'Precheck offline ($0)',
      redeemBtn: 'Canjear ahora',
      redeemSettledDemo: 'Canjeado · Repetir demo',
      redeemSettledProd: 'Canjeado',
      preflightTitle: 'Resultado de verificación',
      manualStrong: 'Aviso de renovación',
      manualDesc: 'Cancelación automática no disponible aquí; desactiva la renovación en facturación.',
      polDomainK: 'Comercio bloqueado',
      polBufferK: 'Margen FX / impuestos',
      polReuseK: 'Reutilización',
      polReuseV: '$0 comisión · 5–6 cuentas',
      support: 'Soporte 24/7 del comercio',
      expiry: 'Token único · Validación local',
      guideTitle: 'Cómo obtener tu credencial en 10s',
      guideSub: 'Nunca compartas contraseñas ni códigos 2FA. La credencial se usa una sola vez.',
      spec1Val: '$0.00',
      spec1Desc: 'Bloqueo offline de cuentas ya suscritas sin cobro',
      spec2Val: 'NO PASSWORD',
      spec2Desc: 'Sin contraseña · token limitado a este pedido',
      spec3AutoVal: 'AUTO CANCEL',
      spec3AutoDesc: 'Cancela la renovación automática tras activar',
      spec3CardVal: 'CLOSE ANYTIME',
      spec3CardDesc: 'Cierra la tarjeta cuando quieras y recupera el saldo sobrante',
      spec3ManualVal: 'MANUAL CANCEL',
      spec3ManualDesc: 'Desactiva manualmente la renovación en facturación',
      captionDirectIdle: 'PREFLIGHT SHIELD · $0.00 RISK GATE',
      captionDirectPass: 'PREFLIGHT PASSED · READY TO FULFILL',
      captionDirectDone: 'VERIFIED · PASS ACTIVATED',
      captionCardIdle: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
      captionCardDone: 'CARD ISSUED · SINGLE-MERCHANT LOCK ACTIVE',
      demoRibbonLbl: 'CUPONES DEMO',
      copyInitial: 'Copiar',
      copyEnd: '¡Copiado!',
      cardIssuedTitle: 'Tarjeta virtual emitida',
      passActivatedTitle: 'Activación completada',
      passQueuedTitle: 'Verificación superada · en cola local',
      directDoneSummary: 'Verificación y entrega completadas (modo demo offline).',
      directManualSummary: 'Verificado en modo demo. Desactiva la renovación manual en facturación.',
      queuedSummary: 'La credencial superó el precheck offline y entró en la cola local.',
      notFoundErr: (tok) => `No se encontró el cupón "${tok}". Verifica el enlace.`,
      checks: {
        json_valid: (ok) => (ok ? 'Session JSON válido' : 'Session JSON inválido — usa el enlace superior y copia todo'),
        token_present: (ok) => (ok ? 'Token de sesión detectado (sin contraseña)' : 'Falta el token de sesión'),
        jwt_exp: (ok) => (ok ? 'Sesión vigente y sin expirar' : 'Sesión expirada ($0.00 cobrado) — actualiza y vuelve a copiar'),
        existing_sub: (ok) => (ok ? 'Sin suscripción activa en conflicto' : 'Suscripción activa detectada — bloqueo $0.00'),
        claude_prefix: (ok) => (ok ? 'Credencial Claude extraída automáticamente' : 'Exporta el JSON con Cookie-Editor en claude.ai'),
        claude_len: (ok) => (ok ? 'Longitud de credencial verificada' : 'Credencial de Claude incompleta'),
        cookie_size: (ok) => (ok ? 'Cookies de Google dentro del límite de 256 KB' : 'Las cookies superan 256 KB'),
        cookie_keys: (ok) => (ok ? 'Cookies de sesión de Gemini detectadas' : 'Faltan cookies de Google — exporta tras entrar a gemini.google.com'),
        grok_sso: (ok) => (ok ? 'Cookie sso de SuperGrok detectada' : 'Falta cookie sso — exporta desde grok.com'),
        grok_autocancel: () => 'Autocancelación de renovación activada',
        x_auth: (ok) => (ok ? 'Cookie de sesión de X verificada' : 'Falta auth_token de x.com'),
        hermes_session: (ok) => (ok ? 'Sesión de Nous Hermes verificada' : 'Pega Cookie JSON o email----link'),
        devin_session: (ok) => (ok ? 'Sesión de Devin verificada' : 'Sesión de Devin inválida'),
        manual_cancel_notice: () => 'Desactiva manualmente la renovación automática en facturación',
        format: () => 'Sintaxis de credencial verificada',
        non_empty: (ok) => (ok ? 'Credencial presente' : 'Pega primero tu exportación JSON o cookie'),
        card_scene_ready: () => 'No se requiere contraseña para tarjeta bloqueada por comercio'
      },
      demoChips: {
        rdm_demo_chatgpt_direct: 'ChatGPT Directo',
        rdm_demo_claude_manual: 'Claude Directo',
        rdm_demo_gemini_pro: 'Gemini Directo',
        rdm_demo_grok_super: 'Grok Directo',
        rdm_demo_cursor_card72h: 'Tarjeta Cursor'
      },
      subFallbacks: {
        chatgpt: 'Abre la URL de sesión en 1 clic, copia todo sin contraseña y pega abajo.',
        claude: 'Sin buscar campos: exporta JSON con Cookie-Editor en claude.ai y pega todo.',
        gemini: 'Exporta Cookies JSON en gemini.google.com; se recorta automáticamente bajo 256 KB.',
        grok: 'Exporta Cookies JSON en grok.com y pégalo entero; incluye autocancelación.',
        cursor: 'Bloqueada en cursor.com con +10% FX y ZIP sin impuestos 97201. Recarga $0 y cierra cuando quieras.'
      }
    }
  };

  let curLang = qs.get('lang') && I18N[qs.get('lang')] ? qs.get('lang') : 'zh-CN';
  let curSkin = qs.get('skin') && ['pure_gallery', 'swiss_ticket', 'obsidian_vault'].includes(qs.get('skin'))
    ? qs.get('skin')
    : 'pure_gallery';
  let currentToken = resolvePathToken();
  let currentVoucher = null;
  let lastCardData = null;
  let lastPreflightData = null;
  let lastResultData = null;
  let globalConfig = {};

  const NOVICE_GUIDES = {
    chatgpt: {
      shortcutUrl: 'https://chatgpt.com/api/auth/session',
      shortcutLabel: {
        'zh-CN': '1. 点此打开官网会话页 ↗',
        en: '1. Open Session Page ↗',
        ru: '1. Открыть сессию ↗',
        es: '1. Abrir sesión ↗'
      },
      title: {
        'zh-CN': 'ChatGPT Plus 3 步获取（免密码 · 全程 10 秒）',
        en: '3-Step ChatGPT Prep (No Password · 10s)',
        ru: '3 шага для ChatGPT (Без пароля · 10 сек)',
        es: '3 pasos para ChatGPT (Sin contraseña · 10s)'
      },
      steps: {
        'zh-CN': [
          '在电脑浏览器确保已登录 chatgpt.com 官网（不用退出）。',
          '点击上方蓝色按钮打开会话页（chatgpt.com/api/auth/session）。',
          '按 Ctrl+A 全选页面所有文字，Ctrl+C 复制，直接粘贴到下方输入框。'
        ],
        en: [
          'Sign in to chatgpt.com in your desktop browser.',
          'Click the button above to open chatgpt.com/api/auth/session.',
          'Select all text (Ctrl+A / Cmd+A), copy, and paste it below.'
        ],
        ru: [
          'Войдите в свой аккаунт на chatgpt.com в браузере ПК.',
          'Нажмите кнопку выше, чтобы открыть chatgpt.com/api/auth/session.',
          'Выделите весь текст (Ctrl+A), скопируйте и вставьте в поле ниже.'
        ],
        es: [
          'Inicia sesión en chatgpt.com desde el navegador de tu PC.',
          'Haz clic arriba para abrir chatgpt.com/api/auth/session.',
          'Selecciona todo (Ctrl+A), copia y pega el texto abajo.'
        ]
      },
      note: {
        'zh-CN': '',
        en: '',
        ru: '',
        es: ''
      },
      fallback: {
        'zh-CN': '若页面显示为空，请先去 chatgpt.com 刷新登录态再打开一次链接；或用 Cookie-Editor 导出全部 JSON 粘贴，系统同样支持自动提取。',
        en: 'If the page says {}, sign in on chatgpt.com first and reload the session URL, or export cookies via Cookie-Editor JSON.',
        ru: 'Если видите {}, сначала войдите на chatgpt.com и обновите страницу сессии.',
        es: 'Si ves {}, inicia sesión primero en chatgpt.com y recarga la página.'
      },
      sample: '{"accessToken":"eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjE5MDAwMDAwMDB9.demo_sample","account":{"plan_type":"free"}}',
      placeholder: '{"user":{"email":"..."},"accessToken":"eyJ..."}'
    },
    claude: {
      shortcutUrl: 'https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm',
      shortcutLabel: {
        'zh-CN': '免费插件 Cookie-Editor ↗',
        en: 'Get Cookie-Editor ↗',
        ru: 'Плагин Cookie-Editor ↗',
        es: 'Extensión Cookie-Editor ↗'
      },
      title: {
        'zh-CN': 'Claude 3 步获取（免看代码 · 自动提取）',
        en: '3-Step Claude Prep (Zero Coding)',
        ru: '3 шага для Claude (Автоизвлечение)',
        es: '3 pasos para Claude (Sin código)'
      },
      steps: {
        'zh-CN': [
          '在电脑浏览器打开 claude.ai 并登录你要充值的账号。',
          '点浏览器右上角 Cookie-Editor 插件 → 点右下角 Export → 选 Export as JSON。',
          '回到这里整段粘贴即可，系统会自动帮你挑出凭证，不用自己找 sk-ant-sid！'
        ],
        en: [
          'Open claude.ai on your desktop browser and sign in.',
          'Click the Cookie-Editor extension → Export → Export as JSON.',
          'Paste the entire clipboard below — your session token is extracted automatically.'
        ],
        ru: [
          'Откройте claude.ai на компьютере и войдите в аккаунт.',
          'Нажмите на иконку Cookie-Editor → Export → Export as JSON.',
          'Вставьте весь скопированный JSON ниже — нужный токен извлечётся сам.'
        ],
        es: [
          'Entra en claude.ai desde tu PC e inicia sesión.',
          'Abre Cookie-Editor → Export → Export as JSON.',
          'Pega todo el portapapeles abajo; extraeremos el token automáticamente.'
        ]
      },
      note: {
        'zh-CN': '提示：激活后请记得去 claude.ai 设置里的账单页手动关闭次月自动续费。',
        en: 'Reminder: cancel auto-renewal manually in Claude Billing after activation.',
        ru: 'Напоминание: после активации отключите автопродление в настройках Claude.',
        es: 'Aviso: desactiva la renovación automática en la facturación de Claude tras activar.'
      },
      fallback: {
        'zh-CN': '不用插件也可：在 claude.ai 按 F12 → Network(网络) → 刷新页面 → 右键任意请求点 Copy as cURL，整段粘贴到输入框即可自动识别。',
        en: 'No extension? Press F12 → Application → Cookies → claude.ai → copy sessionKey (or Copy as cURL from Network and paste here).',
        ru: 'Без плагина: F12 → Сеть → Скопировать как cURL и вставьте сюда целиком.',
        es: 'Sin extensión: pulsa F12 → Red → Copiar como cURL y pega todo aquí.'
      },
      sample: JSON.stringify([{ name: 'sessionKey', value: 'sk-ant-sid01-demo_clean_session_token_9876543210abcdef', domain: '.claude.ai' }], null, 2),
      placeholder: '粘贴 Cookie-Editor 导出的全部 JSON（系统自动提取，无需找字段）'
    },
    gemini: {
      shortcutUrl: 'https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm',
      shortcutLabel: {
        'zh-CN': '免费插件 Cookie-Editor ↗',
        en: 'Get Cookie-Editor ↗',
        ru: 'Плагин Cookie-Editor ↗',
        es: 'Extensión Cookie-Editor ↗'
      },
      title: {
        'zh-CN': 'Gemini 3 步获取（免密码 · 自动裁剪体积）',
        en: '3-Step Gemini Prep (Auto-Trimmed ≤256KB)',
        ru: '3 шага для Gemini (Автосжатие ≤256 КБ)',
        es: '3 pasos para Gemini (Recorte ≤256 KB)'
      },
      steps: {
        'zh-CN': [
          '在电脑浏览器打开 gemini.google.com 并登录需要升级的 Google 账号。',
          '点浏览器右上角 Cookie-Editor 插件 → Export → Export as JSON。',
          '直接整段粘贴到下方，本页会自动过滤无关数据并确认体积 ≤256KB。'
        ],
        en: [
          'Sign in to gemini.google.com on your desktop browser.',
          'Click Cookie-Editor → Export → Export as JSON.',
          'Paste the full JSON below; irrelevant cookies are pruned automatically under 256KB.'
        ],
        ru: [
          'Войдите в Google-аккаунт на gemini.google.com на компьютере.',
          'Откройте Cookie-Editor → Export → Export as JSON.',
          'Вставьте весь JSON ниже — лишние куки удалятся автоматически.'
        ],
        es: [
          'Inicia sesión en gemini.google.com desde tu PC.',
          'Abre Cookie-Editor → Export → Export as JSON.',
          'Pega todo el JSON abajo; recortaremos cookies sobrantes bajo 256 KB.'
        ]
      },
      note: {
        'zh-CN': '充值前建议：若该 Google 账号曾绑过旧/失效支付资料，请先去 pay.google.com 清理一下以免 Google 拒单（拒单不扣费）。',
        en: 'Tip: if your Google Payments profile has old declined cards on pay.google.com, remove them first.',
        ru: 'Совет: при наличии старых отклонённых карт на pay.google.com удалите их заранее.',
        es: 'Consejo: limpia tarjetas caducadas antiguas en pay.google.com antes de recargar.'
      },
      fallback: {
        'zh-CN': '无插件方法：在 gemini.google.com 按 F12 → Network(网络) → 刷新一下 → 右键任意请求 Copy as cURL 粘贴到这里，系统会自动转格式。',
        en: 'No extension? Press F12 → Network → Copy as cURL on any gemini.google.com request and paste the snippet here.',
        ru: 'Без плагина: F12 → Сеть → Скопировать как cURL и вставьте сюда.',
        es: 'Sin extensión: F12 → Red → Copiar como cURL y pega todo aquí.'
      },
      sample: JSON.stringify([
        { name: '__Secure-1PSID', value: 'g.a000demo_secure_1psid_sample_value_99887766', domain: '.google.com' },
        { name: 'SAPISID', value: 'demo_sapisid_value_11223344/A_B_C', domain: '.google.com' },
        { name: 'SID', value: 'g.a000demo_sid_sample_value', domain: '.google.com' }
      ], null, 2),
      placeholder: '粘贴在 gemini.google.com 用 Cookie-Editor 导出的全部 JSON...'
    },
    grok: {
      shortcutUrl: 'https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm',
      shortcutLabel: {
        'zh-CN': '免费插件 Cookie-Editor ↗',
        en: 'Get Cookie-Editor ↗',
        ru: 'Плагин Cookie-Editor ↗',
        es: 'Extensión Cookie-Editor ↗'
      },
      title: {
        'zh-CN': 'SuperGrok 3 步获取（免密码 · 自动识别）',
        en: '3-Step SuperGrok Prep (Cookie-Editor JSON)',
        ru: '3 шага для SuperGrok (Автоизвлечение)',
        es: '3 pasos para SuperGrok (Sin código)'
      },
      steps: {
        'zh-CN': [
          '在电脑浏览器打开 grok.com 并登录你要充值的账号。',
          '点 Cookie-Editor 插件 → Export → Export as JSON。',
          '回到本页直接整段粘贴，系统自动提取 sso 登录态，全程不含密码。'
        ],
        en: [
          'Sign in to grok.com in your desktop browser.',
          'Click Cookie-Editor → Export → Export as JSON.',
          'Paste the whole clipboard below — your sso session is verified locally.'
        ],
        ru: [
          'Войдите на grok.com на компьютере.',
          'Откройте Cookie-Editor → Export → Export as JSON.',
          'Вставьте JSON ниже — кука sso определится автоматически.'
        ],
        es: [
          'Entra a grok.com e inicia sesión en tu PC.',
          'Abre Cookie-Editor → Export → Export as JSON.',
          'Pega todo abajo — verificaremos tu cookie sso al instante.'
        ]
      },
      note: {
        'zh-CN': '',
        en: '',
        ru: '',
        es: ''
      },
      fallback: {
        'zh-CN': '无插件方法：在 grok.com 按 F12 → Network → 右键任意请求 Copy as cURL，整段粘贴即可。',
        en: 'No extension? Press F12 → Network → Copy as cURL on grok.com and paste here.',
        ru: 'Без плагина: F12 → Сеть → Скопировать как cURL и вставьте сюда.',
        es: 'Sin extensión: F12 → Red → Copiar como cURL y pega aquí.'
      },
      sample: JSON.stringify([
        { name: 'sso', value: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.demo_grok_sso_payload_123456', domain: '.grok.com' },
        { name: 'sso-rw', value: 'demo_grok_sso_rw_token_abcdef', domain: '.grok.com' }
      ], null, 2),
      placeholder: '粘贴在 grok.com 用 Cookie-Editor 导出的全部 JSON...'
    }
  };

  function getNoviceGuide(proto) {
    const p = String(proto || 'chatgpt').toLowerCase();
    if (NOVICE_GUIDES[p]) return NOVICE_GUIDES[p];
    if (p === 'xprem' || p === 'x') {
      return {
        ...NOVICE_GUIDES.grok,
        title: { 'zh-CN': 'X Premium 3 步获取（免密码）', en: '3-Step X Premium Prep', ru: '3 шага для X Premium', es: '3 pasos para X Premium' },
        steps: {
          'zh-CN': ['在电脑浏览器打开 x.com 并登录账号。', '点 Cookie-Editor → Export → Export as JSON。', '整段粘贴到下方，自动识别 auth_token 登录态。'],
          en: ['Sign in to x.com on desktop.', 'Click Cookie-Editor → Export → Export as JSON.', 'Paste full clipboard below.'],
          ru: ['Войдите на x.com на ПК.', 'Нажмите Cookie-Editor → Export as JSON.', 'Вставьте JSON ниже.'],
          es: ['Entra a x.com en PC.', 'Cookie-Editor → Export as JSON.', 'Pega todo abajo.']
        },
        sample: JSON.stringify([{ name: 'auth_token', value: '0123456789abcdef0123456789abcdef01234567', domain: '.x.com' }], null, 2),
        placeholder: '粘贴在 x.com 用 Cookie-Editor 导出的全部 JSON...'
      };
    }
    if (p === 'devin' || p === 'hermes') {
      const domain = p === 'devin' ? 'app.devin.ai' : 'chat.nousresearch.com';
      const sampleObj = p === 'hermes'
        ? JSON.stringify([{ name: 'nas-session', value: 'demo_nous_nas_session_token_9876543210', domain }], null, 2)
        : JSON.stringify([{ name: '__session', value: 'eyJ_demo_devin_session_token_9876543210', domain }], null, 2);
      return {
        ...NOVICE_GUIDES.grok,
        title: {
          'zh-CN': `${p === 'devin' ? 'Devin' : 'Nous Hermes'} 3 步获取`,
          en: `3-Step ${p === 'devin' ? 'Devin' : 'Hermes'} Prep`,
          ru: `3 шага для ${p}`,
          es: `3 pasos para ${p}`
        },
        steps: {
          'zh-CN': [`在电脑浏览器打开 ${domain} 并登录账号。`, '点 Cookie-Editor → Export → Export as JSON。', '整段粘贴到下方（Nous 也支持 邮箱----登录链接）。'],
          en: [`Sign in on ${domain}.`, 'Click Cookie-Editor → Export → Export as JSON.', 'Paste clipboard below.'],
          ru: [`Войдите на ${domain}.`, 'Cookie-Editor → Export as JSON.', 'Вставьте ниже.'],
          es: [`Entra a ${domain}.`, 'Cookie-Editor → Export as JSON.', 'Pega abajo.']
        },
        sample: sampleObj,
        placeholder: `粘贴来自 ${domain} 的 Cookie-Editor JSON...`
      };
    }
    return NOVICE_GUIDES.chatgpt;
  }

  function detectCredentialClient(protocol, rawText) {
    const p = String(protocol || 'chatgpt').toLowerCase();
    const s = String(rawText || '').trim();
    if (!s) return null;
    if (p === 'chatgpt') {
      if (s.startsWith('[')) {
        try {
          const arr = JSON.parse(s);
          if (Array.isArray(arr) && arr.some((c) => c && /next-auth\.session-token/i.test(String(c.name || '')))) {
            return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已从 Cookie JSON 自动识别 ChatGPT 登录会话（不含密码）' : '✓ ChatGPT session cookie detected (no password)' };
          }
        } catch {}
      }
      if (s.startsWith('{')) {
        try {
          const obj = JSON.parse(s);
          const tok = String(obj.accessToken || obj.sessionToken || obj.token || '').trim();
          const plan = String(obj?.account?.plan_type || obj?.plan_type || '').toLowerCase();
          if (plan === 'plus' || plan === 'pro' || plan === 'team') {
            return { ok: false, msg: curLang === 'zh-CN' ? `⚠ 检测到该账号已是 ${plan.toUpperCase()} 会员 · 提交将拦截且不会扣费` : `⚠ Account already has ${plan} plan ($0.00 block)` };
          }
          if (tok.length >= 16) {
            return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已识别 ChatGPT 官方会话 JSON（不含密码 · 自动关续费就绪）' : '✓ ChatGPT Session JSON recognized cleanly' };
          }
        } catch {}
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 请先点击上方“打开官网会话页”并全选复制完整 JSON 粘贴到这里' : '⚠ Open the ChatGPT session URL above and copy the complete JSON' };
    }
    if (p === 'claude') {
      if (/sk-ant-sid[0-9A-Za-z_-]{8,}/.test(s)) {
        return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已自动提取 Claude 登录凭证（已过滤多余字段，不含密码）' : '✓ Claude sessionKey extracted cleanly (no password)' };
      }
      if (s.includes('__Secure-1PSID') || s.includes('SAPISID')) {
        return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 你似乎导出了 Google 网页的 Cookie，请切到 claude.ai 标签页再点 Cookie-Editor 导出' : '⚠ This looks like Google cookies — switch to claude.ai tab and export' };
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 未找到 Claude 登录信息，请确认已在 claude.ai 登录后再导出 JSON' : '⚠ Missing Claude session — export JSON while signed into claude.ai' };
    }
    if (p === 'gemini') {
      if (s.includes('__Secure-1PSID') || s.includes('SAPISID') || (s.includes('"SID"') && s.includes('"HSID"'))) {
        const kb = (new Blob([s]).size / 1024).toFixed(1);
        return { ok: true, msg: curLang === 'zh-CN' ? `✓ 已自动识别 Gemini / Google 登录凭证（${kb} KB，不含密码，后端自动裁剪冗余项）` : `✓ Gemini Google auth cookies recognized (${kb} KB, password-free)` };
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 未检测到 Google 登录状态，请确保在 gemini.google.com 登录后再用 Cookie-Editor 导出' : '⚠ Missing Google login cookies — export from gemini.google.com' };
    }
    if (p === 'grok') {
      let okGrok = /\b"?sso"?\s*[:=]\s*"?[A-Za-z0-9._-]{8,}/i.test(s);
      if (!okGrok && s.startsWith('[')) {
        try {
          const arr = JSON.parse(s);
          okGrok = Array.isArray(arr) && arr.some((c) => c && String(c.name || '').trim().toLowerCase() === 'sso' && String(c.value || '').trim().length >= 8);
        } catch {}
      }
      if (okGrok) {
        return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已自动识别 SuperGrok sso 登录凭证（不含密码）' : '✓ SuperGrok sso cookie extracted cleanly' };
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 未检测到 Grok sso 登录态，请在 grok.com 登录后导出 JSON' : '⚠ Missing Grok sso cookie — export from grok.com' };
    }
    if (p === 'xprem' || p === 'x') {
      let okX = /\b"?auth_token"?\s*[:=]\s*"?[A-Za-z0-9._-]{8,}/i.test(s);
      if (!okX && s.startsWith('[')) {
        try {
          const arr = JSON.parse(s);
          okX = Array.isArray(arr) && arr.some((c) => c && String(c.name || '').trim().toLowerCase() === 'auth_token' && String(c.value || '').trim().length >= 8);
        } catch {}
      }
      if (okX) {
        return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已识别 X (Twitter) auth_token 登录态' : '✓ X auth_token session detected' };
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 请在 x.com 登录后用 Cookie-Editor 导出 JSON' : '⚠ Export JSON from x.com while signed in' };
    }
    if (p === 'hermes') {
      if (/nas[-_]session/i.test(s) || /^[^\s@]+@[^\s@]+\.[^\s@]+----/i.test(s)) {
        return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已识别 Nous Hermes 登录凭证' : '✓ Nous Hermes session detected' };
      }
      return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 请粘贴 Cookie-Editor JSON 或 email----link' : '⚠ Paste Cookie JSON or email----link' };
    }
    if (s.length >= 16) {
      return { ok: true, msg: curLang === 'zh-CN' ? '✓ 已读取会话载荷' : '✓ Session payload ready' };
    }
    return { ok: false, msg: curLang === 'zh-CN' ? '⚠ 内容过短，请粘贴完整导出的 JSON' : '⚠ Payload too short' };
  }

  function updateCredDetectBadge() {
    const badge = document.getElementById('credDetectBadge');
    const ta = document.getElementById('credTextarea');
    if (!badge || !ta || !currentVoucher) return;
    const val = ta.value.trim();
    if (!val) {
      badge.hidden = true;
      badge.className = 'rd-detect-badge';
      return;
    }
    const res = detectCredentialClient(currentVoucher.protocol, val);
    if (!res) {
      badge.hidden = true;
      return;
    }
    badge.hidden = false;
    badge.textContent = res.msg;
    badge.className = `rd-detect-badge ${res.ok ? 'is-ok' : 'is-warn'}`;
  }

  function renderProtocolGuide(v) {
    const guideBox = document.getElementById('protocolQuickGuide');
    const titleEl = document.getElementById('protoGuideTitle');
    const shortcutEl = document.getElementById('protoShortcutLink');
    const stepsEl = document.getElementById('protoStepsList');
    const noteEl = document.getElementById('protoExtraNote');
    const fallbackSum = document.getElementById('protoFallbackSummary');
    const fallbackBody = document.getElementById('protoFallbackBody');
    const modalSteps = document.getElementById('credGuideDynamicSteps');
    const mobileBanner = document.getElementById('mobileHandoffBanner');
    const mobileTitle = document.getElementById('mobileHandoffTitle');
    const mobileDesc = document.getElementById('mobileHandoffDesc');
    const copyDesktopBtn = document.getElementById('copyDesktopLinkBtn');

    if (!v) return;
    const isCard = v.fulfillment_type === 'virtual_card_72h' || v.fulfillment_type === 'disposable_card';
    if (mobileBanner) {
      const isNarrowOrTouch = window.innerWidth <= 820 || (navigator.maxTouchPoints > 0 && window.innerWidth <= 1024);
      mobileBanner.hidden = isCard;
      mobileBanner.classList.toggle('is-mobile-shown', !isCard && isNarrowOrTouch);
      if (mobileTitle) mobileTitle.textContent = curLang === 'zh-CN' ? '手机端暂不方便导出网页登录状态？' : curLang === 'ru' ? 'С телефона неудобно экспортировать куки?' : curLang === 'es' ? '¿En móvil es incómodo copiar cookies?' : 'On mobile? Finish faster on desktop';
      if (mobileDesc) mobileDesc.textContent = curLang === 'zh-CN' ? '无需交出账号密码，仅需在电脑浏览器登录一次。点按钮把本页链接发到电脑打开即可：' : curLang === 'ru' ? 'Пароль не нужен — скопируйте ссылку и откройте её на компьютере.' : curLang === 'es' ? 'No necesitas contraseña — copia este enlace y ábrelo en tu ordenador.' : 'No password needed — copy this link and open it in your desktop browser.';
      if (copyDesktopBtn) copyDesktopBtn.textContent = curLang === 'zh-CN' ? '复制本页链接发到电脑' : curLang === 'ru' ? 'Копировать ссылку для ПК' : curLang === 'es' ? 'Copiar enlace para PC' : 'Copy Link for Desktop';
    }

    if (!guideBox) return;
    if (isCard) {
      guideBox.hidden = true;
      return;
    }

    const g = getNoviceGuide(v.protocol);
    const l = I18N[curLang] ? curLang : 'zh-CN';
    guideBox.hidden = false;
    if (titleEl) titleEl.textContent = g.title[l] || g.title['zh-CN'];
    if (shortcutEl) {
      shortcutEl.href = g.shortcutUrl;
      shortcutEl.textContent = g.shortcutLabel[l] || g.shortcutLabel['zh-CN'];
      shortcutEl.hidden = false;
    }
    if (stepsEl) {
      stepsEl.replaceChildren();
      for (const stepText of (g.steps[l] || g.steps['zh-CN'])) {
        const li = document.createElement('li');
        li.textContent = stepText;
        stepsEl.appendChild(li);
      }
    }
    const extraNote = (g.note && (g.note[l] || g.note['zh-CN'])) || '';
    if (noteEl) {
      noteEl.hidden = !extraNote;
      noteEl.textContent = extraNote;
    }
    if (fallbackSum) {
      fallbackSum.textContent = curLang === 'zh-CN' ? '不想装插件？点此看无插件备用方法' : curLang === 'ru' ? 'Без плагина? Показать ручной способ' : curLang === 'es' ? '¿Sin extensión? Ver método manual' : 'No extension? View manual browser fallback';
    }
    if (fallbackBody) {
      fallbackBody.textContent = g.fallback[l] || g.fallback['zh-CN'];
    }
    const ta = document.getElementById('credTextarea');
    if (ta && !ta.value.trim()) {
      ta.placeholder = g.placeholder;
    }

    if (modalSteps) {
      modalSteps.replaceChildren();
      const sDiv = document.createElement('div');
      sDiv.className = 'rd-guide-step';
      const h = document.createElement('strong');
      h.textContent = g.title[l] || g.title['zh-CN'];
      const list = document.createElement('ol');
      list.className = 'rd-proto-steps';
      for (const st of (g.steps[l] || g.steps['zh-CN'])) {
        const li = document.createElement('li');
        li.textContent = st;
        list.appendChild(li);
      }
      const extLink = document.createElement('a');
      extLink.className = 'rd-guide-ext-link';
      extLink.href = g.shortcutUrl;
      extLink.target = '_blank';
      extLink.rel = 'noopener noreferrer';
      extLink.textContent = g.shortcutLabel[l] || g.shortcutLabel['zh-CN'];
      sDiv.append(h, list, extLink);
      modalSteps.appendChild(sDiv);

      const fDiv = document.createElement('div');
      fDiv.className = 'rd-guide-step';
      const fh = document.createElement('strong');
      fh.textContent = curLang === 'zh-CN' ? '无插件备用方案 & 安全承诺' : 'Fallback & Zero-Password Guarantee';
      const fp = document.createElement('span');
      fp.textContent = g.fallback[l] || g.fallback['zh-CN'];
      fDiv.append(fh, fp);
      modalSteps.appendChild(fDiv);
    }
  }

  function resolvePathToken() {
    const m = window.location.pathname.match(/^\/r\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : (qs.get('token') || '');
  }

  // Interactive Pointer Illumination & Subtle Titanium Dial Tilt
  if (!reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener(
      'pointermove',
      (e) => {
        const px = e.clientX / window.innerWidth;
        const py = e.clientY / window.innerHeight;
        document.documentElement.style.setProperty('--rd-mx', `${(px * 100).toFixed(1)}%`);
        document.documentElement.style.setProperty('--rd-my', `${(py * 100).toFixed(1)}%`);
        const dx = (px - 0.5) * 2;
        const dy = (py - 0.5) * 2;
        document.documentElement.style.setProperty('--dial-rot', `${(dx * 8).toFixed(2)}deg`);
        document.documentElement.style.setProperty('--dial-tx', `${(dx * 4).toFixed(2)}px`);
        document.documentElement.style.setProperty('--dial-ty', `${(dy * 4).toFixed(2)}px`);
      },
      { passive: true }
    );
  }

  // 2nd-Order Hooke Spring Controller (stiffness 420, damping 32)
  function attachSpringTrack(trackEl, pillEl, itemSelector) {
    if (!trackEl || !pillEl) return { sync: () => {} };
    let curX = 0, curW = 0, velX = 0, velW = 0, targetX = 0, targetW = 0, rafId = null, initDone = false, lastTs = 0;
    const STIFFNESS = 420, DAMPING = 32;

    function sync(snap = false) {
      const active = trackEl.querySelector(`${itemSelector}.is-active`);
      if (!active) return;
      targetX = active.offsetLeft;
      targetW = active.offsetWidth;
      if (!initDone || snap || reducedMotion) {
        curX = targetX; curW = targetW; velX = velW = 0; initDone = true;
        pillEl.style.width = `${curW}px`;
        pillEl.style.transform = `translate3d(${curX}px, 0, 0) scaleX(1)`;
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
      velX += (STIFFNESS * (targetX - curX) - DAMPING * velX) * dt;
      velW += (STIFFNESS * (targetW - curW) - DAMPING * velW) * dt;
      curX += velX * dt;
      curW += velW * dt;
      const stretch = 1 + Math.min(Math.abs(velX) / 2800, 0.045);
      pillEl.style.width = `${Math.max(0, curW).toFixed(2)}px`;
      pillEl.style.transform = `translate3d(${curX.toFixed(2)}px, 0, 0) scaleX(${stretch.toFixed(4)})`;
      if (Math.abs(targetX - curX) > 0.25 || Math.abs(velX) > 1.5 || Math.abs(targetW - curW) > 0.25) {
        rafId = requestAnimationFrame(step);
      } else {
        curX = targetX; curW = targetW;
        pillEl.style.width = `${curW}px`;
        pillEl.style.transform = `translate3d(${curX}px, 0, 0) scaleX(1)`;
        rafId = null;
      }
    }

    let lastW = 0;
    new ResizeObserver(() => {
      const w = Math.round(trackEl.getBoundingClientRect().width);
      if (Math.abs(w - lastW) > 2 && rafId === null) {
        lastW = w;
        sync(true);
      }
    }).observe(trackEl);

    sync(true);
    return { sync };
  }

  const skinTrack = document.getElementById('rdSkinBar');
  const langTrack = document.getElementById('rdLangBar');
  const skinSpring = attachSpringTrack(skinTrack, document.getElementById('rdSkinPill'), '[data-rd-skin]');
  const langSpring = attachSpringTrack(langTrack, document.getElementById('rdLangPill'), '[data-rd-lang]');

  function applySkin(skin, snap = false, originEv = null) {
    const prevSkin = curSkin;
    curSkin = skin;
    const commit = () => {
      document.body.setAttribute('data-skin', skin);
      skinTrack?.querySelectorAll('[data-rd-skin]').forEach((b) => {
        const active = b.getAttribute('data-rd-skin') === skin;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-checked', String(active));
      });
      skinSpring.sync(snap);
    };

    if (!snap && !reducedMotion && prevSkin !== skin && typeof document.startViewTransition === 'function') {
      if (originEv) {
        document.documentElement.style.setProperty('--iris-x', `${Math.round(originEv.clientX)}px`);
        document.documentElement.style.setProperty('--iris-y', `${Math.round(originEv.clientY)}px`);
      }
      document.documentElement.classList.add('rd-iris-transition');
      const vt = document.startViewTransition(commit);
      vt.finished.finally(() => document.documentElement.classList.remove('rd-iris-transition'));
      return;
    }
    commit();
  }

  function updateSpecRailAndCopy(v) {
    const t = I18N[curLang];
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    if (!v) return;

    const isCard = v.fulfillment_type === 'virtual_card_72h' || v.fulfillment_type === 'disposable_card';
    const rawTitle = curLang === 'zh-CN' ? (v.sku_name_zh || v.sku_name) : String(v.sku_name || '').replace(/(\d+)-Month/g, '$1\u2011Month');
    setText('skuTitle', rawTitle);

    const protoKey = String(v.protocol || '').toLowerCase();
    const localizedSub = curLang === 'en' && v.notes ? v.notes : (t.subFallbacks[protoKey] || v.notes || '');
    setText('skuSubtitle', localizedSub);

    setText('monoKickerText', isCard ? t.monoKickerCard : t.monoKickerDirect);
    setText('spec1Val', t.spec1Val);
    setText('spec1Desc', t.spec1Desc);
    setText('spec2Val', t.spec2Val);
    setText('spec2Desc', t.spec2Desc);

    const spec3Val = document.getElementById('spec3Val');
    if (isCard) {
      setText('spec3Val', t.spec3CardVal);
      setText('spec3Desc', t.spec3CardDesc);
      spec3Val?.classList.remove('is-warn');
    } else if (v.auto_cancel_renewal_supported === false) {
      setText('spec3Val', t.spec3ManualVal);
      setText('spec3Desc', t.spec3ManualDesc);
      spec3Val?.classList.add('is-warn');
    } else {
      setText('spec3Val', t.spec3AutoVal);
      setText('spec3Desc', t.spec3AutoDesc);
      spec3Val?.classList.remove('is-warn');
    }
  }

  function applyLang(lang, snap = false) {
    curLang = I18N[lang] ? lang : 'zh-CN';
    const t = I18N[curLang];
    document.documentElement.lang = curLang;
    langTrack?.querySelectorAll('[data-rd-lang]').forEach((b) => {
      const active = b.getAttribute('data-rd-lang') === curLang;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    });
    langSpring.sync(snap);

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    if (!currentVoucher?.brand_name || currentVoucher.brand_name === 'Verified Access') {
      setText('brandName', t.brandName);
    }
    setText('brandSub', t.brandSub);
    setText('backShowcaseLink', t.backShowcase);
    setText('lookupTitle', t.lookupTitle);
    setText('lookupSub', t.lookupSub);
    setText('lookupLabel', t.lookupLabel);
    setText('lookupBtnText', t.lookupBtn);
    setText('actionHeading', t.actionHeading);
    setText('actionSub', t.actionSub);
    setText('credLabelLead', t.credLead);
    setText('fillSampleBtn', t.fillSample);
    setText('openGuideBtn', t.howTo);
    setText('simCheckLabel', t.simActive);
    setText('preflightBtnText', t.preflightBtn);
    const rBtn = document.getElementById('redeemBtn');
    const isSettled = Boolean(lastResultData && !document.getElementById('resultPanel')?.hidden);
    const isDemoTok = String(currentVoucher?.token || '').startsWith('rdm_demo_');
    setText('redeemBtnText', isSettled ? (isDemoTok ? t.redeemSettledDemo : t.redeemSettledProd) : t.redeemBtn);
    if (rBtn) rBtn.classList.toggle('is-settled', isSettled);
    setText('preflightTitle', t.preflightTitle);
    setText('manualCancelStrong', t.manualStrong);
    setText('manualCancelDesc', t.manualDesc);
    setText('polDomainK', t.polDomainK);
    setText('polBufferK', t.polBufferK);
    setText('polReuseK', t.polReuseK);
    setText('polReuseV', t.polReuseV);
    setText('supportLabel', t.support);
    setText('expiryLabel', t.expiry);
    setText('credGuideTitle', t.guideTitle);
    setText('credGuideSub', t.guideSub);
    setText('demoRibbonLbl', t.demoRibbonLbl);

    const tip = document.querySelector('#metalCopyBtn .uv-tooltip');
    if (tip) {
      tip.setAttribute('data-text-initial', t.copyInitial);
      tip.setAttribute('data-text-end', t.copyEnd);
    }

    document.querySelectorAll('.rd-demo-chip').forEach((chip) => {
      const tok = chip.getAttribute('data-demo-token');
      if (tok && t.demoChips[tok]) chip.textContent = t.demoChips[tok];
    });

    if (currentVoucher) {
      updateSpecRailAndCopy(currentVoucher);
      renderProtocolGuide(currentVoucher);
      updateCredDetectBadge();
    }
    if (lastPreflightData && !document.getElementById('preflightBox')?.hidden) {
      renderPreflightChecks(lastPreflightData);
    }
    if (lastResultData && !document.getElementById('resultPanel')?.hidden) {
      renderFulfillmentResult(lastResultData);
    }
  }

  skinTrack?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rd-skin]');
    if (btn) applySkin(btn.getAttribute('data-rd-skin'), false, e);
  });
  langTrack?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rd-lang]');
    if (btn) applyLang(btn.getAttribute('data-rd-lang'), false);
  });

  // Safe native dialog handling
  const guideDlg = document.getElementById('credGuideDialog');
  document.getElementById('openGuideBtn')?.addEventListener('click', () => guideDlg?.showModal());
  document.getElementById('closeGuideBtn')?.addEventListener('click', () => guideDlg?.close());
  if (guideDlg && !('closedBy' in HTMLDialogElement.prototype)) {
    let out = false;
    const isOut = (ev) => {
      const r = guideDlg.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    guideDlg.addEventListener('pointerdown', (ev) => { out = isOut(ev); });
    guideDlg.addEventListener('pointerup', (ev) => { if (out && isOut(ev)) guideDlg.close(); });
  }

  document.getElementById('metalCopyBtn')?.addEventListener('click', () => {
    if (!lastCardData) return;
    const copyBtn = document.getElementById('metalCopyBtn');
    const txt = `${lastCardData.pan || lastCardData.masked_pan} ${lastCardData.exp_month}/${lastCardData.exp_year} ${lastCardData.cvc}`;
    navigator.clipboard?.writeText(txt).catch(() => {});
    if (copyBtn) {
      const lbl = document.getElementById('metalCopyText');
      if (lbl) {
        lbl.textContent = 'Copied';
        setTimeout(() => { lbl.textContent = 'Copy Card'; }, 1400);
      }
    }
  });

  function renderPreflightChecks(pre) {
    lastPreflightData = pre;
    const t = I18N[curLang];
    const box = document.getElementById('preflightBox');
    const list = document.getElementById('preflightChecksList');
    const deduct = document.getElementById('preflightDeduct');
    if (!box || !list) return;
    box.hidden = false;
    if (deduct) deduct.textContent = `balance_deducted: $${((pre.balance_deducted_minor || 0) / 100).toFixed(2)}`;
    list.replaceChildren();
    for (const chk of pre.checks || []) {
      const li = document.createElement('li');
      li.className = 'rd-check-item';
      const mark = document.createElement('span');
      mark.className = `rd-check-mark ${chk.passed ? 'is-pass' : 'is-fail'}`;
      mark.textContent = chk.passed ? '[OK]' : '[BLOCKED]';
      const txt = document.createElement('span');
      const locFn = t.checks && t.checks[chk.id];
      txt.textContent = locFn ? locFn(chk.passed) : `${chk.label}: ${chk.detail}`;
      li.append(mark, txt);
      list.appendChild(li);
    }
    if (pre.ok) {
      document.getElementById('artifactCaption').textContent = t.captionDirectPass;
      document.getElementById('captionDot')?.classList.add('is-ok');
      window.__dialEvent?.('pass');
    } else {
      window.__dialEvent?.('block');
    }
  }

  const RD_SCRAMBLE = '0123456789ABCDEF';
  function scrambleReveal(el, target, ms = 480) {
    if (!el) return;
    if (reducedMotion) {
      el.textContent = target;
      return;
    }
    const start = performance.now();
    const chars = Array.from(String(target));
    function tick(now) {
      const p = Math.min(1, (now - start) / ms);
      const locked = Math.floor(p * chars.length);
      let out = '';
      for (let i = 0; i < chars.length; i += 1) {
        const ch = chars[i];
        if (i < locked || ch === '-' || ch === ' ' || ch === '/' || ch === '·') {
          out += ch;
        } else {
          out += RD_SCRAMBLE[(Math.floor(now / 26) + i * 5) % RD_SCRAMBLE.length];
        }
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = target;
    }
    requestAnimationFrame(tick);
  }

  function populateMetalCardInstrument(c) {
    const t = I18N[curLang];
    const isFreshReveal = !lastCardData || lastCardData.pan !== c.pan;
    lastCardData = c;
    document.getElementById('metalCardLock').textContent = `LOCKED · ${c.merchant_lock || 'cursor.com'}`;
    document.getElementById('metalCardAmount').textContent = `$${c.balance_usd || '22.00'} ${c.currency || 'USD'}`;
    const targetPan = c.pan || c.masked_pan || '4000 · •••• · •••• · ••••';
    const targetExp = c.exp_month ? `${c.exp_month}/${String(c.exp_year).slice(-2)}` : '--/--';
    const targetCvc = c.cvc || '---';

    if (isFreshReveal && !reducedMotion) {
      window.__card3dImpulse?.(360, -35);
      scrambleReveal(document.getElementById('metalCardPan'), targetPan, 520);
      scrambleReveal(document.getElementById('metalCardExp'), targetExp, 320);
      scrambleReveal(document.getElementById('metalCardCvc'), targetCvc, 360);
    } else {
      document.getElementById('metalCardPan').textContent = targetPan;
      document.getElementById('metalCardExp').textContent = targetExp;
      document.getElementById('metalCardCvc').textContent = targetCvc;
    }
    document.getElementById('metalCardReuse').textContent = c.reusable_quota || 'Close anytime';
    document.getElementById('metalCopyBtn').hidden = !(c.pan || c.masked_pan);
    document.getElementById('cardArtifactCaption').textContent = t.captionCardDone;
    document.getElementById('cardCaptionDot')?.classList.add('is-ok');
  }

  function safeCopy(val, btn, copiedText) {
    const s = String(val || '');
    if (!s) return;
    navigator.clipboard?.writeText(s).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = s;
      ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      ta.remove();
    });
    if (btn) {
      if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
      btn.classList.add('is-copied');
      btn.textContent = copiedText || (curLang === 'zh-CN' ? '已复制 ✓' : 'Copied ✓');
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.classList.remove('is-copied');
        btn.textContent = btn.dataset.origLabel;
      }, 1500);
    }
  }

  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-kit-copy]');
    if (!copyBtn) return;
    safeCopy(copyBtn.getAttribute('data-kit-copy'), copyBtn);
  });

  document.getElementById('copyDesktopLinkBtn')?.addEventListener('click', (e) => {
    safeCopy(window.location.href, e.currentTarget, curLang === 'zh-CN' ? '已复制链接，快发到电脑打开 ✓' : 'Link Copied ✓');
  });

  function renderFriendlyError(code, rawMessage) {
    const box = document.getElementById('errorBox');
    if (!box) return;
    box.hidden = false;
    box.replaceChildren();
    const isZh = curLang === 'zh-CN';
    const isRu = curLang === 'ru';
    const isEs = curLang === 'es';
    const c = String(code || '').toUpperCase();

    const titles = {
      MISSING_CREDENTIAL: isZh ? '还没粘贴账号凭证（本次未扣费，兑换码依然有效）' : isRu ? 'Нет данных аккаунта (0 списаний)' : isEs ? 'Falta la credencial ($0 cobrado)' : 'Please paste your account export first ($0.00 deducted)',
      INVALID_SESSION_JSON: isZh ? '未识别到 ChatGPT 登录 JSON（本次未扣费，兑换码依然有效）' : 'Invalid ChatGPT Session JSON ($0.00 deducted, voucher valid)',
      MISSING_ACCESS_TOKEN: isZh ? '未检测到登录状态，请先登录 chatgpt.com 再打开会话页（本次未扣费）' : 'Sign in to chatgpt.com first before opening the session page ($0.00 deducted)',
      SESSION_EXPIRED: isZh ? '刚刚复制的登录态已过期（本次未扣费）' : 'Session expired — refresh the page and copy again ($0.00 deducted)',
      ACCOUNT_ALREADY_SUBSCRIBED: isZh ? '检测到您的账号已经是会员，已拦截保护（本次未扣费，兑换码依然有效）' : 'Account already has an active subscription ($0.00 deducted, voucher safe)',
      INVALID_CLAUDE_SESSION: isZh ? '未在粘贴内容中找到 Claude 登录凭证（本次未扣费，兑换码依然有效）' : 'Could not extract Claude sessionKey ($0.00 deducted, voucher safe)',
      INVALID_GEMINI_COOKIE: isZh ? '未找到 Gemini / Google 登录状态（本次未扣费，兑换码依然有效）' : 'Missing Gemini Google auth cookies ($0.00 deducted, voucher safe)',
      INVALID_GROK_COOKIE: isZh ? '未找到 SuperGrok 登录态（本次未扣费，兑换码依然有效）' : 'Missing Grok sso cookie ($0.00 deducted, voucher safe)',
      LOCAL_CARD_POOL_EMPTY: isZh ? '当前虚拟卡暂无可用配额（本次未扣费，请联系店铺客服补货）' : 'Virtual card stock temporarily empty — contact merchant support',
      VOUCHER_NOT_FOUND: isZh ? '未找到该兑换码，请核对链接是否完整' : 'Redemption voucher not found'
    };

    const details = {
      MISSING_CREDENTIAL: isZh ? '请按上方「3 步完成准备」从电脑浏览器导出并完整粘贴进来即可。' : 'Follow the 3 steps above and paste the exported text below.',
      INVALID_CLAUDE_SESSION: isZh ? '请确认是在 claude.ai 已登录页面点击 Cookie-Editor → Export → Export as JSON 并完整粘贴。' : 'Export JSON via Cookie-Editor while logged into claude.ai and paste all text.',
      INVALID_GEMINI_COOKIE: isZh ? '请先在电脑浏览器登录 gemini.google.com，再点 Cookie-Editor 导出全部 JSON 粘贴到这里。' : 'Export JSON via Cookie-Editor while logged into gemini.google.com.',
      INVALID_GROK_COOKIE: isZh ? '请先在电脑浏览器登录 grok.com，再用 Cookie-Editor 导出全部 JSON 粘贴到这里。' : 'Export JSON via Cookie-Editor while logged into grok.com.',
      ACCOUNT_ALREADY_SUBSCRIBED: isZh ? '请换一个当前无付费会员的空闲账号再试，您的兑换码完全未消耗。' : 'Switch to an unsubscribed account and retry — your voucher was not consumed.'
    };

    const titleEl = document.createElement('strong');
    titleEl.textContent = titles[c] || (isZh ? `暂未完成核销（本次未扣费 · ${c || 'CHECK'}）` : `Unable to fulfill cleanly (${c || 'CHECK'} · $0.00 deducted)`);
    const descEl = document.createElement('p');
    descEl.textContent = details[c] || rawMessage || (isZh ? '请核对输入内容后重试；若反复失败可点下方按钮复制凭证号发给店铺客服处理。' : 'Double-check your export and retry, or contact merchant support below.');
    box.append(titleEl, descEl);

    const actions = document.createElement('div');
    actions.className = 'rd-err-actions';
    const tokStr = currentVoucher?.token || currentToken || '';
    if (tokStr) {
      const copyTicketBtn = document.createElement('button');
      copyTicketBtn.type = 'button';
      copyTicketBtn.className = 'rd-mini-copy-btn';
      copyTicketBtn.textContent = isZh ? '复制凭证号联系客服' : 'Copy Voucher ID for Support';
      copyTicketBtn.setAttribute('data-kit-copy', `${tokStr} (${c || 'HELP'})`);
      actions.appendChild(copyTicketBtn);
    }
    const supUrl = currentVoucher?.support_url || globalConfig?.support_url || '';
    if (/^https?:\/\//i.test(supUrl)) {
      const supLink = document.createElement('a');
      supLink.className = 'rd-mini-copy-btn';
      supLink.href = supUrl;
      supLink.target = '_blank';
      supLink.rel = 'noopener noreferrer';
      supLink.textContent = currentVoucher?.support_label || globalConfig?.support_label || (isZh ? '联系店铺客服 ↗' : 'Store Support ↗');
      actions.appendChild(supLink);
    }
    if (actions.childElementCount > 0) box.appendChild(actions);
  }

  function renderFulfillmentResult(result) {
    lastResultData = result;
    const t = I18N[curLang];
    const panel = document.getElementById('resultPanel');
    if (!panel) return;
    panel.hidden = false;
    panel.replaceChildren();

    document.getElementById('monoLed')?.classList.add('is-ok');
    const rBtn = document.getElementById('redeemBtn');
    const isDemoTok = String(currentVoucher?.token || '').startsWith('rdm_demo_');
    if (rBtn) {
      rBtn.classList.add('is-settled');
      const lbl = document.getElementById('redeemBtnText');
      if (lbl) lbl.textContent = isDemoTok ? t.redeemSettledDemo : t.redeemSettledProd;
      if (!isDemoTok) rBtn.disabled = true;
    }

    if (result.card) {
      populateMetalCardInstrument(result.card);
      const c = result.card;
      const panVal = c.pan || c.masked_pan || '';
      const expVal = `${c.exp_month}/${String(c.exp_year).slice(-2)}`;
      const holderVal = c.cardholder_name || 'ETHAN CARTER';
      const zipVal = c.billing_zip || '97201';
      const addrVal = c.billing_address || '1200 SW Morrison St, Portland, OR 97201, US';
      const isZh = curLang === 'zh-CN';

      const box = document.createElement('div');
      box.className = 'rd-receipt-box';
      const st = document.createElement('strong');
      st.textContent = t.cardIssuedTitle;
      const desc = document.createElement('div');
      desc.textContent = isZh
        ? `仅限在 ${c.merchant_lock || 'cursor.com'} 结账使用 · 活卡续充 0 手续费 · 用完随时关卡退回未用余额`
        : `${c.merchant_lock || 'cursor.com'} locked · limit $${c.balance_usd || '22.00'} USD · close anytime to refund unused balance`;
      box.append(st, desc);
      panel.appendChild(box);

      const grid = document.createElement('div');
      grid.className = 'rd-kit-grid';
      const kitFields = [
        { k: isZh ? '卡号 (Card Number)' : 'Card Number', v: panVal, wide: true },
        { k: isZh ? '有效期 (EXP)' : 'EXP', v: expVal, wide: false },
        { k: isZh ? '安全码 (CVC)' : 'CVC', v: c.cvc, wide: false },
        { k: isZh ? '持卡人姓名 (Name)' : 'Cardholder Name', v: holderVal, wide: false },
        { k: isZh ? '免税账单邮编 (ZIP)' : 'US Tax-Free ZIP', v: zipVal, wide: false },
        { k: isZh ? '美国免税账单地址 (Billing Address)' : 'US Billing Address (Oregon)', v: addrVal, wide: true },
        {
          k: isZh ? '3DS 动态验证码' : '3DS Verification Code',
          v: c.otp_code || (isZh ? '免 3DS 验证（若弹出验证请求将自动显示）' : 'Not required (auto-displayed if triggered)'),
          wide: true,
          noCopy: !c.otp_code
        }
      ];
      for (const f of kitFields) {
        const item = document.createElement('div');
        item.className = `rd-kit-item${f.wide ? ' is-wide' : ''}`;
        const meta = document.createElement('div');
        meta.className = 'rd-kit-meta';
        const sp = document.createElement('span');
        sp.textContent = f.k;
        const stv = document.createElement('strong');
        stv.textContent = f.v;
        meta.append(sp, stv);
        item.appendChild(meta);
        if (!f.noCopy && f.v) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rd-mini-copy-btn';
          btn.setAttribute('data-kit-copy', f.v);
          btn.textContent = isZh ? '复制' : 'Copy';
          item.appendChild(btn);
        }
        grid.appendChild(item);
      }
      panel.appendChild(grid);

      const copyAllText = `Card: ${panVal}\nEXP: ${expVal}\nCVC: ${c.cvc}\nName: ${holderVal}\nAddress: ${addrVal}\nZIP: ${zipVal}`;
      const copyAllBtn = document.createElement('button');
      copyAllBtn.type = 'button';
      copyAllBtn.className = 'rd-kit-copy-all';
      copyAllBtn.setAttribute('data-kit-copy', copyAllText);
      copyAllBtn.textContent = isZh ? '一键复制整套结账卡密与免税地址' : 'Copy Full Checkout Kit (Card + Billing ZIP)';
      panel.appendChild(copyAllBtn);
      return;
    }

    document.getElementById('artifactCaption').textContent = t.captionDirectDone;
    document.getElementById('captionDot')?.classList.add('is-ok');
    window.__dialEvent?.('redeemed');

    const box = document.createElement('div');
    box.className = 'rd-receipt-box';
    const st = document.createElement('strong');
    st.textContent = result.state === 'succeeded' ? t.passActivatedTitle : t.passQueuedTitle;
    const desc = document.createElement('div');
    desc.textContent = result.state === 'succeeded'
      ? (result.manual_cancel_required ? t.directManualSummary : t.directDoneSummary)
      : t.queuedSummary;
    const meta = document.createElement('div');
    meta.className = 'rd-receipt-meta';
    meta.textContent = `order_id=${result.order_id} · provider=${result.provider}`;
    box.append(st, desc, meta);
    panel.appendChild(box);
  }

  async function loadVoucher(token) {
    const t = I18N[curLang];
    currentToken = token;
    lastCardData = null;
    lastPreflightData = null;
    lastResultData = null;
    const lookupSheet = document.getElementById('lookupSheet');
    const redeemSheet = document.getElementById('redeemSheet');
    const errorBox = document.getElementById('errorBox');
    const preBox = document.getElementById('preflightBox');
    const resPanel = document.getElementById('resultPanel');
    const rBtnReset = document.getElementById('redeemBtn');
    if (rBtnReset) {
      rBtnReset.classList.remove('is-settled');
      rBtnReset.disabled = false;
      const lbl = document.getElementById('redeemBtnText');
      if (lbl) lbl.textContent = t.redeemBtn;
    }
    if (errorBox) errorBox.hidden = true;
    if (preBox) preBox.hidden = true;
    if (resPanel) resPanel.hidden = true;
    document.getElementById('monoLed')?.classList.remove('is-ok');
    document.getElementById('captionDot')?.classList.remove('is-ok');
    document.getElementById('cardCaptionDot')?.classList.remove('is-ok');

    document.querySelectorAll('.rd-demo-chip').forEach((c) => {
      c.classList.toggle('is-current', c.getAttribute('data-demo-token') === token);
    });

    if (!token) {
      lookupSheet.hidden = false;
      redeemSheet.hidden = true;
      document.getElementById('artifactDialWrap').hidden = false;
      document.getElementById('artifactCardWrap').hidden = true;
      return;
    }

    lookupSheet.hidden = true;
    redeemSheet.hidden = false;

    const res = await fetch(`/api/vouchers/${encodeURIComponent(token)}`);
    if (!res.ok) {
      renderFriendlyError('VOUCHER_NOT_FOUND', t.notFoundErr ? t.notFoundErr(token) : `Voucher "${token}" not found.`);
      return;
    }

    const data = await res.json();
    const v = data.voucher;
    currentVoucher = v;

    if (v.brand_name && v.brand_name !== 'Verified Access') {
      document.getElementById('brandName').textContent = v.brand_name;
    }

    document.getElementById('voucherCode').textContent = v.token;
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');
    statusText.textContent = String(v.status || 'issued').toUpperCase();
    statusDot.classList.toggle('is-ok', v.status === 'redeemed');

    updateSpecRailAndCopy(v);
    renderProtocolGuide(v);
    document.getElementById('manualCancelBanner').hidden = v.auto_cancel_renewal_supported !== false;

    const isCard = v.fulfillment_type === 'virtual_card_72h' || v.fulfillment_type === 'disposable_card';
    document.getElementById('directInputArea').hidden = isCard;
    document.getElementById('preflightBtn').hidden = isCard;
    document.getElementById('cardPolicyArea').hidden = !isCard;
    document.getElementById('artifactDialWrap').hidden = isCard;
    document.getElementById('artifactCardWrap').hidden = !isCard;
    const detectBadge = document.getElementById('credDetectBadge');
    if (detectBadge) detectBadge.hidden = true;

    if (isCard) {
      const domain = v.strict_merchant_domain || 'cursor.com';
      const cap = `$${v.authorized_limit_usd || 22}.00 USD (+${v.fx_buffer_pct || 10}% FX)`;
      document.getElementById('polDomainV').textContent = domain;
      document.getElementById('polBufferV').textContent = `+${v.fx_buffer_pct || 10}% ($${v.authorized_limit_usd || 22} cap)`;
      document.getElementById('metalCardLock').textContent = `LOCKED · ${domain}`;
      document.getElementById('metalCardAmount').textContent = cap;
      document.getElementById('metalCardPan').textContent = '4000 · •••• · •••• · ••••';
      document.getElementById('metalCardExp').textContent = '--/--';
      document.getElementById('metalCardCvc').textContent = '---';
      document.getElementById('metalCardReuse').textContent = '5–6 accts · Close anytime';
      document.getElementById('metalCopyBtn').hidden = true;
      document.getElementById('cardArtifactCaption').textContent = t.captionCardIdle;
    } else {
      document.getElementById('artifactCaption').textContent = t.captionDirectIdle;
      document.getElementById('credHintText').textContent = v.credential_hint || 'Auto-Extract';
      const ta = document.getElementById('credTextarea');
      ta.placeholder = getNoviceGuide(v.protocol).placeholder;
      ta.value = '';
    }

    if (v.result) {
      renderFulfillmentResult(v.result);
    }
  }

  document.getElementById('fillSampleBtn')?.addEventListener('click', () => {
    const ta = document.getElementById('credTextarea');
    if (!ta) return;
    ta.value = getNoviceGuide(currentVoucher?.protocol).sample;
    updateCredDetectBadge();
    window.__dialEvent?.('input');
  });

  document.getElementById('credTextarea')?.addEventListener('input', () => {
    updateCredDetectBadge();
    window.__dialEvent?.('input');
  });

  window.addEventListener('resize', () => {
    if (currentVoucher) renderProtocolGuide(currentVoucher);
  }, { passive: true });

  document.getElementById('preflightBtn')?.addEventListener('click', async () => {
    if (!currentVoucher) return;
    const errorBox = document.getElementById('errorBox');
    errorBox.hidden = true;
    const cred = document.getElementById('credTextarea')?.value || '';
    const sim = Boolean(document.getElementById('simAlreadyActive')?.checked);
    const res = await fetch('/api/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ protocol: currentVoucher.protocol, credentialPayload: cred, simulateAlreadyActive: sim })
    });
    const pre = await res.json();
    renderPreflightChecks(pre);
    if (!pre.ok) {
      renderFriendlyError(pre.code, pre.summary);
    }
  });

  document.getElementById('redeemBtn')?.addEventListener('click', async () => {
    if (!currentVoucher) return;
    const btn = document.getElementById('redeemBtn');
    const spinner = btn.querySelector('.rd-spinner');
    const errorBox = document.getElementById('errorBox');
    errorBox.hidden = true;

    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    if (spinner) spinner.hidden = false;

    try {
      const cred = document.getElementById('credTextarea')?.value || '';
      const sim = Boolean(document.getElementById('simAlreadyActive')?.checked);
      const res = await fetch(`/api/vouchers/${encodeURIComponent(currentVoucher.token)}/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credentialPayload: cred, simulateAlreadyActive: sim })
      });
      const json = await res.json();
      if (json.preflight || json.result?.preflight) {
        renderPreflightChecks(json.preflight || json.result.preflight);
      }
      if (!res.ok || !json.ok) {
        renderFriendlyError(json.code || 'BLOCKED', json.message || 'Verification blocked ($0.00 deducted).');
        return;
      }
      currentVoucher = json.voucher || currentVoucher;
      document.getElementById('statusText').textContent = String(currentVoucher.status || 'redeemed').toUpperCase();
      document.getElementById('statusDot').classList.add('is-ok');
      renderFulfillmentResult(json.result);
    } finally {
      btn.setAttribute('aria-busy', 'false');
      btn.disabled = false;
      if (spinner) spinner.hidden = true;
    }
  });

  document.getElementById('lookupForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = String(document.getElementById('lookupInput')?.value || '').trim();
    const token = raw.replace(/^.*\/r\//, '').replace(/[^A-Za-z0-9._-]/g, '');
    if (token) {
      window.history.pushState({}, '', `/r/${encodeURIComponent(token)}`);
      loadVoucher(token);
    }
  });

  async function boot() {
    applySkin(curSkin, true);
    applyLang(curLang, true);
    try {
      const cfgRes = await fetch('/api/config');
      const cfg = await cfgRes.json();
      globalConfig = cfg || {};
      // White-label production isolation: hide showcase return link when SEED_DEMO=false & hydrate custom merchant brand
      const backLink = document.getElementById('backShowcaseLink');
      const brandLink = document.getElementById('brandHomeLink');
      if (!cfg.seed_demo) {
        if (backLink) backLink.hidden = true;
        if (brandLink) brandLink.setAttribute('href', '/redeem');
      }
      if (cfg.brand_name && cfg.brand_name !== 'Verified Access') {
        const bn = document.getElementById('brandName');
        if (bn) bn.textContent = cfg.brand_name;
        document.title = cfg.brand_name;
      }
      if (cfg.support_label) {
        const sl = document.getElementById('supportLabel');
        if (sl) sl.textContent = cfg.support_label;
      }
      if (cfg.seed_demo && Array.isArray(cfg.demo_vouchers) && cfg.demo_vouchers.length > 0) {
        const strip = document.getElementById('demoStrip');
        const pillsRow = document.getElementById('demoPillsRow');
        strip.hidden = false;
        const existingInd = document.getElementById('rdDemoIndicator');
        pillsRow.replaceChildren();
        if (existingInd) pillsRow.appendChild(existingInd);
        const t = I18N[curLang];
        for (const d of cfg.demo_vouchers) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rd-demo-chip';
          btn.setAttribute('data-demo-token', d.token);
          btn.textContent = t.demoChips[d.token] || d.sku_code;
          btn.addEventListener('click', () => {
            window.history.pushState({}, '', `/r/${encodeURIComponent(d.token)}`);
            loadVoucher(d.token);
          });
          pillsRow.appendChild(btn);
        }
      }
    } catch {
      // Offline / static file fallback
    }
    await loadVoucher(currentToken);
  }

  window.addEventListener('popstate', () => {
    loadVoucher(resolvePathToken());
  });

  boot();
})();


/* =========================================================================
   ROUND 2 INTERACTIVE CONTROLLERS:
   1) Cursor-Tracked 3D Tilt + Dual-Face Flip + Reveal Shimmer on #metalCard
   2) Hooke-Spring Demo Pill Indicator & Kinetic Blur-Refocus Page Morph
   3) Cross-Language Sync for Back Face & Overview Link
   ========================================================================= */
(() => {
  const CARD_I18N = {
    'zh-CN': {
      backLink: '← 产品架构总览',
      flipFront: '背面规则',
      flipBack: '返回正面',
      rule1: '单商户锁死校验 · +10% 汇率缓冲自动退回余额',
      rule2: '活卡重复追充 0 手续费 · 单卡稳分摊 5–6 个独立账号 · 用完随时关退余款',
      tag: 'MERCHANT-LOCKED · CLOSE ANYTIME',
      hint: '移动光标 3D 检视卡片 · 点击卡面翻转背面安全码',
      hintActive: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
    },
    en: {
      backLink: '← Architecture',
      flipFront: 'Back',
      flipBack: 'Front',
      rule1: 'Merchant-locked rail · Unused +10% FX buffer auto-reclaimed',
      rule2: 'Zero recharge fee · Reuse smoothly across 5–6 accounts · Close anytime',
      tag: 'MERCHANT-LOCKED · CLOSE ANYTIME',
      hint: 'Move cursor to tilt in 3D · Click card to flip for CVC',
      hintActive: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
    },
    ru: {
      backLink: '← Архитектура',
      flipFront: 'Оборот',
      flipBack: 'Лицевая',
      rule1: 'Привязка к мерчанту · Буфер +10% возвращается на баланс',
      rule2: 'Пополнение 0% · До 5–6 аккаунтов на карту · Закрытие в любой момент',
      tag: 'MERCHANT-LOCKED · CLOSE ANYTIME',
      hint: 'Двигайте курсор для 3D-наклона · Нажмите для переворота',
      hintActive: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
    },
    es: {
      backLink: '← Arquitectura',
      flipFront: 'Reverso',
      flipBack: 'Frente',
      rule1: 'Bloqueo por comercio · Margen +10% reembolsado al saldo',
      rule2: 'Recarga 0% · Reutilizable en 5–6 cuentas · Cierra cuando quieras',
      tag: 'MERCHANT-LOCKED · CLOSE ANYTIME',
      hint: 'Mueve el cursor para inclinación 3D · Haz clic para voltear',
      hintActive: 'MERCHANT-LOCKED · ZERO RECHARGE FEE',
    },
  };

  function getLangPack() {
    const lang = document.documentElement.lang || 'zh-CN';
    return CARD_I18N[lang] || CARD_I18N['zh-CN'];
  }

  function syncCardLocale() {
    const t = getLangPack();
    const backLink = document.getElementById('backShowcaseLink');
    const fFront = document.getElementById('cardFlipFrontText');
    const fBack = document.getElementById('cardFlipBackText');
    const r1 = document.getElementById('cardBackRule1');
    const r2 = document.getElementById('cardBackRule2');
    const tag = document.getElementById('cardBackRailTag');
    const cap = document.getElementById('cardArtifactCaption');
    const pan = document.getElementById('metalCardPan');

    if (backLink) backLink.textContent = t.backLink;
    if (fFront) fFront.textContent = t.flipFront;
    if (fBack) fBack.textContent = t.flipBack;
    if (r1) r1.textContent = t.rule1;
    if (r2) r2.textContent = t.rule2;
    if (tag) tag.textContent = t.tag;
    if (cap && pan) {
      const unlocked = pan.textContent && !pan.textContent.includes('·');
      cap.textContent = unlocked ? t.hintActive : t.hint;
    }
  }

  function triggerSwitchMorph() {
    const stage = document.querySelector('.rd-diptych');
    if (!stage) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stage.classList.remove('rd-is-switching');
    void stage.offsetWidth;
    stage.classList.add('rd-is-switching');
  }

  function initDemoTabSpringTrack() {
    const row = document.getElementById('demoPillsRow');
    const indicator = document.getElementById('rdDemoIndicator');
    if (!row || !indicator) return;

    let curX = 0;
    let curW = 0;
    let velX = 0;
    let velW = 0;
    let targetX = 0;
    let targetW = 0;
    let rafId = 0;
    let initialized = false;

    function measureActive() {
      if (!row.contains(indicator)) row.prepend(indicator);
      const active = row.querySelector('.rd-demo-chip.is-current, .rd-demo-chip.is-active');
      if (!active) {
        indicator.style.opacity = '0';
        return;
      }
      indicator.style.opacity = '1';
      targetX = active.offsetLeft;
      targetW = active.offsetWidth;
      if (!initialized && targetW > 0) {
        curX = targetX;
        curW = targetW;
        initialized = true;
        indicator.style.width = `${curW.toFixed(1)}px`;
        indicator.style.transform = `translate3d(${curX.toFixed(1)}px, 0, 0)`;
      } else if (!rafId && targetW > 0) {
        rafId = requestAnimationFrame(step);
      }
    }

    function step() {
      const k = 0.24;
      const d = 0.72;
      velX = (velX + (targetX - curX) * k) * d;
      velW = (velW + (targetW - curW) * k) * d;
      curX += velX;
      curW += velW;

      const stretch = 1 + Math.min(0.08, Math.abs(velX) * 0.004);
      indicator.style.width = `${Math.max(0, curW).toFixed(2)}px`;
      indicator.style.transform = `translate3d(${curX.toFixed(2)}px, 0, 0) scaleX(${stretch.toFixed(4)})`;

      if (
        Math.abs(targetX - curX) < 0.15 &&
        Math.abs(targetW - curW) < 0.15 &&
        Math.abs(velX) < 0.08 &&
        Math.abs(velW) < 0.08
      ) {
        curX = targetX;
        curW = targetW;
        indicator.style.width = `${curW.toFixed(1)}px`;
        indicator.style.transform = `translate3d(${curX.toFixed(1)}px, 0, 0) scaleX(1)`;
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    const mo = new MutationObserver(() => {
      measureActive();
    });
    mo.observe(row, { childList: true, attributes: true, subtree: true, attributeFilter: ['class', 'aria-selected'] });
    window.addEventListener('resize', measureActive);

    row.addEventListener('click', (e) => {
      if (e.target.closest('.rd-demo-chip')) {
        triggerSwitchMorph();
        setTimeout(measureActive, 24);
      }
    });

    // Also smooth transition when switching language or skin
    document.getElementById('rdSkinBar')?.addEventListener('click', (e) => {
      if (e.target.closest('[data-rd-skin]')) {
        setTimeout(measureActive, 32);
      }
    });
    document.getElementById('rdLangBar')?.addEventListener('click', (e) => {
      if (e.target.closest('[data-rd-lang]')) {
        setTimeout(() => {
          syncCardLocale();
          measureActive();
        }, 32);
      }
    });

    measureActive();
  }

  function initReactiveSwissDial() {
    const inst = document.getElementById('dialInstrument');
    const pulseRing = document.getElementById('dialPulseRing');
    if (!inst) return;

    let outerDeg = 0;
    let innerDeg = 0;
    let angVel = 8; // calm precision sweep deg/s
    let targetBaseVel = 8;
    let lastTs = performance.now();
    const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function firePulse(cls) {
      if (!pulseRing || reduce()) return;
      pulseRing.classList.remove('is-ok', 'is-err');
      void pulseRing.offsetWidth;
      pulseRing.classList.add(cls);
    }

    window.__dialEvent = (type) => {
      if (reduce()) return;
      if (type === 'input') {
        angVel = Math.min(220, angVel + 55);
      } else if (type === 'pass') {
        angVel = 260;
        targetBaseVel = 4;
        firePulse('is-ok');
        inst.style.setProperty('--dial-cube-scale', '1.06');
        setTimeout(() => inst.style.setProperty('--dial-cube-scale', '1'), 360);
      } else if (type === 'block') {
        angVel = -180;
        firePulse('is-err');
        inst.classList.remove('is-blocked');
        void inst.offsetWidth;
        inst.classList.add('is-blocked');
      } else if (type === 'redeemed') {
        angVel = 380;
        targetBaseVel = 2;
        firePulse('is-ok');
        inst.style.setProperty('--dial-cube-scale', '1.10');
        setTimeout(() => inst.style.setProperty('--dial-cube-scale', '1.03'), 420);
      }
    };

    function loop(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.04);
      lastTs = now;
      if (!reduce()) {
        angVel += (targetBaseVel - angVel) * Math.min(1, dt * 3.2);
        outerDeg = (outerDeg + angVel * dt) % 360;
        innerDeg = (innerDeg - angVel * 1.38 * dt) % 360;
        inst.style.setProperty('--dial-outer-deg', `${outerDeg.toFixed(2)}deg`);
        inst.style.setProperty('--dial-inner-deg', `${innerDeg.toFixed(2)}deg`);
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function initInteractiveCard3d() {
    const wrap = document.getElementById('artifactCardWrap');
    const scene = document.getElementById('cardScene');
    const card = document.getElementById('metalCard');
    if (!scene || !card || !wrap) return;

    const flipToBackBtn = document.getElementById('cardFlipToBackBtn');
    const flipToFrontBtn = document.getElementById('cardFlipToFrontBtn');
    const frontCvcEl = document.getElementById('metalCardCvc');
    const backCvcEl = document.getElementById('metalCardBackCvc');
    const panEl = document.getElementById('metalCardPan');

    let isFlipped = false;
    let hovered = false;
    let dragging = false;
    let dragDist = 0;
    let lastPX = 0;
    let lastPY = 0;

    let rotX = 0, rotY = 0;
    let velX = 0, velY = 0;
    let targetRotX = 0, targetRotY = 0;
    let baseFlipY = 0;
    let curZ = 0;
    let prevPanMasked = true;
    let lastTs = performance.now();
    const K = 185, D = 18;

    const reducedMotion = () =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      new URLSearchParams(window.location.search).get('reducedMotion') === '1';

    function setFlip(nextFlipped) {
      isFlipped = !!nextFlipped;
      const curCycle = Math.round(baseFlipY / 360) * 360;
      baseFlipY = curCycle + (isFlipped ? 180 : 0);
      velY += isFlipped ? 160 : -160;
      card.setAttribute('data-flipped', isFlipped ? 'true' : 'false');
    }

    window.__card3dImpulse = (vy = 320, vx = -30) => {
      if (reducedMotion()) return;
      velY += vy;
      velX += vx;
    };

    scene.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      dragDist = 0;
      lastPX = e.clientX;
      lastPY = e.clientY;
      velX = velY = 0;
      scene.classList.add('is-dragging');
      scene.setPointerCapture?.(e.pointerId);
    });

    scene.addEventListener('pointermove', (e) => {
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
        return;
      }
      hovered = true;
      if (e.target.closest('button') || e.pointerType === 'touch') return;
      const rect = scene.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      targetRotY = nx * 16;
      targetRotX = -ny * 13.5;
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      scene.classList.remove('is-dragging');
      if (e?.pointerId !== undefined) scene.releasePointerCapture?.(e.pointerId);
      if (dragDist < 6) {
        setFlip(!isFlipped);
      } else {
        const projected = rotY + velY * 0.08;
        baseFlipY = Math.round(projected / 180) * 180;
        isFlipped = Math.abs(Math.round(baseFlipY / 180) % 2) === 1;
        targetRotX = 0;
        targetRotY = 0;
      }
    }

    scene.addEventListener('pointerup', endDrag);
    scene.addEventListener('pointercancel', endDrag);

    scene.addEventListener('pointerleave', () => {
      if (dragging) return;
      hovered = false;
      targetRotX = 0;
      targetRotY = 0;
    });

    flipToBackBtn?.addEventListener('click', (e) => { e.stopPropagation(); setFlip(true); });
    flipToFrontBtn?.addEventListener('click', (e) => { e.stopPropagation(); setFlip(false); });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip(!isFlipped); }
    });

    function syncCardFaces() {
      if (frontCvcEl && backCvcEl) backCvcEl.textContent = frontCvcEl.textContent || '---';
      if (panEl) {
        const text = panEl.textContent || '';
        const isMasked = !text || text.includes('•') || text.includes('·');
        if (prevPanMasked && !isMasked) {
          panEl.classList.remove('rd-pan-revealed');
          void panEl.offsetWidth;
          panEl.classList.add('rd-pan-revealed');
        }
        prevPanMasked = isMasked;
      }
      syncCardLocale();
    }

    const obs = new MutationObserver(syncCardFaces);
    if (frontCvcEl) obs.observe(frontCvcEl, { childList: true, characterData: true, subtree: true });
    if (panEl) obs.observe(panEl, { childList: true, characterData: true, subtree: true });

    const copyBtn = document.getElementById('metalCopyBtn');
    copyBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      copyBtn.classList.add('is-copied');
      setTimeout(() => copyBtn.classList.remove('is-copied'), 1800);
    });

    document.getElementById('demoPillsRow')?.addEventListener('click', (e) => {
      if (e.target.closest('.rd-demo-chip')) setFlip(false);
    });

    function frame(now) {
      const dt = Math.min((now - lastTs) / 1000, 0.032);
      lastTs = now;
      if (!wrap.hidden) {
        const reduce = reducedMotion();
        if (reduce) {
          rotX = 0;
          rotY = baseFlipY;
          curZ = 0;
        } else if (!dragging) {
          const goalX = hovered ? targetRotX : 0;
          const goalY = baseFlipY + (hovered ? targetRotY : 0);
          velX += (K * (goalX - rotX) - D * velX) * dt;
          velY += (K * (goalY - rotY) - D * velY) * dt;
          rotX += velX * dt;
          rotY += velY * dt;
          curZ += ((hovered ? 14 : 0) - curZ) * Math.min(1, dt * 10);
        }

        const normY = ((rotY % 360) + 360) % 360;
        const showingBack = normY > 90 && normY < 270;
        card.setAttribute('data-flipped', showingBack ? 'true' : 'false');

        const flipMid = Math.abs(Math.sin(((rotY - baseFlipY) * Math.PI) / 180));
        const dynScale = 0.92 * (1 + flipMid * 0.05);
        card.style.transform =
          `translate3d(0, 0, ${(96 + curZ).toFixed(2)}px) ` +
          `scale(${dynScale.toFixed(4)}) ` +
          `rotateX(${rotX.toFixed(2)}deg) ` +
          `rotateY(${rotY.toFixed(2)}deg)`;

        const gx = Math.max(8, Math.min(92, 50 + Math.sin((rotY * Math.PI) / 180) * 44));
        const gy = Math.max(8, Math.min(92, 40 - rotX * 2.1));
        const foilDeg = 128 + rotY * 1.4 - rotX * 0.9;
        scene.style.setProperty('--card-glare-x', `${gx.toFixed(1)}%`);
        scene.style.setProperty('--card-glare-y', `${gy.toFixed(1)}%`);
        scene.style.setProperty('--card-glare-alpha', hovered || dragging ? '0.94' : '0.58');
        scene.style.setProperty('--card-foil-deg', `${foilDeg.toFixed(1)}deg`);
        scene.style.setProperty('--card-foil-alpha', `${Math.min(0.88, 0.36 + (Math.abs(rotX) + Math.abs(rotY - baseFlipY)) * 0.012).toFixed(2)}`);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    window.__debugCard3d = () => ({
      rotX: Number(rotX.toFixed(2)),
      rotY: Number(rotY.toFixed(2)),
      flipDeg: Number(baseFlipY.toFixed(2)),
      isFlipped,
      hovered,
      dragging,
      visible: !wrap.hidden,
    });

    syncCardFaces();
  }

  const start = () => {
    syncCardLocale();
    initDemoTabSpringTrack();
    initReactiveSwissDial();
    initInteractiveCard3d();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

// OpenCode Bridge Settings: diagnostics, egress rotation and reasoning history.
// One settings.section contribution uses the package's authenticated /api RPC routes.
//
// Robustness rules — the desktop treats a failed module activation as a fatal
// web-boot error ("web boot: 1 entry did not activate"), so:
//   1. `apply()` must NEVER throw: every step has its own try/catch.
//   2. Every service access is optional-chained with a working fallback —
//      activation order is not guaranteed (e.g. the settings slot may not be
//      declared yet) and `locale.bind()` on an unregistered namespace can throw.
//   3. A locale namespace is registered before it is bound.
window.__ModuleLoader__.load({
  // Must equal the package name (the browser artifact's registered id).
  id: 'dsh-opencode-bridge',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useRef } = React;

    const NS = 'settings.opencodeFree';
    const LEVELS = ['debug', 'info', 'warn', 'error', 'off'];
    const isLevel = (value) => LEVELS.includes(value);
    const RPC_CHANNEL = '/api';
    const RPC_NAMESPACE = 'opencode-bridge-logs';
    const PROXY_RPC_NAMESPACE = 'opencode-bridge-proxies';
    const CONTEXT_RPC_NAMESPACE = 'opencode-bridge-context';

    const en = {
      nav: 'OpenCode Bridge',
      pageTitle: 'OpenCode Bridge',
      pageIntro: 'OpenCode free models in DSH (no OpenCode installation required), with automatic refresh, optional context trimming of completed-turn reasoning and egress rotation.',
      tabContext: 'Context trimming',
      contextTitle: 'Context trimming',
      contextToggle: 'Trim reasoning from completed turns',
      contextFull: 'Full history (default)',
      contextTrimmed: 'Trim completed turns',
      contextDefault: 'Off by default: assistant reasoning is replayed in full.',
      contextSafety: 'When enabled, only reasoning from confirmed successful completed DSH turns is cleared. The current tool chain, interrupted/failed turns and uncertain history remain intact. Required reasoning_content fields are still sent.',
      contextLocal: 'Applies to new requests across this plugin instance, not just the open conversation. Local history is not deleted; turning it off restores full replay. Requests already running are not interrupted.',
      contextLimits: 'Savings depend on upstream behavior; some providers already ignore old reasoning. DSH’s local context estimate may still include the full history. Turn this off if continuity is affected.',
      contextSaved: 'Saved. Applies to new requests.',
      contextUnavailable: 'Context trimming settings are unavailable.',
      contextReadonly: 'Live settings cannot be changed in this profile.',
      contextSaveFailed: 'Could not save. Refresh and try again.',
      tabLogs: 'Diagnostic log',
      tabProxies: 'Egress rotation (optional)',
      title: 'OpenCode Bridge — Diagnostic Log',
      intro: 'Failed requests include redacted structure summaries. Successful-request summaries require Debug recording. No message text, tool arguments, images or keys are recorded.',
      level: 'Log level',
      levelHint: 'Controls the minimum level recorded and shown from now on. Changes apply immediately; after the plugin restarts, the configured logLevel applies again.',
      levelFailed: 'Could not change the log level.',
      refresh: 'Refresh',
      copy: 'Copy all',
      copied: 'Copied!',
      copyFailed: 'Copy failed — select the text and copy manually.',
      clear: 'Clear logs',
      loading: 'Loading…',
      empty: 'No log entries yet. Use the model once and refresh.',
      unavailable: 'Log service unreachable.',
      truncatedNote: 'Showing the newest lines only.',
      dir: 'Directory',
      total: 'Total size',
      records: 'records',
      clearConfirm: 'Delete all log files?',
      copyAccessible: 'Copy the whole log to the clipboard',
      proxyNav: 'OpenCode Bridge — Proxies',
      proxyTitle: 'Egress rotation',
      proxyIntro: 'Configure direct and proxy entries in order. Connection failures try the next ready entry; free-usage rejections do not rotate egresses. Clearing cooldowns takes effect immediately.',
      proxyAddLabel: 'Add a proxy',
      proxyPlaceholder: 'http://host:port / socks5h://host:port / direct',
      proxyAdd: 'Add',
      proxyRemove: 'Remove',
      proxyTest: 'Test all',
      proxyClearCooldowns: 'Clear cooldowns',
      proxyClearingCooldowns: 'Clearing…',
      proxyCooldownsCleared: 'Cooldowns cleared.',
      proxyCooldownFailed: 'Could not clear cooldowns.',
      proxyTesting: 'Testing…',
      proxyRefresh: 'Refresh',
      proxyReady: 'ready',
      proxyCooling: 'cooling',
      proxyFailures: 'failures',
      proxyEmpty: 'The pool is empty.',
      proxyHint: 'Supports HTTP(S), SOCKS4/4a and SOCKS5/5h. For example: socks5h://127.0.0.1:1080. Bare host:port uses HTTP.',
      proxyDirect: 'direct (this machine)',
      proxySaved: 'Saved and applied to the live pool.',
      proxySaveFailed: 'Saved locally, but the pool could not be written to disk.',
      proxyReachable: 'reachable',
      proxyTestingDone: 'Probe finished.',
      proxyRemoveFailed: 'Could not remove that entry.',
      proxyAddFailed: 'Could not add that proxy.',
      proxyTestFailed: 'Test failed.',
      proxyOffline: 'Proxy service unreachable.',
    };
    const zh = {
      nav: 'OpenCode Bridge',
      pageTitle: 'OpenCode Bridge',
      pageIntro: '在 DSH 中使用 OpenCode 免费模型（不用安装opencode），支持模型自动刷新、可选的上下文精简（精简已完成轮次思考）与出口轮换。',
      tabContext: '上下文精简',
      contextTitle: '上下文精简',
      contextToggle: '精简已完成轮次的思考',
      contextFull: '完整保留（默认）',
      contextTrimmed: '精简已完成轮次',
      contextDefault: '默认关闭，完整回传 assistant 历史中的思考内容。',
      contextSafety: '开启后，仅清空经 DSH 确认已成功完成轮次中的思考。当前工具调用链、中断／失败轮次及无法可靠确认的历史都会保留；仍发送必要的 reasoning_content 字段。',
      contextLocal: '作用于此插件实例的后续新请求，不只当前打开的会话。不删除本地记录，关闭后恢复完整回传，不会中断正在执行的请求。',
      contextLimits: '节省效果取决于上游，有些提供方本来就忽略旧思考；DSH 本地上下文估算仍可能按完整历史计算。若任务连贯性受到影响，可关闭此选项。',
      contextSaved: '已保存，对后续新请求生效。',
      contextUnavailable: '上下文精简设置不可用。',
      contextReadonly: '当前 profile 无法修改实时设置。',
      contextSaveFailed: '保存失败，请刷新后重试。',
      tabLogs: '诊断日志',
      tabProxies: '出口代理轮换（可选）',
      title: 'OpenCode Bridge — 诊断日志',
      intro: '失败请求默认附带脱敏结构摘要；成功请求摘要需开启 Debug 写入。不记录消息正文、工具入参、图片或密钥。',
      level: '日志级别',
      levelHint: '控制从现在起记录和显示的最低级别。修改立即生效；插件重启后，重新采用配置的 logLevel。',
      levelFailed: '修改日志级别失败。',
      refresh: '刷新',
      copy: '复制全部',
      copied: '已复制！',
      copyFailed: '复制失败——请手动选中文本复制。',
      clear: '清空日志',
      loading: '加载中…',
      empty: '暂无日志。使用一次模型后刷新即可。',
      unavailable: '日志服务不可用。',
      truncatedNote: '仅显示最新的若干行。',
      dir: '目录',
      total: '总大小',
      records: '记录数',
      clearConfirm: '删除全部日志文件？',
      copyAccessible: '把完整日志复制到剪贴板',
      proxyNav: 'OpenCode Bridge — 代理',
      proxyTitle: '出口轮换',
      proxyIntro: '按顺序配置直连或代理，连接失败时尝试下一个可用出口。免费额度拒绝不会自动换出口，清除冷却立即生效。',
      proxyAddLabel: '添加代理',
      proxyPlaceholder: 'http://host:port / socks5h://host:port / direct',
      proxyAdd: '添加',
      proxyRemove: '删除',
      proxyTest: '测试全部',
      proxyClearCooldowns: '清除冷却',
      proxyClearingCooldowns: '清除中…',
      proxyCooldownsCleared: '冷却已清除。',
      proxyCooldownFailed: '清除冷却失败。',
      proxyTesting: '测试中…',
      proxyRefresh: '刷新',
      proxyReady: '就绪',
      proxyCooling: '冷却中',
      proxyFailures: '失败次数',
      proxyEmpty: '代理池为空。',
      proxyHint: '支持 HTTP(S)、SOCKS4/4a、SOCKS5/5h；例如 socks5h://127.0.0.1:1080。裸 host:port 默认按 HTTP 代理处理。',
      proxyDirect: '本机直连',
      proxySaved: '已保存并应用到运行中的代理池。',
      proxySaveFailed: '已在内存中生效，但写入磁盘失败。',
      proxyReachable: '可达',
      proxyTestingDone: '测试完成。',
      proxyRemoveFailed: '删除该条目失败。',
      proxyAddFailed: '添加代理失败。',
      proxyTestFailed: '测试失败。',
      proxyOffline: '代理服务不可用。',
    };

    const ru = {
      nav: 'OpenCode Bridge',
      pageTitle: 'OpenCode Bridge',
      pageIntro: 'Бесплатные модели OpenCode в DSH (без установки OpenCode): автоматическое обновление списка моделей, необязательное сокращение рассуждений завершённых ходов и ротация прокси-выходов.',
      tabContext: 'Сокращение контекста',
      contextTitle: 'Сокращение контекста',
      contextToggle: 'Сокращать рассуждения завершённых ходов',
      contextFull: 'Полная история (по умолчанию)',
      contextTrimmed: 'Сокращать завершённые ходы',
      contextDefault: 'По умолчанию выключено: рассуждения ассистента передаются полностью.',
      contextSafety: 'При включении очищаются только рассуждения подтверждённых успешно завершённых ходов DSH. Текущая цепочка вызовов инструментов, прерванные и неудачные ходы, а также неподтверждённая история сохраняются. Обязательные поля reasoning_content всё равно отправляются.',
      contextLocal: 'Действует для новых запросов в этом экземпляре плагина, а не только для открытого разговора. Локальная история не удаляется; при выключении полная передача восстанавливается. Уже выполняющиеся запросы не прерываются.',
      contextLimits: 'Экономия зависит от поведения на стороне поставщика: некоторые провайдеры сами игнорируют старые рассуждения. Локальная оценка контекста DSH всё ещё может учитывать полную историю. Отключите, если это влияет на связность задачи.',
      contextSaved: 'Сохранено. Применится к новым запросам.',
      contextUnavailable: 'Настройки сокращения контекста недоступны.',
      contextReadonly: 'В этом профиле нельзя изменить настройки на лету.',
      contextSaveFailed: 'Не удалось сохранить. Обновите страницу и повторите попытку.',
      tabLogs: 'Диагностический журнал',
      tabProxies: 'Ротация выходов (необязательно)',
      title: 'OpenCode Bridge — диагностический журнал',
      intro: 'Для неуспешных запросов прилагается очищенная структурная сводка; для успешных — только при включённой записи Debug. Текст сообщений, аргументы инструментов, изображения и ключи не записываются.',
      level: 'Уровень журнала',
      levelHint: 'Задаёт минимальный уровень, который записывается и отображается с этого момента. Изменения применяются сразу; после перезапуска плагина снова действует настроенный logLevel.',
      levelFailed: 'Не удалось изменить уровень журнала.',
      refresh: 'Обновить',
      copy: 'Копировать всё',
      copied: 'Скопировано!',
      copyFailed: 'Не удалось скопировать — выделите текст и скопируйте вручную.',
      clear: 'Очистить журнал',
      loading: 'Загрузка…',
      empty: 'Записей пока нет. Используйте модель один раз и нажмите «Обновить».',
      unavailable: 'Служба журнала недоступна.',
      truncatedNote: 'Показаны только последние строки.',
      dir: 'Каталог',
      total: 'Общий размер',
      records: 'записей',
      clearConfirm: 'Удалить все файлы журнала?',
      copyAccessible: 'Копировать полный журнал в буфер обмена',
      proxyNav: 'OpenCode Bridge — прокси',
      proxyTitle: 'Ротация выходов',
      proxyIntro: 'Настройте прямое подключение и прокси по порядку. При сбое соединения будет опробована следующая готовая запись; отказ из-за лимита бесплатного доступа не переключает выход. Сброс охлаждений действует сразу.',
      proxyAddLabel: 'Добавить прокси',
      proxyPlaceholder: 'http://host:port / socks5h://host:port / direct',
      proxyAdd: 'Добавить',
      proxyRemove: 'Удалить',
      proxyTest: 'Проверить все',
      proxyClearCooldowns: 'Сбросить охлаждения',
      proxyClearingCooldowns: 'Сброс…',
      proxyCooldownsCleared: 'Охлаждения сброшены.',
      proxyCooldownFailed: 'Не удалось сбросить охлаждения.',
      proxyTesting: 'Проверка…',
      proxyRefresh: 'Обновить',
      proxyReady: 'готов',
      proxyCooling: 'охлаждение',
      proxyFailures: 'ошибок',
      proxyEmpty: 'Пул прокси пуст.',
      proxyHint: 'Поддерживаются HTTP(S), SOCKS4/4a и SOCKS5/5h. Например: socks5h://127.0.0.1:1080. Для голого host:port используется HTTP.',
      proxyDirect: 'напрямую (эта машина)',
      proxySaved: 'Сохранено и применено к работающему пулу.',
      proxySaveFailed: 'Сохранено локально, но не удалось записать пул на диск.',
      proxyReachable: 'доступен',
      proxyTestingDone: 'Проверка завершена.',
      proxyRemoveFailed: 'Не удалось удалить эту запись.',
      proxyAddFailed: 'Не удалось добавить этот прокси.',
      proxyTestFailed: 'Проверка не удалась.',
      proxyOffline: 'Служба прокси недоступна.',
    };

    const FALLBACK_DICTS = { ru, zh, en };
    const fallbackT = (key) => {
      const languages = typeof navigator !== 'undefined'
        ? (Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language])
        : [];
      for (const language of languages) {
        const primary = String(language || '').toLowerCase().split('-')[0];
        if (FALLBACK_DICTS[primary]) return FALLBACK_DICTS[primary][key] || en[key] || key;
      }
      return en[key] || key;
    };

    const CSS = `
      .ocf-log-wrap { display: flex; flex-direction: column; gap: 12px; }
      .ocf-log-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .ocf-log-toolbar label { font-size: 12px; color: var(--dsw-alias-label-secondary, #71717a); }
      .ocf-log-toolbar button {
        font-size: 12px;
        padding: 5px 12px;
        border-radius: 8px;
        border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.15));
        background: var(--dsw-alias-bg-layer-2, transparent);
        color: var(--dsw-alias-label-primary, #18181b);
        cursor: pointer;
      }
      .ocf-log-toolbar button:hover { border-color: var(--dsw-alias-brand-primary, #247bbf); }
      .ocf-log-toolbar button:disabled { opacity: 0.5; cursor: default; }
      /* Wrapper owns the visible frame: host CSS resets bare selects, so their
         resting border would otherwise appear only on focus. */
      .ocf-select {
        display: inline-flex;
        align-items: center;
        border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.15));
        border-radius: 8px;
        background: var(--dsw-alias-bg-layer-2, transparent);
      }
      .ocf-select select {
        margin: 0;
        padding: 5px 10px;
        font: inherit;
        font-size: 12px;
        line-height: 1.25;
        color: var(--dsw-alias-label-primary, #18181b);
        background: transparent;
        border: 0;
        border-radius: 8px;
        outline: none;
        cursor: pointer;
      }
      .ocf-select:focus-within { border-color: var(--dsw-alias-brand-primary, #247bbf); }
      .ocf-log-note { font-size: 12px; color: var(--dsw-alias-label-secondary, #71717a); margin: 0; }
      .ocf-log-body {
        margin: 0;
        padding: 10px 12px;
        max-height: 460px;
        overflow: auto;
        border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
        border-radius: 10px;
        background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.02));
        font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
        font-size: 12px;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .ocf-log-line { display: block; }
      .ocf-log-line.ocf-debug { color: var(--dsw-alias-label-secondary, #71717a); }
      .ocf-log-line.ocf-info { color: var(--dsw-alias-label-primary, #18181b); }
      .ocf-log-line.ocf-warn { color: var(--dsw-alias-state-warn-primary, #d97706); }
      .ocf-log-line.ocf-error { color: var(--dsw-alias-state-error-primary, #dc2626); }
      .ocf-log-meta { font-size: 12px; color: var(--dsw-alias-label-secondary, #71717a); margin: 0; overflow-wrap: anywhere; }
      .ocf-proxy-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .ocf-proxy-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.12)); border-radius: 10px; }
      .ocf-proxy-name { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--dsw-alias-label-primary, #18181b); overflow-wrap: anywhere; }
      .ocf-proxy-state { font-size: 11px; padding: 2px 8px; border-radius: 999px; }
      .ocf-proxy-state.is-ready { color: var(--dsw-alias-state-success-primary, #16a34a); background: var(--dsw-alias-bg-layer-2, rgba(22,163,74,0.10)); }
      .ocf-proxy-state.is-cooling { color: var(--dsw-alias-state-warn-primary, #d97706); background: var(--dsw-alias-bg-layer-2, rgba(217,119,6,0.12)); }
      .ocf-proxy-code { font-size: 11px; color: var(--dsw-alias-label-secondary, #71717a); }
      .ocf-proxy-row button { margin-left: auto; }
      /* Browser-style tabs inside one rounded card.
         - The card carries the visible 1px border in border-l2, the same weight
           the host's own settings cards use; border-l1 was nearly invisible.
         - The tab strip sits under the card's top edge, so the card's top-left
           and top-right corners stay rounded while the tabs still read as tabs:
           the active tab paints its own basline away and joins the panel. */
      .ocf-tabbed {
        display: flex;
        flex-direction: column;
        gap: 0;
        border: 1px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.16));
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        overflow: hidden;
      }
      .ocf-tabs {
        display: flex;
        align-items: flex-end;
        gap: 4px;
        padding: 8px 10px 0;
        border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.16));
        background: var(--dsw-alias-bg-layer-2, rgba(0,0,0,0.03));
      }
      .ocf-tab {
        position: relative;
        bottom: -1px;
        max-width: 260px;
        padding: 6px 14px;
        font: inherit;
        font-size: 12px;
        line-height: 1.25;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--dsw-alias-label-secondary, #71717a);
        background: transparent;
        border: 1px solid transparent;
        border-bottom: 1px solid transparent;
        border-radius: 8px 8px 0 0;
        cursor: pointer;
      }
      .ocf-tab:hover:not(.is-active) {
        color: var(--dsw-alias-label-primary, #18181b);
        background: var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.6));
      }
      .ocf-tab.is-active {
        color: var(--dsw-alias-label-primary, #18181b);
        font-weight: 600;
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        border-color: var(--dsw-alias-border-l2, rgba(0,0,0,0.16));
        border-bottom-color: var(--dsw-alias-bg-layer-1, #ffffff);
      }
      .ocf-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #2563eb); outline-offset: -3px; }
      .ocf-context-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); }
      .ocf-context-title { margin: 0; font-size: 14px; color: var(--dsw-alias-label-primary); }
      .ocf-context-state { margin: 4px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .ocf-context-switch { flex: 0 0 auto; position: relative; width: 44px; height: 26px; padding: 3px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-state-idle-primary); cursor: pointer; }
      .ocf-context-switch[aria-checked=true] { background: var(--dsw-alias-brand-primary); }
      .ocf-context-switch span { display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--dsw-alias-bg-base); transform: translateX(0); transition: transform .12s ease; }
      .ocf-context-switch[aria-checked=true] span { transform: translateX(17px); }
      .ocf-context-switch:disabled { opacity: .5; cursor: not-allowed; }
      .ocf-context-switch:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 3px; }
      .ocf-context-help { margin: 0; padding-left: 20px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.65; }
      .ocf-context-help li + li { margin-top: 8px; }
      .ocf-tabpanel {
        padding: 12px;
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        border: none;
        border-radius: 0;
      }
    `;

    function levelClass(line) {
      if (line.indexOf('[ERROR]') >= 0) return 'ocf-error';
      if (line.indexOf('[WARN ') >= 0) return 'ocf-warn';
      if (line.indexOf('[DEBUG]') >= 0) return 'ocf-debug';
      return 'ocf-info';
    }

    function LogPanel(props) {
      // Props come from the slot registration's `inject`; statics are a
      // fallback for hosts that do not forward registration props.
      const t = (props && props.t) || LogPanel.t || fallbackT;
      const rpc = (props && props.rpc) || LogPanel.rpc || null;
      const [level, setLevel] = useState('warn');
      const levelRef = useRef(level);
      const [lines, setLines] = useState([]);
      const [meta, setMeta] = useState(null);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const [copied, setCopied] = useState('');
      const styleRef = useRef(null);

      useEffect(() => {
        // Component-local stylesheet: removed with the component.
        if (typeof document === 'undefined') return undefined;
        try {
          const el = document.createElement('style');
          el.textContent = CSS;
          document.head.appendChild(el);
          styleRef.current = el;
          return () => {
            if (el.parentNode) el.parentNode.removeChild(el);
          };
        } catch (e) {
          return undefined;
        }
      }, []);

      // The state drives the selector; the ref lets async callbacks read the
      // latest level without giving `load` a new identity on every change.
      const applyLevel = useCallback((next) => {
        if (!isLevel(next) || next === levelRef.current) return false;
        levelRef.current = next;
        setLevel(next);
        return true;
      }, []);

      const load = useCallback(
        async (silent, wanted) => {
          if (!silent) setBusy(true);
          setError('');
          try {
            if (!rpc) {
              setError(t('unavailable'));
              return;
            }
            let asked = isLevel(wanted) ? wanted : levelRef.current;
            // A read reports the level actually in effect. If another caller
            // (agent tool, config reload) moved it, adopt that level and read
            // once more so the visible lines match the filter.
            for (let attempt = 0; attempt < 2; attempt += 1) {
              const result = await rpc.call(RPC_CHANNEL, `${RPC_NAMESPACE}/read`, { level: asked, limit: 800 });
              if (!result || !result.ok) {
                setError((result && result.error && result.error.message) || t('unavailable'));
                return;
              }
              const value = result.value || {};
              const actual = isLevel(value.level) ? value.level : asked;
              if (actual !== asked && attempt === 0) {
                applyLevel(actual);
                asked = actual;
                continue;
              }
              setLines(Array.isArray(value.lines) ? value.lines : []);
              setMeta(value);
              if (actual !== asked) applyLevel(actual);
              break;
            }
          } catch (e) {
            setError(String(e));
          } finally {
            setBusy(false);
          }
        },
        [applyLevel, rpc, t],
      );

      useEffect(() => {
        load(false);
      }, [load]);

      const changeLevel = useCallback(
        async (next) => {
          if (!isLevel(next) || next === levelRef.current || busy) return;
          setBusy(true);
          setError('');
          try {
            if (!rpc) {
              setError(t('unavailable'));
              return;
            }
            const result = await rpc.call(RPC_CHANNEL, `${RPC_NAMESPACE}/level`, { level: next });
            if (!result || !result.ok) {
              setError((result && result.error && result.error.message) || t('levelFailed'));
              return;
            }
            const applied = result.value && result.value.level;
            if (!isLevel(applied)) {
              setError(t('levelFailed'));
              return;
            }
            // Only a confirmed change moves the selector. The follow-up read
            // runs before busy clears, so level changes cannot interleave.
            applyLevel(applied);
            await load(true, applied);
          } catch (e) {
            setError(`${t('levelFailed')} ${String(e && e.message ? e.message : e)}`);
          } finally {
            setBusy(false);
          }
        },
        [applyLevel, busy, load, rpc, t],
      );

      const copyAll = useCallback(async () => {
        const text = lines.join('\n');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          setCopied('ok');
        } catch (e) {
          setCopied('fail');
        }
        setTimeout(() => setCopied(''), 2000);
      }, [lines]);

      const clearAll = useCallback(async () => {
        if (typeof window !== 'undefined' && window.confirm && !window.confirm(t('clearConfirm'))) return;
        setBusy(true);
        try {
          if (rpc) await rpc.call(RPC_CHANNEL, `${RPC_NAMESPACE}/clear`, {});
          await load(true);
        } catch (e) {
          setError(String(e));
        } finally {
          setBusy(false);
        }
      }, [load, rpc, t]);

      return h(
        'div',
        { className: 'ocf-log-wrap' },
        h('p', { className: 'ocf-log-note' }, t('intro')),
        h(
          'div',
          { className: 'ocf-log-toolbar' },
          h('label', { htmlFor: 'ocf-log-level' }, t('level')),
          // The host styles bare `select` elements and drops the resting border,
          // so the frame lives on a wrapper span instead.
          h(
            'span',
            { className: 'ocf-select' },
            h(
              'select',
              {
                id: 'ocf-log-level',
                value: level,
                onChange: (e) => { changeLevel(e.target.value); },
                disabled: busy || !rpc,
                'aria-describedby': 'ocf-log-level-hint',
                'aria-label': t('level'),
              },
              LEVELS.map((l) => h('option', { key: l, value: l }, l)),
            ),
          ),
          h('button', { type: 'button', onClick: () => load(false), disabled: busy }, busy ? t('loading') : t('refresh')),
          h(
            'button',
            { type: 'button', onClick: copyAll, disabled: !lines.length, title: t('copyAccessible'), 'aria-label': t('copyAccessible') },
            copied === 'ok' ? t('copied') : t('copy'),
          ),
          h('button', { type: 'button', onClick: clearAll, disabled: busy }, t('clear')),
          copied === 'fail' ? h('span', { className: 'ocf-log-note' }, t('copyFailed')) : null,
        ),
        h('p', { className: 'ocf-log-note', id: 'ocf-log-level-hint' }, t('levelHint')),
        error ? h('p', { className: 'ocf-log-note', role: 'alert' }, error) : null,
        meta && meta.truncated ? h('p', { className: 'ocf-log-note' }, t('truncatedNote')) : null,
        lines.length
          ? h(
              'pre',
              { className: 'ocf-log-body', tabIndex: 0 },
              lines.map((line, i) => h('span', { key: i, className: `ocf-log-line ${levelClass(line)}` }, line, '\n')),
            )
          : h('p', { className: 'ocf-log-note' }, busy ? t('loading') : t('empty')),
        meta
          ? h('p', { className: 'ocf-log-meta' }, `${t('dir')}: ${meta.dir} · ${t('total')}: ${meta.totalBytes} B · ${t('records')}: ${lines.length}`)
          : null,
      );
    }

    function ProxyPanel(props) {
      const t = (props && props.t) || ProxyPanel.t || fallbackT;
      const rpc = (props && props.rpc) || ProxyPanel.rpc || null;
      const [entries, setEntries] = useState([]);
      const [draft, setDraft] = useState('');
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState('');
      const [error, setError] = useState('');
      const styleRef = useRef(null);

      useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        try {
          const el = document.createElement('style');
          el.textContent = CSS;
          document.head.appendChild(el);
          styleRef.current = el;
          return () => {
            if (el.parentNode) el.parentNode.removeChild(el);
          };
        } catch (e) {
          return undefined;
        }
      }, []);

      const call = useCallback(
        async (method, payload) => {
          if (!rpc) throw new Error(t('proxyOffline'));
          const result = await rpc.call(RPC_CHANNEL, `${PROXY_RPC_NAMESPACE}/${method}`, payload || {});
          if (!result || !result.ok) {
            throw new Error((result && result.error && result.error.message) || t('proxyOffline'));
          }
          return result.value || {};
        },
        [rpc, t],
      );

      const load = useCallback(async () => {
        setError('');
        try {
          const value = await call('read', {});
          setEntries(Array.isArray(value.entries) ? value.entries : []);
        } catch (e) {
          setError(String(e && e.message ? e.message : e));
        }
      }, [call]);

      useEffect(() => {
        load();
      }, [load]);

      const submit = useCallback(
        async (payload, failureKey) => {
          setBusy(true);
          setError('');
          setMessage('');
          try {
            const value = await call('write', payload);
            setEntries(Array.isArray(value.entries) ? value.entries : []);
            const rejected = Array.isArray(value.rejected) ? value.rejected : [];
            if (rejected.length) {
              setError(`${rejected[0].raw}: ${rejected[0].reason}`);
            } else {
              setMessage(value.saved === false ? t('proxySaveFailed') : t('proxySaved'));
            }
          } catch (e) {
            setError(`${t(failureKey)} ${String(e && e.message ? e.message : e)}`);
          } finally {
            setBusy(false);
          }
        },
        [call, t],
      );

      const add = useCallback(async () => {
        const value = draft.trim();
        if (!value) return;
        await submit({ add: value }, 'proxyAddFailed');
        setDraft('');
      }, [draft, submit]);

      const clearCooldowns = useCallback(async () => {
        setBusy(true);
        setError('');
        setMessage(t('proxyClearingCooldowns'));
        try {
          const value = await call('clear-cooldowns', {});
          const current = await call('read', {});
          setEntries(Array.isArray(current.entries) ? current.entries : []);
          const cleared = typeof value.cleared === 'number' ? value.cleared : 0;
          setMessage(cleared > 0 ? `${t('proxyCooldownsCleared')} (${cleared})` : t('proxyCooldownsCleared'));
        } catch (e) {
          setError(`${t('proxyCooldownFailed')} ${String(e && e.message ? e.message : e)}`);
        } finally {
          setBusy(false);
        }
      }, [call, t]);

      const testAll = useCallback(async () => {
        setBusy(true);
        setError('');
        setMessage(t('proxyTesting'));
        try {
          const value = await call('test', {});
          setEntries(Array.isArray(value.entries) ? value.entries : entries);
          const results = Array.isArray(value.results) ? value.results : [];
          const reachable = results.filter((r) => r && r.ok).length;
          const failed = results.filter((r) => r && !r.ok);
          if (failed.length) {
            const first = failed[0];
            setError(`${first.display}: ${first.code || 'unreachable'}`);
          }
          setMessage(`${t('proxyTestingDone')} ${reachable}/${results.length} ${t('proxyReachable')}.`);
          // A probe retires throttled egresses, so refresh the state chips.
          const after = await call('read', {});
          if (Array.isArray(after.entries)) setEntries(after.entries);
        } catch (e) {
          setError(`${t('proxyTestFailed')} ${String(e && e.message ? e.message : e)}`);
          setMessage('');
        } finally {
          setBusy(false);
        }
      }, [call, entries, t]);

      const remove = useCallback(
        async (id) => {
          await submit({ remove: id }, 'proxyRemoveFailed');
        },
        [submit],
      );

      const stateLabel = (entry) =>
        entry && entry.state === 'cooling'
          ? `${t('proxyCooling')}${entry.coolingUntil ? ` · ${Math.max(0, Math.round((entry.coolingUntil - Date.now()) / 1000))}s` : ''}`
          : t('proxyReady');

      return h(
        'div',
        { className: 'ocf-log-wrap' },
        h('p', { className: 'ocf-log-note' }, t('proxyIntro')),
        h(
          'div',
          { className: 'ocf-log-toolbar' },
          h('label', { htmlFor: 'ocf-proxy-add' }, t('proxyAddLabel')),
          h('input', {
            id: 'ocf-proxy-add',
            type: 'text',
            value: draft,
            spellCheck: false,
            placeholder: t('proxyPlaceholder'),
            onChange: (e) => setDraft(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter') add();
            },
            style: {
              minWidth: '260px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '12px',
              padding: '5px 10px',
              borderRadius: '8px',
              border: '1px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15))',
              background: 'var(--dsw-alias-bg-layer-2, transparent)',
              color: 'var(--dsw-alias-label-primary, #18181b)',
            },
          }),
          h('button', { type: 'button', onClick: add, disabled: busy || !draft.trim() }, t('proxyAdd')),
          h('button', { type: 'button', onClick: testAll, disabled: busy }, busy ? t('proxyTesting') : t('proxyTest')),
          h('button', { type: 'button', onClick: clearCooldowns, disabled: busy }, t('proxyClearCooldowns')),
          h('button', { type: 'button', onClick: load, disabled: busy }, t('proxyRefresh')),
        ),
        h('p', { className: 'ocf-log-note' }, t('proxyHint')),
        error ? h('p', { className: 'ocf-log-note', role: 'alert' }, error) : null,
        message ? h('p', { className: 'ocf-log-note' }, message) : null,
        entries.length
          ? h(
              'ul',
              { className: 'ocf-proxy-list' },
              entries.map((entry) =>
                h(
                  'li',
                  { key: entry.id, className: 'ocf-proxy-row' },
                  h('span', { className: 'ocf-proxy-name' }, entry.display || t('proxyDirect')),
                  h(
                    'span',
                    { className: `ocf-proxy-state ${entry.state === 'cooling' ? 'is-cooling' : 'is-ready'}` },
                    stateLabel(entry),
                  ),
                  entry.lastCode ? h('span', { className: 'ocf-proxy-code' }, entry.lastCode) : null,
                  h(
                    'button',
                    { type: 'button', onClick: () => remove(entry.id), disabled: busy },
                    t('proxyRemove'),
                  ),
                ),
              ),
            )
          : h('p', { className: 'ocf-log-note' }, t('proxyEmpty')),
      );
    }

    function ContextPanel(props) {
      const t = (props && props.t) || ContextPanel.t || fallbackT;
      const rpc = (props && props.rpc) || ContextPanel.rpc || null;
      const [trim, setTrim] = useState(false);
      const [ready, setReady] = useState(false);
      const [writable, setWritable] = useState(false);
      const [busy, setBusy] = useState(true);
      const [error, setError] = useState('');
      const [notice, setNotice] = useState('');
      const alive = useRef(true);
      useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const load = useCallback(async () => {
        setBusy(true); setError(''); setNotice('');
        try {
          if (!rpc) throw new Error('offline');
          const result = await rpc.call(RPC_CHANNEL, `${CONTEXT_RPC_NAMESPACE}/read`, {});
          if (!result || !result.ok || typeof result.value?.trimCompletedReasoning !== 'boolean') throw new Error('unavailable');
          if (!alive.current) return;
          setTrim(result.value.trimCompletedReasoning); setWritable(result.value.writable === true); setReady(true);
        } catch (e) { if (alive.current) { setReady(false); setWritable(false); setError(t('contextUnavailable')); } }
        finally { if (alive.current) setBusy(false); }
      }, [rpc, t]);
      useEffect(() => { void load(); }, [load]);
      const toggle = useCallback(async () => {
        if (!rpc || !ready || !writable || busy) return;
        setBusy(true); setError(''); setNotice('');
        try {
          const result = await rpc.call(RPC_CHANNEL, `${CONTEXT_RPC_NAMESPACE}/write`, { trimCompletedReasoning: !trim });
          if (!result || !result.ok || typeof result.value?.trimCompletedReasoning !== 'boolean') throw new Error('save');
          if (!alive.current) return;
          setTrim(result.value.trimCompletedReasoning); setWritable(result.value.writable === true); setNotice(t('contextSaved'));
        } catch (e) { if (alive.current) setError(t('contextSaveFailed')); }
        finally { if (alive.current) setBusy(false); }
      }, [rpc, ready, writable, busy, trim, t]);
      return h('div', { className: 'ocf-log-wrap' },
        h('h2', { className: 'ocf-context-title' }, t('contextTitle')),
        h('div', { className: 'ocf-context-row' },
          h('div', null, h('label', { id: 'ocf-context-toggle-label', htmlFor: 'ocf-context-toggle', className: 'ocf-context-title' }, t('contextToggle')),
            h('p', { className: 'ocf-context-state', role: 'status' }, busy ? t('loading') : ready ? t(trim ? 'contextTrimmed' : 'contextFull') : t('contextUnavailable'))),
          h('button', { type: 'button', id: 'ocf-context-toggle', role: 'switch', className: 'ocf-context-switch', 'aria-checked': trim, 'aria-labelledby': 'ocf-context-toggle-label', 'aria-describedby': 'ocf-context-help', disabled: busy || !ready || !writable, onClick: toggle }, h('span', { 'aria-hidden': true }))),
        h('ul', { id: 'ocf-context-help', className: 'ocf-context-help' },
          ['contextDefault', 'contextSafety', 'contextLocal', 'contextLimits'].map(key => h('li', { key }, t(key)))),
        error ? h('p', { className: 'ocf-log-note ocf-error', role: 'alert' }, error) : null,
        notice ? h('p', { className: 'ocf-log-note', role: 'status' }, notice) : null,
        ready && !writable ? h('p', { className: 'ocf-log-note' }, t('contextReadonly')) : null,
        h('div', { className: 'ocf-log-toolbar' }, h('button', { type: 'button', disabled: busy, onClick: load }, t('refresh'))));
    }

    // One settings page with three tabs: the log viewer and the egress pool used
    // to live in separate sections, which read as two unrelated plugins.
    function BridgePanel(props) {
      const t = (props && props.t) || BridgePanel.t || fallbackT;
      const rpc = (props && props.rpc) || BridgePanel.rpc || null;
      const [tab, setTab] = useState('logs');
      const styleRef = useRef(null);

      useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        try {
          const el = document.createElement('style');
          el.textContent = CSS;
          document.head.appendChild(el);
          styleRef.current = el;
          return () => {
            if (el.parentNode) el.parentNode.removeChild(el);
          };
        } catch (e) {
          return undefined;
        }
      }, []);

      return h(
        'div',
        { className: 'ocf-log-wrap' },
        h('h1', { style: { margin: '0 0 4px', fontSize: '18px', color: 'var(--dsw-alias-label-primary, #18181b)' } }, t('pageTitle')),
        h('p', { className: 'ocf-log-note' }, t('pageIntro')),
        // Tabs and panel share one zero-gap column: the outer wrap's 12px gap
        // would separate the strip's baseline from the panel and leave the
        // top corners visually open.
        h(
          'div',
          { className: 'ocf-tabbed' },
          h(
            'div',
            { className: 'ocf-tabs', role: 'tablist', 'aria-label': t('pageTitle') },
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                id: 'ocf-tab-logs',
                'aria-selected': tab === 'logs',
                'aria-controls': 'ocf-tabpanel',
                'data-active': tab === 'logs',
                className: `ocf-tab${tab === 'logs' ? ' is-active' : ''}`,
                onClick: () => setTab('logs'),
              },
              t('tabLogs'),
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                id: 'ocf-tab-proxies',
                'aria-selected': tab === 'proxies',
                'aria-controls': 'ocf-tabpanel',
                'data-active': tab === 'proxies',
                className: `ocf-tab${tab === 'proxies' ? ' is-active' : ''}`,
                onClick: () => setTab('proxies'),
              },
              t('tabProxies'),
            ),
            h('button', {
              type: 'button', role: 'tab', id: 'ocf-tab-context',
              'aria-selected': tab === 'context', 'aria-controls': 'ocf-tabpanel',
              'data-active': tab === 'context', className: `ocf-tab${tab === 'context' ? ' is-active' : ''}`,
              onClick: () => setTab('context'),
            }, t('tabContext')),
          ),
          h(
            'div',
            { className: 'ocf-tabpanel', id: 'ocf-tabpanel', role: 'tabpanel', 'aria-labelledby': `ocf-tab-${tab}` },
            tab === 'logs' ? h(LogPanel, { rpc, t }) : tab === 'proxies' ? h(ProxyPanel, { rpc, t }) : h(ContextPanel, { rpc, t }),
          ),
        ),
      );
    }

    return {
      // Only slots is a hard dependency; locale/connection degrade gracefully.
      inject: ['slots'],
      apply(ctx) {
        // 1. Locale — register the namespace BEFORE binding it; bind() on an
        // unregistered namespace can throw. Each step is independently guarded
        // so a locale failure cannot prevent the settings page from mounting.
        let t = fallbackT;
        try {
          // Cordis rejects an uninjected `ctx.locale` read; ctx.get keeps locale optional.
          const locale = typeof ctx.get === 'function' ? ctx.get('locale') : undefined;
          if (locale && typeof locale.register === 'function') {
            let dispose = null;
            try {
              dispose = locale.register(NS, { en, zh, ru });
            } catch (e) {
              // Some hosts only accept the per-locale form for custom namespaces.
              try {
                const d1 = locale.register(NS, 'en', en);
                const d2 = locale.register(NS, 'zh', zh);
                const d3 = locale.register(NS, 'ru', ru);
                dispose = () => {
                  if (typeof d1 === 'function') d1();
                  if (typeof d2 === 'function') d2();
                  if (typeof d3 === 'function') d3();
                };
              } catch (e2) {
                console.error('[dsh-opencode-bridge] locale register failed:', e2);
              }
            }
            if (typeof dispose === 'function' && typeof ctx.effect === 'function') ctx.effect(() => dispose);
          }
          if (locale && typeof locale.bind === 'function') {
            t = locale.bind(NS) || fallbackT;
          }
        } catch (e) {
          console.error('[dsh-opencode-bridge] locale setup failed:', e);
        }

        // 2. RPC client — soft access; the panel reports "unreachable" if absent.
        let rpc = null;
        try {
          const connection = ctx.get ? ctx.get('connection') : ctx.connection;
          rpc = (connection && connection.rpc) || null;
        } catch (e) {
          console.error('[dsh-opencode-bridge] connection lookup failed:', e);
        }

        // Statics as a fallback for hosts that do not forward registration props.
        LogPanel.t = t;
        LogPanel.rpc = rpc;
        ProxyPanel.t = t;
        ProxyPanel.rpc = rpc;
        ContextPanel.t = t;
        ContextPanel.rpc = rpc;
        BridgePanel.t = t;
        BridgePanel.rpc = rpc;

        // 3. Slot registration — guarded and optional-chained: the settings
        // slot may not be declared yet at activation time. One section only:
        // diagnostics, proxies and context preferences are tabs inside it.
        try {
          if (ctx.slots && typeof ctx.slots.inject === 'function' && typeof ctx.slots.register === 'function') {
            ctx.slots.inject('settings.section', () =>
              ctx.slots.register(
                {
                  name: 'settings.section',
                  id: 'opencode-bridge',
                  order: 30,
                  label: () => t('nav'),
                  inject: () => ({ rpc, t }),
                },
                BridgePanel,
              ),
            );
          } else {
            console.error('[dsh-opencode-bridge] slots service unavailable; settings page not registered');
          }
        } catch (e) {
          // Never rethrow: a failed activation is a fatal web-boot error.
          console.error('[dsh-opencode-bridge] settings registration failed:', e);
        }
      },
    };
  },
});

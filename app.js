// ============================================================================
// 全渠道对外宣传内容工作台 Core Engine v3 (Windows & Mac Universal)
// ============================================================================
(function () {
  const STORAGE_KEY = 'recruit_poster_studio_state_v1';

  const PALETTES = {
    royal:  { name: '经典皇家蓝',   dot: '#245BDB', accent: '#245BDB', secondary: '#2932E1', bgTop: '#ECF2FF', bgBottom: '#F3F7FF', pillBg: '#EEF3FF', pillBorder: '#CBDCFF', darkFooter: '#0D1B36' },
    indigo: { name: '科技蓝紫', dot: '#4F46E5', accent: '#3B3FE8', secondary: '#06B6D4', bgTop: '#EEF2FF', bgBottom: '#ECFEFF', pillBg: '#EEF2FF', pillBorder: '#C7D2FE', darkFooter: '#111633' },
    cobalt: { name: '海蔚深蓝', dot: '#0284C7', accent: '#0284C7', secondary: '#2563EB', bgTop: '#F0F9FF', bgBottom: '#EFF6FF', pillBg: '#F0F9FF', pillBorder: '#BAE6FD', darkFooter: '#0C2136' },
    coral:  { name: '活力珊瑚', dot: '#EA580C', accent: '#EA580C', secondary: '#F43F5E', bgTop: '#FFF7ED', bgBottom: '#FFF1F2', pillBg: '#FFF7ED', pillBorder: '#FED7AA', darkFooter: '#261410' },
    violet: { name: '星云幻紫', dot: '#7C3AED', accent: '#7C3AED', secondary: '#A855F7', bgTop: '#F5F3FF', bgBottom: '#FDF4FF', pillBg: '#F5F3FF', pillBorder: '#DDD6FE', darkFooter: '#1A1130' },
    berry:  { name: '甜酷莓粉', dot: '#DB2777', accent: '#DB2777', secondary: '#EC4899', bgTop: '#FDF2F8', bgBottom: '#FFF1F2', pillBg: '#FDF2F8', pillBorder: '#FBCFE8', darkFooter: '#271120' }
  };

  const ICON_LABELS = {
    auto:              '🪄 随模版风格自动切换',
    pro_oem_mobile:    '📱 黑曜手机·全球生态（专业3D）',
    pro_ai_neural:     '💠 晶透芯片·智能核心（专业3D）',
    pro_biz_growth:    '📊 蓝晶增长·全球商业（专业3D）',
    hero_cluster:      '🪐 星球耳机总览（活力3D）',
    icon_ai:           '🤖 AI智能棱镜（活力3D）',
    icon_monetization: '🌏 全球数据增长（活力3D）',
    icon_social:       '🎬 社媒场记板（活力3D）',
    icon_voice:        '🎙️ 樱花语音麦（活力3D）',
    icon_fandom:       '💖 追星应援棒（活力3D）'
  };

  const POSTER_STYLES = {
    auto:       { label: '🪄 按岗位名称自动适配', short: '🪄 自动适配' },
    vibrant:    { label: '✨ 活力种草风',         short: '✨ 活力种草' },
    minimal:    { label: '💼 专业极简风',         short: '💼 专业极简' },
    royal_blue: { label: '🟦 品牌皇家蓝满底',     short: '🟦 品牌蓝' }
  };

  function loadInitialState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.brand && parsed.recruitment) return parsed;
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(window.DEFAULT_CAMPAIGN_DATA));
  }

  let state = loadInitialState();
  function persistState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function isFulltimeMode() {
    return state.activeScenario === 'fulltime';
  }

  function getActiveCampaign() {
    if (!state.fulltime) {
      state.fulltime = JSON.parse(JSON.stringify(window.DEFAULT_CAMPAIGN_DATA.fulltime));
    }
    return state.activeScenario === 'fulltime' ? state.fulltime : state.recruitment;
  }

  function extractCleanUrl(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/https?:\/\/[^\s"'<>]+/i);
    if (m) return m[0];
    return s.replace(/^(?:官网|投递|直投|网申)?(?:链接|地址|入口|网址)[:：\s]+/, '').trim();
  }

  const qrImgCache = {};

  let ui = {
    format: 'xhs_3x4',       // xhs_3x4 | wechat_long
    activeSlideIdx: 0,
    editingRoleIdx: 0,
    forceOverviewOnSingle: false,
    copyChannel: 'xhs',      // xhs | wechat_group | moments | hr_kit
    xhsTone: 'friendly',     // friendly | viral | minimal
    groupMode: 'short',      // short | full
    momentsTone: 'direct',   // direct | warm | minimal
    serverOnline: false,
    apiBase: '',
    stagedScreenshots: [],
    ocrBusy: false,
    ocrStatusText: '',
    aiCopyOverrides: {},
    aiBusy: false
  };

  // ==========================================================================
  // Optional External LLM Connector (Zero-Dependency Local Default + Optional API)
  // ==========================================================================
  const AI_CFG_KEY = 'recruit_poster_studio_ai_cfg_v1';
  const AI_PROVIDERS = {
        deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    doubao:   { label: '字节豆包', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-1-5-pro-32k-250115' },
    gemini:   { label: 'Gemini',   baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
    openai:   { label: 'OpenAI',   baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    custom:   { label: '自定义AI', baseUrl: '', model: '' }
  };

  function loadAiConfig() {
    try {
      const raw = localStorage.getItem(AI_CFG_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') return p;
      }
    } catch (_) {}
    return {
      enabled: false,
      provider: 'deepseek',
      baseUrl: AI_PROVIDERS.deepseek.baseUrl,
      model: AI_PROVIDERS.deepseek.model,
      apiKey: ''
    };
  }

  let aiConfig = loadAiConfig();
  function saveAiConfig() {
    try { localStorage.setItem(AI_CFG_KEY, JSON.stringify(aiConfig)); } catch (_) {}
    updateAiHeaderBadge();
  }

  function isAiActive() {
    return !!(aiConfig.enabled && aiConfig.apiKey && aiConfig.baseUrl && aiConfig.model);
  }

  function updateAiHeaderBadge() {
    const btn = document.getElementById('btnOpenAiConfig');
    if (!btn) return;
    if (isAiActive()) {
      const pName = AI_PROVIDERS[aiConfig.provider]?.label || '自定义AI';
      btn.textContent = `🟢 AI已接：${pName}`;
      btn.className = 'h-8 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs text-emerald-700 font-semibold transition flex items-center gap-1 whitespace-nowrap';
    } else {
      btn.textContent = '🤖 AI模型：本地免费';
      btn.className = 'h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 font-semibold transition flex items-center gap-1 whitespace-nowrap';
    }
  }

  async function callExternalLLM(sysPrompt, userPrompt, temp = 0.4, overrideCfg = null) {
    const cfg = overrideCfg || aiConfig;
    const base = String(cfg.baseUrl || '').trim().replace(/\/+$/, '');
    const key = String(cfg.apiKey || '').trim();
    const model = String(cfg.model || '').trim();
    if (!base || !key || !model) throw new Error('请先填写完整的接口地址、API Key 和模型名称');

    const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
    const bodyObj = {
      model,
      temperature: temp,
      messages: [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userPrompt }
      ]
    };

    // 1. Try direct browser fetch first (works in both server mode & standalone single-file HTML!)
    let data = null;
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify(bodyObj)
      });
      if (!resp.ok) {
        const errTxt = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errTxt.slice(0, 140)}`);
      }
      data = await resp.json();
    } catch (directErr) {
      // 2. Fallback to local server proxy if CORS blocked in browser
      if (ui.serverOnline) {
        const proxyResp = await fetch(`${ui.apiBase}/api/llm-proxy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ baseUrl: base, apiKey: key, body: bodyObj })
        });
        if (!proxyResp.ok) {
          const pErr = await proxyResp.text();
          throw new Error(pErr.slice(0, 160));
        }
        data = await proxyResp.json();
      } else {
        throw directErr;
      }
    }

    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('模型返回内容为空，请检查模型名称是否正确');
    return String(content).trim();
  }

  function parseJsonFromLLM(txt) {
    const stripped = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1));
    }
    return JSON.parse(stripped);
  }

  const imgCache = {};
  function preloadAssets(cb) {
    const assets = window.WORKBENCH_ASSETS || {};
    const keys = Object.keys(assets);
    if (!keys.length) { cb(); return; }
    let loaded = 0;
    keys.forEach(k => {
      const im = new Image();
      im.onload = im.onerror = () => { if (++loaded === keys.length) cb(); };
      im.src = assets[k];
      imgCache[k] = im;
    });
  }

  async function probeJsonPing(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('ping status ' + r.status);
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) throw new Error('not json');
    const j = await r.json();
    if (!j || j.ok !== true) throw new Error('invalid ping');
    return j;
  }

  const isLocalHostOrFile = (
    window.location.protocol === 'file:' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === 'localhost'
  );

  if (isLocalHostOrFile) {
    probeJsonPing('/api/ping')
      .then(() => { ui.serverOnline = true; ui.apiBase = ''; })
      .catch(() => probeJsonPing('http://127.0.0.1:8765/api/ping').then(() => { ui.serverOnline = true; ui.apiBase = 'http://127.0.0.1:8765'; }))
      .catch(() => { ui.serverOnline = false; })
      .finally(() => updateServerBadge());
  } else {
    ui.serverOnline = false;
    setTimeout(updateServerBadge, 0);
  }

  function updateServerBadge() {
    const el = document.getElementById('serverStatusBadge');
    if (!el) return;
    if (ui.serverOnline) {
      el.textContent = '🟢 本机极速识图已就绪';
      el.className = 'text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-medium';
    } else {
      el.textContent = '🟢 网页智能识图已就绪';
      el.className = 'text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-medium';
    }
  }

  // ==========================================================================
  // Text Sanitization & Zero-Ellipsis Smart Tag / Summary Distillers
  // ==========================================================================
  function clean(str) {
    if (!str) return '';
    let s = String(str)
      .replace(/买习生|头习生|实刁生/g, '实习生');
    if (state.brand.hideHeadcount) {
      s = s.replace(/招聘人数[:：\s]*\d+\s*人?/g, '');
      s = s.replace(/招募[:：\s]*\d+\s*人/g, '火热招募');
      s = s.replace(/[（(]\s*\d+\s*人\s*[）)]/g, '');
    }
    (state.brand.redactedKeywords || []).forEach(rawKw => {
      const kw = (rawKw || '').trim();
      if (!kw) return;
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp('\\/' + esc, 'g'), '')
           .replace(new RegExp(esc + '\\/', 'g'), '')
           .replace(new RegExp('、' + esc, 'g'), '')
           .replace(new RegExp(esc + '、', 'g'), '')
           .replace(new RegExp(esc, 'g'), '');
    });
    return s.trim();
  }

  function inferThemeAndIcon(title, corpus, idx = 0) {
    const titleOnly = String(title || '').toLowerCase();
    const t = (titleOnly + ' ' + String(corpus || '')).toLowerCase();
    if (/商务|预装|渠道|bd|oem|销售|客户|生态合作|战投/i.test(titleOnly)) return { theme: 'royal', icon: 'auto' };
    if (/多模态|agent|大模型|llm|语音模型|nlp|(?:^|[^a-z])ai(?:[^a-z]|$)/i.test(t)) return { theme: 'indigo', icon: 'icon_ai' };
    if (/算法|深度学习|机器学习|ctr|cvr|推荐系统|变现|商业化|sql|数据挖掘|商务|预装|oem/i.test(t)) return { theme: 'cobalt', icon: 'icon_monetization' };
    if (/社媒|kol|koc|tiktok|youtube|instagram|达人/i.test(t)) return { theme: 'coral', icon: 'icon_social' };
    if (/追星|推し|担当|音乐诊断|饭圈/i.test(t)) return { theme: 'berry', icon: 'icon_fandom' };
    if (/语音房|音频社交/i.test(t)) return { theme: 'violet', icon: 'icon_voice' };
    const tKeys = ['royal', 'indigo', 'cobalt', 'coral', 'violet', 'berry'];
    const iKeys = ['icon_ai', 'icon_monetization', 'icon_social', 'icon_voice', 'icon_fandom'];
    return { theme: tKeys[idx % tKeys.length], icon: iKeys[idx % iKeys.length] };
  }

  function inferPosterStyleFromRole(role) {
    if (!role) return isFulltimeMode() ? 'minimal' : 'vibrant';
    const titleStr = clean(role.title || '');
    const deptStr = clean(role.dept || '');
    const dutyStr = (role.duties || []).map(d => clean((d.lead || '') + (d.body || ''))).join(' ');
    const corpus = `${titleStr} ${deptStr} ${dutyStr}`;

    // Social / Fandom / Youthful Creator & Intern roles -> ✨ 活力种草风 (图4)
    if (/追星|饭圈|推し|社媒|kol|koc|达人|社区|内容种草/i.test(titleStr)) return 'vibrant';
    if (/实习/.test(titleStr) && !/商务|预装|oem|渠道|战投/i.test(titleStr)) return 'vibrant';

    // Business / OEM / BD / Engineering / AI / Full-time roles -> 💼 专业极简风 (图5)
    if (/商务|预装|渠道|bd|oem|销售|大客户|拓展|生态合作|战略合作|战投|算法|大模型|agent|多模态|研发|工程师|架构|经理|专家|总监/i.test(titleStr)) {
      return 'minimal';
    }
    if (/oem|手机厂商|预装|商务谈判|深度学习|大模型/i.test(corpus)) return 'minimal';
    return isFulltimeMode() ? 'minimal' : 'vibrant';
  }

  function resolvePosterStyle(roleOrNull = null) {
    const camp = getActiveCampaign();
    const sel = camp.posterStyle || 'auto';
    if (sel !== 'auto' && POSTER_STYLES[sel]) return sel;
    if (roleOrNull) return inferPosterStyleFromRole(roleOrNull);

    const roles = camp.roles || [];
    if (!roles.length) return isFulltimeMode() ? 'minimal' : 'vibrant';
    if (roles.length === 1) return inferPosterStyleFromRole(roles[0]);

    let minCount = 0;
    roles.forEach(r => { if (inferPosterStyleFromRole(r) === 'minimal') minCount++; });
    return minCount >= Math.ceil(roles.length * 0.5) ? 'minimal' : 'vibrant';
  }

  function resolveRoleIllustrationKey(role, styleKey) {
    if (!role) return (styleKey === 'minimal' || styleKey === 'royal_blue') ? 'pro_biz_growth' : 'hero_cluster';
    const rawIcon = role.icon || 'auto';
    // Respect explicit manual user choice if they deliberately picked a specific icon
    if (role._manualIcon && rawIcon !== 'auto' && imgCache[rawIcon]) return rawIcon;

    const corpus = `${role.title || ''} ${role.dept || ''} ${(role.duties || []).map(d => (d.lead || '') + (d.body || '')).join(' ')}`;
    if (styleKey === 'minimal' || styleKey === 'royal_blue') {
      if (rawIcon.startsWith('pro_') && imgCache[rawIcon]) return rawIcon;
      if (/oem|预装|手机|终端|app|移动出海|运营商/i.test(corpus) && imgCache['pro_oem_mobile']) return 'pro_oem_mobile';
      if (/ai|算法|大模型|agent|多模态|语音模型|深度学习|研发|工程|nlp|python/i.test(corpus) && imgCache['pro_ai_neural']) return 'pro_ai_neural';
      if (imgCache['pro_biz_growth']) return 'pro_biz_growth';
      if (imgCache['pro_oem_mobile']) return 'pro_oem_mobile';
    } else {
      // ✨ 活力种草风 (图4): use playful pastel 3D illustrations
      if (rawIcon && rawIcon !== 'auto' && !rawIcon.startsWith('pro_') && imgCache[rawIcon]) return rawIcon;
      if (/追星|饭圈|推し|音乐诊断/i.test(corpus)) return 'icon_fandom';
      if (/语音房|音频社交/i.test(corpus)) return 'icon_voice';
      if (/社媒|kol|koc|tiktok|youtube|instagram|达人/i.test(corpus)) return 'icon_social';
      if (/ai|算法|大模型|agent|多模态|语音模型|深度学习/i.test(corpus)) return 'icon_ai';
      return 'icon_monetization';
    }
    return (rawIcon !== 'auto' && imgCache[rawIcon]) ? rawIcon : 'icon_monetization';
  }

  function resolveOverviewIllustrationKey(camp, styleKey) {
    const roles = (camp && camp.roles) || [];
    if (styleKey === 'minimal' || styleKey === 'royal_blue') {
      if (roles.length === 1) return resolveRoleIllustrationKey(roles[0], styleKey);
      if (imgCache['pro_biz_growth']) return 'pro_biz_growth';
      if (imgCache['pro_oem_mobile']) return 'pro_oem_mobile';
    }
    return (camp && camp.heroIcon && imgCache[camp.heroIcon]) ? camp.heroIcon : 'hero_cluster';
  }

  function buildRoleCandidateTagPool(role) {
    const titleStr = clean(role.title || '');
    const dutyStr = (role.duties || []).map(d => clean((d.lead || '') + (d.body || ''))).join(' ； ');
    const reqStr = (role.requirements || []).map(q => clean((q.lead || '') + (q.body || ''))).join(' ； ');
    const combined = `${titleStr} ${dutyStr} ${reqStr}`;

    const mDur = combined.match(/(?:连续|至少能|至少)?实习\s*(\d+\s*个月)/);
    const durPart = mDur ? mDur[1].replace(/\s+/g, '') + '+' : '';
    const mDay = combined.match(/(?:每周|一周)(?:至少)?(?:出勤)?\s*(\d+\s*天)/);
    const dayPart = mDay ? '每周' + mDay[1].replace(/\s+/g, '') + '+' : '';
    const mExp = combined.match(/(\d+)\s*年以上(?:相关)?(?:工作|行业|商务|产品|研发|运营|渠道|市场)?经验/);
    const schedBadge = (durPart || dayPart)
      ? '🗓️ ' + [durPart ? '实习' + durPart : '', dayPart].filter(Boolean).join(' · ')
      : (mExp ? `💼 ${mExp[1]}年以上相关经验` : '');

    const rules = [
      // Hard highlights & Differentiators
      [/自己在追星|推し|担当/i, '💖 硬性：自己在追星!', 'fandom_hard'],
      [/ai\s*native.*放宽/i, '🧠 AI Native可放宽语言', 'ai_native'],
      [/kol.*最优先|达人.*最优先|社媒.*最优先/i, '🌟 达人/海外社媒经验最优先', 'kol_top'],
      // Full-Time / Business Development / OEM / Commercialization
      [/oem.*预装|手机厂商.*预装|预装业务/i, '📱 OEM手机厂商预装', 'oem_bd'],
      [/商业化广告合作|商业化变现|oem\s*商业化/i, '📈 商业化广告战略合作', 'comm_coop'],
      [/商务谈判|渠道拓展|业务开拓|高层互访/i, '🤝 海外商务拓展 BD', 'bd_neg'],
      [/手机大厂|出海大厂|大厂工作经验|大厂背景/i, '🌏 手机/出海大厂优先', 'bigtech_bg'],
      [/跨部门.*协同|按时、高质量|端到端/i, '⚡ 跨团队高效协同交付', 'cross_team'],
      // AI / Algorithm / Engineering / Modern AI Tooling (Core Duties First)
      [/多模态.*agent|agent.*多模态/i, '🤖 多模态智能体 Agent', 'agent_mm'],
      [/(?:^|[^a-z])agent(?:[^a-z]|$)/i, '🤖 智能体 Agent 研发', 'agent_mm'],
      [/多模态|vlm|视觉语言/i, '🧠 多模态大模型', 'agent_mm'],
      [/ctr|cvr|出价优化|广告排序|计算广告/i, '📈 CTR预估 / 广告排序', 'ad_algo'],
      [/rankmixer|hllm|rq-vae|前沿深度学习/i, '🔬 前沿深度学习架构', 'dl_arch'],
      [/推荐系统|召回|粗排|精排/i, '🎯 推荐与排序模型', 'rec_sys'],
      [/深度学习|机器学习|pytorch|tensorflow/i, '🔬 深度学习模型研发', 'dl_arch'],
      [/强化学习|rlhf|dpo|ppo|grpo/i, '🎯 强化学习与对齐', 'rl'],
      [/推理与交互|理解、推理|复杂问题|研究自驱力/i, '🧠 理解推理与前沿探索', 'reasoning'],
      [/cursor|codex|ai\s*coding/i, '⚡ AI Coding (Cursor/Codex)', 'ai_coding'],
      [/业务场景.*落地|实际业务场景/i, '🚀 核心场景技术落地', 'landing'],
      [/(?:^|[^a-z])llm(?:[^a-z]|$)|大语言模型|大模型/i, '✨ 大模型研发与落地', 'llm'],
      [/语音模型/i, '🎙️ 语音模型定向调优', 'speech'],
      [/自动化评测|评测流水线/i, '📊 自动化评测体系', 'eval'],
      [/a\/b\s*测试|离线评估/i, '🧪 离线评估与 A/B 测试', 'abtest'],
      [/spark|flink|特征\s*pipeline|大数据/i, '⚡ Spark / 特征工程', 'bigdata'],
      [/python.*linux|linux.*python|熟练掌握\s*python|熟悉\s*python/i, '💻 Python / 算法研发', 'py'],
      [/golang|go语言|分布式|微服务|高并发/i, '⚙️ 分布式后端研发', 'backend'],
      [/react|vue|typescript|前端/i, '🎨 前端工程化实战', 'fe'],
      [/figma|交互设计|视觉设计|ui\/ux/i, '🎨 UI/UX 体验设计', 'design'],
      // Bonus / Academic / Education Highlights
      [/高质量论文|发表过.*论文|专利.*论文|论文.*专利|顶会/i, '📄 论文/专利经验加分', 'paper'],
      [/开源项目/i, '🌟 优秀开源经验优先', 'oss'],
      [/研究成果|研究或实践经验/i, '📄 科研/实践经验优先', 'paper'],
      [/博士/i, '🎓 硕博学历优先', 'edu'],
      [/硕士及以上/i, '🎓 硕士及以上学历', 'edu'],
      // Product / Overseas / Operations / Languages
      [/koc|kol|达人营销|达人筛选/i, '📱 KOC/KOL 达人营销', 'kol_ops'],
      [/youtube|tiktok|instagram/i, '🎬 YouTube / TikTok / IG', 'yt_ig'],
      [/音乐诊断|ai\s*h5/i, '🎵 音乐诊断 / AI H5', 'music_h5'],
      [/语音房/i, '🎙️ 语音房核心运营', 'voice_room'],
      [/广告变现/i, '🌏 海外广告变现', 'monetize'],
      [/(?:^|[^a-z])sql(?:[^a-z]|$)|数据挖掘/i, '📊 SQL / 数据挖掘', 'sql'],
      [/x\s*\/\s*line|line\s*群/i, '🔥 X / LINE 社群传播', 'x_line'],
      [/母语者优先/i, '🇯🇵 日语 N1 / 母语优先', 'jp_lang'],
      [/专八/i, '🇯🇵 日语 N1 / 专八', 'jp_lang'],
      [/n1\s*[\/／]\s*n2|n1或n2/i, '✍️ 日语 N1 / N2 读写', 'jp_lang'],
      [/n1/i, '🇯🇵 日语 N1 及以上', 'jp_lang'],
      [/日语流利/i, '🗣️ 日语流利优先', 'jp_lang'],
      [/英语流利|英文.*沟通|cet-6|雅思|托福/i, '🌐 英语沟通流利', 'en_lang'],
      [/熟悉日本文化|日本网络文化/i, '🌸 熟悉日本本土文化', 'jp_culture'],
      [/日本留学|海外生活|交换经历|海外学习/i, '✈️ 海外/留学经历加分', 'overseas_exp']
    ];

    const matched = [];
    const usedGroups = new Set();
    for (const [rx, badge, grp] of rules) {
      if (grp && usedGroups.has(grp)) continue;
      if (rx.test(combined) && !matched.includes(badge)) {
        matched.push(clean(badge));
        if (grp) usedGroups.add(grp);
      }
    }

    // Mine concise authentic phrases directly from JD bullets
    const mined = [];
    (role.duties || []).concat(role.requirements || []).forEach(b => {
      if (b.lead) {
        const k = clean(b.lead).replace(/[：:\s]/g, '').replace(/^(面向.*的|基于.*的)/, '');
        if (k.length >= 3 && k.length <= 10 && !/^(工作职责|任职资格|任职要求|加分项|语言能力|专业背景)$/.test(k)) {
          mined.push('✨ ' + k);
        }
      }
      const mParen = clean(b.body || '').match(/[（(](?:如|例如)?([^）)]{3,14})[）)]/);
      if (mParen) {
        const p = mParen[1].split(/[、，,]/)[0].trim();
        if (p.length >= 3 && p.length <= 11 && !/母语者优先/.test(p)) mined.push('🔹 ' + p);
      }
    });
    for (const c of mined) {
      const cc = clean(c);
      if (!matched.some(existing => existing.includes(cc.slice(2)))) {
        matched.push(cc);
      }
    }

    return { matched, schedBadge: clean(schedBadge) };
  }

  function generateSmartTagsForRole(role, variantOffset = 0, forceFulltime = null) {
    const fullMode = forceFulltime !== null ? forceFulltime : (isFulltimeMode() || !/实习/.test(role.title || ''));
    const { matched, schedBadge } = buildRoleCandidateTagPool(role);
    const fallbacks = fullMode
      ? ['🌏 亿级海外业务平台', '🚀 核心业务Owner', '💼 全球化高成长舞台', '🤝 跨团队敏捷协同']
      : ['💡 Mentor 亲带', '🌏 亿级海外业务视野', '🚀 核心业务实战', '🤝 跨团队敏捷协作'];
    const pool = matched.slice();
    for (const fb of fallbacks) {
      if (pool.length >= 6) break;
      if (!pool.includes(fb)) pool.push(fb);
    }

    const needCount = schedBadge ? 3 : 4;
    const picked = [];
    if (pool.length <= needCount) {
      picked.push(...pool);
    } else if (variantOffset === 0) {
      picked.push(...pool.slice(0, needCount));
    } else {
      // Keep primary identity tag on even clicks or rotate window across all authentic JD tags so user sees real refresh!
      const n = pool.length;
      const start = variantOffset % n;
      for (let i = 0; i < needCount; i++) {
        const item = pool[(start + i) % n];
        if (!picked.includes(item)) picked.push(item);
      }
    }

    if (schedBadge && picked.length < 4 && !picked.includes(schedBadge)) {
      picked.push(schedBadge);
    }
    for (const fb of fallbacks) {
      if (picked.length >= 4) break;
      if (!picked.includes(fb)) picked.push(fb);
    }
    return picked.slice(0, 4).map(clean);
  }

  // Distill a single JD duty bullet into a crisp, complete 5-16 char module phrase (ZERO ellipsis!)
  function distillSingleDutyPhrase(bullet) {
    const leadRaw = clean(bullet.lead || '').replace(/[：:\s]+$/, '');
    const bodyRaw = clean(bullet.body || '');
    const full = clean((bullet.lead || '') + (bullet.body || ''));
    if (!full) return '';

    // 1. High-precision semantic module synthesis
    const semanticRules = [
      [/oem.*预装.*拓展|手机厂商.*预装/i, 'OEM手机厂商预装拓展'],
      [/商务谈判|挖掘.*手机厂商.*机会/i, '头部厂商开拓与商务谈判'],
      [/商业化广告合作|oem\s*商业化/i, '商业化广告战略合作'],
      [/日常厂商业务对接|高层互访/i, '厂商关系维护与高层互访'],
      [/跨部门.*协同.*交付|按时、高质量/i, '跨团队端到端协同交付'],
      [/ctr\s*\/\s*cvr|出价优化|广告排序/i, 'CTR/CVR预估与排序建模'],
      [/rankmixer|hllm|rq-vae|前沿深度学习架构/i, '前沿深度学习架构应用'],
      [/特征\s*pipeline.*(?:集成|生产系统|线上)/i, '特征工程与线上模型集成'],
      [/特征\s*pipeline/i, '高扩展特征Pipeline构建'],
      [/离线评估.*a\s*\/\s*b\s*测试|a\s*\/\s*b\s*测试/i, '离线评估与线上A/B迭代'],
      [/计算广告.*最新进展|推荐系统.*最新进展/i, '计算广告前沿探索落地'],
      [/多模态\s*agent.*(?:理解|推理|交互)/i, '多模态Agent理解推理研究'],
      [/最新研究进展.*转化|研究成果转化为/i, '前沿技术追踪与方案转化'],
      [/多模态能力与智能\s*agent|业务场景中的落地/i, '智能体业务场景落地'],
      [/cursor|codex|ai\s*coding/i, 'AI Coding高效研发'],
      [/撰写.*(?:专利|论文)|专利、论文/i, '专利与高水平论文产出'],
      [/语音模型定向调优/i, '语音模型定向调优'],
      [/自动化评测体系|自动化评测流水线/i, '自动化评测体系搭建'],
      [/测试\s*case.*对标|分维度对标/i, '测试集构建与对标驱动'],
      [/全链路.*体验诊断|badcase\s*回溯/i, '全链路交互体验诊断'],
      [/日本市场.*koc|日本市场.*kol|达人筛选.*排期/i, '日本市场KOC/KOL达人营销'],
      [/youtube.*tiktok|创作者.*挖掘|挖掘.*日本创作者/i, 'YouTube/TikTok/IG创作者挖掘'],
      [/跟进脚本|视频初稿/i, '达人脚本与视频内容把控'],
      [/数据回收|cpi.*cpm/i, '投放追踪与核心数据复盘'],
      [/广告变现.*数据挖掘|探索用户增长和商业变现/i, '海外产品广告变现与数据洞察'],
      [/广告平台.*媒体代理商|海外广告平台/i, '海外广告平台与代理商对接'],
      [/产品功能迭代与活动策划/i, '产品功能与活动策划日常迭代'],
      [/语音房.*头部用户|个性化资源配置/i, '语音房头部用户与资源运营'],
      [/音乐诊断|ai\s*h5/i, '音乐诊断/AI H5免代码独立产出'],
      [/追星热点|x\s*\/\s*line\s*社群|line\s*群/i, '追星热点企划与X/LINE裂变传播']
    ];
    for (const [rx, phrase] of semanticRules) {
      if (rx.test(full)) return phrase;
    }

    // 2. Clean structured lead if concise and descriptive
    if (leadRaw) {
      const shortLead = leadRaw
        .replace(/^(面向[^的]{1,10}的|基于[^的]{1,10}的)/, '')
        .trim();
      if (shortLead.length >= 4 && shortLead.length <= 15 && !/^(工作职责|岗位职责|核心职责|日常工作|其他)$/.test(shortLead)) {
        return shortLead;
      }
    }

    // 3. Universal clause compression without ANY truncation ellipsis
    let s = bodyRaw || full;
    s = s.replace(/（[^）]*）|\([^)]*\)/g, '');
    const clauses = s.split(/[。；;，,]/).map(c => c.trim()).filter(Boolean);
    for (let c of clauses) {
      c = c
        .replace(/^(负责|协助推进|协助完成|协助整理|协助|参与|围绕|针对|结合[^，,]{1,10}|根据[^，,]{1,10}|持续跟进|持续输出|跟踪|深入理解|探索|开展严谨的|开展|与[^，,]{1,10}(?:合作|协作)|独立完成|配合团队)\s*/g, '')
        .replace(/(等核心数据|等相关工作|等日常工作|等工作|提供参考|并推动持续迭代优化|并探索其在业务中的落地应用)$/g, '')
        .trim();
      if (c.length >= 4 && c.length <= 16) return c;
      if (c.length > 16) {
        const subParts = c.split(/[与及和并、]/).map(p => p.trim()).filter(Boolean);
        if (subParts.length >= 2 && (subParts[0] + '与' + subParts[1]).length <= 16) {
          return subParts[0] + '与' + subParts[1];
        }
        const deIdx = c.lastIndexOf('的');
        if (deIdx > 0 && c.length - deIdx - 1 >= 4 && c.length - deIdx - 1 <= 14) {
          return c.slice(deIdx + 1);
        }
        return c.slice(0, 15);
      }
    }
    return clean(full).slice(0, 15);
  }

  function distillRoleOverviewSummary(role, variantOffset = 0) {
    const duties = role.duties || [];
    if (!duties.length) return clean(role.title || '核心业务实战岗位');

    const phrases = [];
    duties.forEach(d => {
      const p = clean(distillSingleDutyPhrase(d));
      if (p && !phrases.some(x => x === p || x.includes(p) || p.includes(x))) {
        phrases.push(p);
      }
    });

    if (!phrases.length) return clean(role.title || '核心业务实战岗位');
    if (phrases.length === 1) return phrases[0];

    let ordered = phrases.slice();
    if (variantOffset > 0 && phrases.length > 2) {
      // Keep core 1st module anchored and rotate subsequent modules so summary stays accurate while refreshing!
      const rest = phrases.slice(1);
      const shift = variantOffset % rest.length;
      ordered = [phrases[0], ...rest.slice(shift), ...rest.slice(0, shift)];
    }

    if (ordered.length >= 3) {
      const three = `${ordered[0]} · ${ordered[1]} · ${ordered[2]}`;
      if (three.length <= 42) return three;
    }
    const two = `${ordered[0]} · ${ordered[1]}`;
    return two.length <= 44 ? two : ordered[0];
  }

  // Distill requirements into 2-3 concise phrases joined by ' · ' (ZERO ellipsis!) for WeChat Group & XHS brief
  function distillRoleReqSummary(role) {
    const reqs = role.requirements || [];
    if (!reqs.length) return '具备扎实专业功底与良好沟通自驱力';

    const fullReq = reqs.map(q => clean((q.lead || '') + (q.body || ''))).join(' ； ');
    const pts = [];

    // 1. Hard prerequisite / Education / Experience / Language
    if (/自己在追星/.test(fullReq)) pts.push('硬性要求自己在追星');
    if (/kol.*最优先|海外社交媒体营销.*最优先/i.test(fullReq)) pts.push('KOL/海外社媒经验最优先');
    if (/硕士及以上.*计算机|计算机.*硕士及以上/.test(fullReq)) pts.push('硕士及以上计算机相关');
    else if (/硕士及以上/.test(fullReq)) pts.push('硕士及以上学历');
    else if (/本科及以上/.test(fullReq)) pts.push('本科及以上学历');
    else if (/计算机科学、人工智能、语言学/.test(fullReq)) pts.push('CS/AI/语言学等相关背景');

    const mExpYr = fullReq.match(/(\d+)\s*年以上(?:相关)?(?:工作|行业|商务|产品|研发|运营|渠道|市场)?经验/);
    if (mExpYr) {
      if (/手机厂商.*优先|oem.*优先/i.test(fullReq)) {
        pts.push(`${mExpYr[1]}年以上经验(手机厂商背景优先)`);
      } else {
        pts.push(`${mExpYr[1]}年以上相关工作经验`);
      }
    }

    if (/日语\s*n1.*母语者优先/i.test(fullReq)) {
      pts.push(/ai\s*native.*放宽/i.test(fullReq) ? '日语N1/母语优先(AI强可放宽)' : '日语N1或母语水平优先');
    } else if (/专八/.test(fullReq)) {
      pts.push('日语N1/专八商务沟通');
    } else if (/n1\s*[\/／]\s*n2|n1或n2/i.test(fullReq)) {
      pts.push('日语N1/N2读写能力');
    } else if (/日语\s*n1/i.test(fullReq)) {
      pts.push('日语N1及以上水平');
    } else if (/日语流利/.test(fullReq)) {
      pts.push('日语沟通流利优先');
    } else if (/英语.*听说熟练|英语流利|英文听说读写流利|英语可作为工作语言/.test(fullReq)) {
      pts.push('英语听说熟练');
    }

    // 2. Technical / Domain / BD skills
    if (/python.*linux.*spark/i.test(fullReq)) pts.push('熟悉Python/Linux/Spark');
    else if (/熟练掌握\s*python.*(?:大模型|多模态|agent)/i.test(fullReq)) pts.push('熟练Python及多模态/Agent方向');
    else if (/python/i.test(fullReq)) pts.push('熟练掌握Python与算法基础');

    if (/cursor|codex|ai\s*coding/i.test(fullReq)) pts.push('熟练使用Cursor/Codex等AI Coding');
    if (/(?:^|[^a-z])sql(?:[^a-z]|$)/i.test(fullReq)) pts.push('熟悉SQL等数据分析工具');
    if (/youtube.*tiktok.*instagram/i.test(fullReq) && pts.length < 3) pts.push('熟悉YouTube/TikTok/IG生态');
    if (/测试裂变|饭圈/.test(fullReq) && pts.length < 3) pts.push('懂饭圈文化与裂变传播');
    if (/熟悉日本文化/.test(fullReq) && pts.length < 3) pts.push('熟悉日本文化与本土用户');
    if (/商务谈判|沟通谈判/.test(fullReq) && pts.length < 3) pts.push('商务谈判与跨团队推进力强');

    // 3. Papers / Open Source / Overseas / Schedule
    if (/高质量论文.*开源项目|开源项目/i.test(fullReq) && pts.length < 3) pts.push('高水平论文/开源经验优先');
    else if (/发表过论文|研究成果/i.test(fullReq) && pts.length < 3) pts.push('有深度学习科研/论文优先');
    if (/海外学习|海外生活|日本留学/i.test(fullReq) && pts.length < 3) pts.push('海外经历或商业化背景加分');

    const mDur = fullReq.match(/(?:连续|至少能|至少)?实习\s*(\d+\s*个月)/);
    const mDay = fullReq.match(/(?:每周|一周)(?:至少)?(?:出勤)?\s*(\d+\s*天)/);
    if ((mDur || mDay) && pts.length < 3) {
      const s = [
        mDur ? '实习' + mDur[1].replace(/\s+/g, '') + '+' : '',
        mDay ? '每周' + mDay[1].replace(/\s+/g, '') + '+' : ''
      ].filter(Boolean).join('');
      if (s) pts.push(s);
    }

    // Fallback: distill first 2 requirement bullets cleanly without ellipsis
    if (pts.length < 2) {
      reqs.slice(0, 2).forEach(q => {
        const p = distillSingleDutyPhrase(q);
        if (p && !pts.includes(p) && pts.length < 3) pts.push(p);
      });
    }

    return pts.slice(0, 3).join(' · ') || '具备扎实专业基础与良好团队协作能力';
  }

  function generateSmartSummaryForRole(role, variantOffset = 0) {
    return distillRoleOverviewSummary(role, variantOffset);
  }

  function inferCampaignHeadline2(roles, fullMode = isFulltimeMode()) {
    const n = roles.length;
    const corpus = roles.map(r => r.title + ' ' + r.dept).join(' ');
    const cats = [];
    if (/商务|渠道|预装|bd|oem/i.test(corpus)) cats.push('海外商务');
    if (/算法|模型|agent|ai/i.test(corpus)) cats.push('AI与算法');
    if (/产品/.test(corpus)) cats.push('产品');
    if (/运营|社媒|变现|商业化/.test(corpus)) cats.push('运营');
    if (/日语|日本/.test(corpus) && cats.length < 3) cats.unshift('日语');
    const catStr = cats.slice(0, 2).join('/') || '核心业务';
    const cnNums = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
    const numStr = cnNums[n] || String(n);
    if (n === 1) {
      return `${clean(roles[0].title)}火热招募！`;
    }
    return fullMode
      ? `${numStr}大${catStr}核心岗热招！`
      : `${numStr}大${catStr}实习岗热招！`;
  }

  function inferDynamicHeroTags(roles, fullMode = isFulltimeMode()) {
    const corpus = roles.map(r => [
      r.title, r.dept,
      ...(r.duties || []).map(d => d.lead + d.body),
      ...(r.requirements || []).map(q => q.lead + q.body)
    ].join(' ')).join(' ');
    const hTags = [];
    if (/海外|日本|国际化|youtube|tiktok|oem|预装|x\s*\/\s*line|line\s*群/i.test(corpus)) hTags.push('🌏 亿级海外业务矩阵');
    if (/算法|深度学习|大模型|agent|模型/i.test(corpus)) hTags.push('🧠 前沿AI与算法场景');
    if (fullMode) {
      hTags.push('🚀 核心赛道广阔空间');
      hTags.push('💼 全球化高成长平台');
      if (hTags.length < 3) hTags.push('🤝 扁平开放团队文化');
    } else {
      hTags.push('🚀 核心业务实战历练');
      hTags.push('💡 资深导师培养指导');
      if (hTags.length < 3) hTags.push('🌟 高含金量项目成长');
    }
    return hTags.slice(0, 3);
  }

  function normalizeAndEnrichRoles(rawRoles) {
    const fullFlag = isFulltimeMode();
    return rawRoles.map((r, idx) => {
      const duties = (r.duties || []).map(d => typeof d === 'string' ? splitStringToBullet(d, false) : d);
      const reqs = (r.requirements || r.reqs || []).map((q, i) => typeof q === 'string' ? splitStringToBullet(q, i === 0) : q);
      const deptClean = clean(r.dept || '核心业务组');
      let titleClean = clean(stripLeadingTitleLabel(r.title || ''));
      if (isInvalidAsJobTitle(titleClean) && Array.isArray(r.rawLines)) {
        const hdrTxt = normalizeBrowserOcrText(r.rawLines.slice(0, 4).join('\n'));
        const rec = extractTitleFromTopLeftHeaderOcr(hdrTxt);
        if (rec && !isInvalidAsJobTitle(rec)) titleClean = clean(rec);
      }
      if (isInvalidAsJobTitle(titleClean)) {
        titleClean = clean(inferFallbackJobTitleFromJD(deptClean, duties, fullFlag));
      }
      const corpus = duties.map(d => d.lead + d.body).join(' ') + ' ' + reqs.map(q => q.lead + q.body).join(' ');
      const ti = inferThemeAndIcon(titleClean, corpus, idx);
      const roleObj = {
        title: titleClean,
        dept: deptClean,
        summary: '',
        tags: [],
        theme: r.theme || ti.theme,
        icon: r.icon || ti.icon,
        duties,
        requirements: reqs,
        _manualTags: false,
        _manualSummary: false,
        _tagVariant: 0
      };
      roleObj.tags = generateSmartTagsForRole(roleObj, 0, fullFlag);
      roleObj.summary = generateSmartSummaryForRole(roleObj, 0);
      return roleObj;
    });
  }

  function isInvalidAsJobTitle(str) {
    const s = String(str || '').trim();
    if (!s) return true;
    return /^(需求部门|所属部门|工作职责|岗位职责|任职资格|任职要求|岗位要求|招聘人数|工作地点|投递链接|官网链接|新导入岗位)/.test(s);
  }

  function stripLeadingTitleLabel(str) {
    return String(str || '')
      .replace(/^(?:职[立位]|眼位|即位|联位|岗位).{0,2}[名各]?[称丈你利玖栋移]?[:：。，、”"“'‘·.\s]*/, '')
      .replace(/^[\u4e00-\u9fff]{1,2}(?:名称|岗位)[:：\s]+/, '')
      .trim();
  }

  function inferFallbackJobTitleFromJD(dept, dutiesArr, fullFlag) {
    const dStr = clean(dept || '');
    const dutyTxt = (dutiesArr || []).map(x => typeof x === 'string' ? x : ((x.lead || '') + (x.body || ''))).join(' ');
    const corpus = `${dStr} ${dutyTxt}`;
    const suffix = fullFlag ? '经理' : '实习生';
    const engSuffix = fullFlag ? '工程师' : '实习生';

    if (/oem.*预装|手机厂商.*预装|预装业务/i.test(corpus)) return fullFlag ? '海外预装商务经理' : '海外预装商务实习生';
    if (/商务|bd|渠道拓展|厂商合作/i.test(corpus)) return /海外|国际|出海/.test(corpus) ? `海外商务拓展${suffix}` : `商务拓展${suffix}`;
    if (/ctr\/cvr|广告.*深度学习|广告排序/i.test(corpus)) return `广告算法${engSuffix}`;
    if (/多模态.*agent|大模型.*agent/i.test(corpus)) return fullFlag ? '多模态Agent研发工程师' : '多模态Agent实习生';
    if (/语音模型|自动化评测/i.test(corpus)) return fullFlag ? 'AI语音产品经理' : 'AI产品实习生';
    if (/kol|koc|社媒|tiktok|youtube/i.test(corpus)) return fullFlag ? '海外社媒营销经理' : '海外社媒运营实习生';
    if (/变现|商业化/i.test(corpus)) return `商业化运营${suffix}`;
    const baseDept = dStr.replace(/(?:业务发展|业务|事业)?(?:部|组|团队|中心)$/, '').trim() || '核心业务';
    return `${baseDept}${suffix}`;
  }

  // Auto-heal persisted localStorage state & migrate dual-module fields cleanly
  (function healPersistedState() {
    if (!state || !state.brand) return;
    const def = window.DEFAULT_CAMPAIGN_DATA;
    if (!['recruitment', 'fulltime'].includes(state.activeScenario)) {
      state.activeScenario = 'recruitment';
    }
    const hadFulltimeBefore = !!state.fulltime;
    if (!state.fulltime || !Array.isArray(state.fulltime.roles) || !state.fulltime.roles.length) {
      state.fulltime = JSON.parse(JSON.stringify(def.fulltime));
    }

    // Ensure channel & style fields exist on both modules (seamlessly migrate legacy style keys)
    const migrateStyle = v => {
      if (v === 'classic') return 'vibrant';
      if (v === 'executive' || v === 'tech') return 'minimal';
      return (v && POSTER_STYLES[v]) ? v : 'auto';
    };
    const stripLegacyPortalPlaceholder = v => {
      const s = String(v || '').trim();
      if (s === '右侧扫码直达官方招聘主页一键投递' || s === '右侧扫码直达官方招聘主页一键投递 →' || s === '右侧扫码直达官方招聘主页投递 →') return '';
      return s;
    };
    state.recruitment.posterStyle = migrateStyle(state.recruitment.posterStyle);
    if (!['xhs_3x4', 'compact'].includes(state.recruitment.canvasHeightMode)) state.recruitment.canvasHeightMode = 'xhs_3x4';
    if (!state.recruitment.applyMode) state.recruitment.applyMode = 'email';
    if (!state.recruitment.applyEmail) {
      const legacyVal = String(state.brand.contactValue || '').trim();
      state.recruitment.applyEmail = (legacyVal && !/https?:\/\//i.test(legacyVal)) ? legacyVal : 'talent@novaglobal-example.com';
    }
    if (!state.recruitment.applyUrl) state.recruitment.applyUrl = 'https://careers.example.com';
    state.recruitment.portalDisplayText = stripLegacyPortalPlaceholder(state.recruitment.portalDisplayText);
    if (state.recruitment.customQrDataUrl === undefined) state.recruitment.customQrDataUrl = '';
    if (!state.recruitment.footerNote) state.recruitment.footerNote = def.recruitment.footerNote;

    state.fulltime.posterStyle = migrateStyle(state.fulltime.posterStyle);
    if (!['xhs_3x4', 'compact'].includes(state.fulltime.canvasHeightMode)) state.fulltime.canvasHeightMode = 'xhs_3x4';
    if (!state.fulltime.applyMode) state.fulltime.applyMode = 'portal_qr';
    if (!state.fulltime.applyUrl) state.fulltime.applyUrl = def.fulltime.applyUrl;
    state.fulltime.portalDisplayText = stripLegacyPortalPlaceholder(state.fulltime.portalDisplayText);
    if (!state.fulltime.applyEmail) state.fulltime.applyEmail = state.recruitment.applyEmail || 'talent@novaglobal-example.com';
    if (state.fulltime.customQrDataUrl === undefined) state.fulltime.customQrDataUrl = '';
    if (!state.fulltime.footerNote) state.fulltime.footerNote = def.fulltime.footerNote;

    // Smart one-time migration if user previously imported a full-time role + URL into recruitment before dual-module upgrade
    if (!hadFulltimeBefore && Array.isArray(state.recruitment.roles) && state.recruitment.roles.length > 0) {
      const legacyUrl = extractCleanUrl(state.brand.contactValue || '');
      const allNonIntern = state.recruitment.roles.every(r => !/实习/.test(r.title || ''));
      if (allNonIntern) {
        state.fulltime.roles = JSON.parse(JSON.stringify(state.recruitment.roles));
        if (/^https?:\/\//i.test(legacyUrl)) state.fulltime.applyUrl = legacyUrl;
        state.fulltime.headlineLine1 = `${clean(state.brand.orgName || '星海科技')} · 正职热招`;
        state.fulltime.headlineLine2 = inferCampaignHeadline2(state.fulltime.roles, true);
        state.fulltime.heroTags = inferDynamicHeroTags(state.fulltime.roles, true);
        state.recruitment = JSON.parse(JSON.stringify(def.recruitment));
        state.activeScenario = 'fulltime';
      }
    }

    if (state.brand && /直招|招满即止|业务负责人/.test(state.brand.urgencyBadge || '')) {
      state.brand.urgencyBadge = '官方招聘通道';
    }
    const cleanLegacyFooterNote = (note, isQr, fullFlag) => {
      const s = String(note || '').trim();
      if (!s || /业务负责人|部门直招|部门直通|直筛|招满即止/.test(s)) {
        return isQr
          ? '支持微信长按识别或手机扫码，前往招聘官网查看详情并投递简历'
          : (fullFlag
            ? '邮件及简历命名：应聘岗位 + 姓名 + 工作年限（请附 PDF 简历）'
            : '邮件及简历命名：应聘岗位 + 姓名 + 学校 + 可实习时长 + 每周出勤天数');
      }
      return s;
    };
    state.recruitment.footerNote = cleanLegacyFooterNote(state.recruitment.footerNote, state.recruitment.applyMode === 'portal_qr', false);
    state.fulltime.footerNote = cleanLegacyFooterNote(state.fulltime.footerNote, state.fulltime.applyMode === 'portal_qr', true);

    [['recruitment', false], ['fulltime', true]].forEach(([key, fullFlag]) => {
      const camp = state[key];
      if (!camp || !Array.isArray(camp.roles)) return;
      if (Array.isArray(camp.heroTags) && camp.heroTags.some(t => /直招|直通|直筛|极速约面/.test(t))) {
        camp.heroTags = inferDynamicHeroTags(camp.roles, fullFlag);
      }
      let healedAnyTitle = false;
      camp.roles.forEach(r => {
        r.title = clean(stripLeadingTitleLabel(r.title || ''));
        r.dept = clean(r.dept || '');
        if (isInvalidAsJobTitle(r.title)) {
          r.title = inferFallbackJobTitleFromJD(r.dept, r.duties, fullFlag);
          healedAnyTitle = true;
        }
        if (!r.theme || !PALETTES[r.theme]) {
          r.theme = fullFlag ? 'royal' : 'indigo';
        } else if (fullFlag && r.title === '海外预装商务经理' && r.theme === 'cobalt' && !r._manualTheme) {
          r.theme = 'royal';
        }
        if (!r.icon || !ICON_LABELS[r.icon]) {
          r.icon = 'auto';
        }
        const rawD0 = r.duties && r.duties[0] ? clean((r.duties[0].lead || '') + (r.duties[0].body || '')) : '';
        const hasEllipsis = /[…]{1,}|\.{3,}/.test(r.summary || '');
        const isRawSlice = rawD0.length > 25 && r.summary && rawD0.startsWith(r.summary.replace(/[…\.]+$/, ''));
        const hasInternTagOnFull = fullFlag && (r.tags || []).some(t => /Mentor|实习/.test(t));
        const hasLegacyDirectTag = (r.tags || []).some(t => /直招|直通|直筛|极速约面/.test(t));
        if (!r.summary || hasEllipsis || isRawSlice) {
          r.summary = distillRoleOverviewSummary(r, 0);
          r._manualSummary = false;
        }
        if (!r._manualTags || hasInternTagOnFull || hasLegacyDirectTag || healedAnyTitle) {
          r.tags = generateSmartTagsForRole(r, r._tagVariant || 0, fullFlag);
        }
      });
      if (healedAnyTitle || /需求部门|新导入岗位/.test(camp.headlineLine2 || '')) {
        camp.headlineLine2 = inferCampaignHeadline2(camp.roles, fullFlag);
      }
    });
  })();

  function splitStringToBullet(raw, highlight) {
    const c = String(raw || '').replace(/^[-—•·*0-9.、)）\s]+/, '').trim();
    const m = c.match(/^([^：:]{2,18}[：:])\s*(.*)$/);
    return m ? { lead: m[1], body: m[2], highlight } : { lead: '', body: c, highlight };
  }

  function parseRawJDTextToRoles(rawText) {
    const text = rawText.replace(/\r\n/g, '\n');
    let chunks = text.split(/(?=职位名称)/g).map(c => c.trim()).filter(Boolean);
    if (!chunks.length) chunks = [text];

    const rawRoles = chunks.map((chunk, idx) => {
      const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
      let title = '';
      let dept = '核心业务组';
      let dutiesRaw = [], reqsRaw = [], preHeaderCandidates = [];
      let sec = 'header';

      lines.forEach(rawL => {
        if (/^(?:(?:官网|投递|网申|直投)?(?:链接|地址|入口|网址)[:：\s]*)?https?:\/\/\S+$/i.test(rawL.trim())) {
          const foundUrl = extractCleanUrl(rawL);
          if (foundUrl) {
            const camp = getActiveCampaign();
            camp.applyUrl = foundUrl;
            camp.applyMode = 'portal_qr';
          }
          return;
        }
        // Strip email watermarks & headcount inline instead of discarding the whole line!
        let l = rawL
          .replace(/[A-Za-z0-9._-]*@[a-z0-9.-]+\.[a-z]{2,}/gi, '')
          .replace(/招聘人数[:：\s]*\d+\s*人?/g, '')
          .replace(/招.{0,2}人[数教下][:：。，.\s]*[0-9Il|]+\s*人?/g, '')
          .replace(/^招聘人数$/, '')
          .trim();
        if (!l || /^\d+$/.test(l)) return;

        if (/^职位名称/.test(l)) {
          const rest = stripLeadingTitleLabel(l.replace(/^职位名称[:：\s]*/, ''));
          if (rest && !isInvalidAsJobTitle(rest)) {
            title = rest;
            sec = 'header';
          } else {
            sec = 'wait_title';
          }
          return;
        }
        if (sec === 'wait_title' && !/^(需求部门|所属部门|工作职责|岗位职责|任职资格|任职要求|岗位要求)/.test(l)) {
          const cleanedCand = stripLeadingTitleLabel(l);
          if (cleanedCand && !isInvalidAsJobTitle(cleanedCand)) title = cleanedCand;
          sec = 'header';
          return;
        }
        if (/^(需求部门|所属部门)/.test(l)) {
          const rest = l.replace(/^(?:需求部门|所属部门)[:：\s]*/, '').trim();
          if (rest) dept = rest; else sec = 'wait_dept';
          return;
        }
        if (sec === 'wait_dept' && !/^(工作职责|岗位职责|任职资格|任职要求)/.test(l)) {
          dept = l; sec = 'header'; return;
        }
        if (/^(工作职责|岗位职责)/.test(l)) {
          sec = 'duties';
          const rest = l.replace(/^(工作职责|岗位职责)[:：\s]*/, '').trim();
          if (rest) dutiesRaw.push(rest);
          return;
        }
        if (/^(任职资格|任职要求|岗位要求)/.test(l)) {
          sec = 'reqs';
          const rest = l.replace(/^(任职资格|任职要求|岗位要求)[:：\s]*/, '').trim();
          if (rest) reqsRaw.push(rest);
          return;
        }
        if (sec === 'header' || sec === 'wait_title') {
          const cand = stripLeadingTitleLabel(l);
          if (cand && cand.length >= 2 && cand.length <= 28 && !isInvalidAsJobTitle(cand) && !/^[-—•·*]/.test(cand)) {
            preHeaderCandidates.push(cand);
          }
          return;
        }
        const isBullet = /^[-—•·*]|^\d+[.、)）]/.test(l);
        if (sec === 'duties') {
          if (isBullet || !dutiesRaw.length) dutiesRaw.push(l);
          else dutiesRaw[dutiesRaw.length - 1] += l;
        } else if (sec === 'reqs') {
          if (isBullet || !reqsRaw.length) reqsRaw.push(l);
          else reqsRaw[reqsRaw.length - 1] += l;
        }
      });

      if (!title || isInvalidAsJobTitle(title)) {
        if (preHeaderCandidates.length > 0) {
          title = preHeaderCandidates[0];
        } else {
          title = inferFallbackJobTitleFromJD(dept, dutiesRaw, isFulltimeMode());
        }
      }
      if (title.startsWith('c端')) title = 'C端' + title.slice(2);
      return {
        title,
        dept,
        duties: dutiesRaw.length ? dutiesRaw : ['负责核心技术、产品或运营业务推进'],
        requirements: reqsRaw.length ? reqsRaw : ['具备扎实的专业功底与良好的团队沟通能力']
      };
    });

    return normalizeAndEnrichRoles(rawRoles);
  }

  // Standardized 4-Element Brief Templates & Raw PRD/Announcement Auto-Distiller
  function getStandardPRTemplate(scen) {
    if (scen === 'milestone') {
      return [
        '【战报主题】海外核心产品矩阵 Q4 增长突破新高',
        '【一句话导语】多款 AI 与社交创新功能引爆海外年轻用户自传播，核心指标全面跃升',
        '【三大核心数据】',
        '- 300%+｜AI 互动玩法周活增长',
        '- TOP 1｜日本区工具榜蝉联霸榜',
        '- 98.6%｜核心场景用户好评率',
        '【高光突破点】',
        '- 产品创新突破：AI 多模态互动场景高频破圈，带动日均使用时长显著提升',
        '- 社媒裂变爆发：YouTube / TikTok / X 官方话题破千万曝光，KOC 自发二创刷屏',
        '【致谢/行动号召】感谢每一位用户的支持与团队伙伴的全力以赴！'
      ].join('\n');
    }
    if (scen === 'notice') {
      return [
        '【公告/干货主题】海外社媒爆款内容自检清单 4 大黄金法则',
        '【一句话导语】发帖前花 30 秒核对这 4 点，显著提升完播率、互动率与自然推荐流量',
        '【核心要点】',
        '1. 黄金前3秒视觉钩子：首图标题控制在 12 字内，直接点出目标人群痛点或反差感结论',
        '2. 本土化语感自然度：避免生硬机翻腔，结合当地流行梗与真实生活场景撰写文案',
        '3. 评论区互动冷启动：发布后立即置顶引导性提问或福利入口，激活前 30 分钟互动权重',
        '4. 跨平台素材一鱼多吃：同一核心选题同步适配小红书 3:4 套图与社群一图流长图',
        '【底部引导/入口】欢迎保存长图至工作群，每次发稿前快速对照自查'
      ].join('\n');
    }
    return [
      '【产品/活动名称】AI 灵魂颜文字生成 3.0',
      '【一句话定位】输入任意心情或聊天语境，1 秒定制专属动态颜文字与高情商回复',
      '【核心卖点/玩法】（直接贴 PRD 功能点或活动规则原文即可，无需自己想短标题）',
      '1. 语境智能秒懂：自动识别敬语、好友吐槽、追星应援等不同聊天氛围，精准匹配语气',
      '2. 专属颜文字DIY：支持结合热门梗图与情绪关键词，一键生成独一无二的组合表情',
      '3. 限时晒图赢周边：带官方话题分享你的神仙颜文字至 X 或小红书，抽送限定周边礼盒',
      '【参与方式/入口】打开 App 首页搜索「AI颜文字」立即免费体验',
      '【活动时间/备注】活动时间：即日起至本月底 · 欢迎转发分享给你的好友！'
    ].join('\n');
  }

  function applyRawPRTextToScenario(rawText, scen) {
    const d = state[scen];
    if (!d) return;
    const lines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(l => clean(l).trim())
      .filter(l => l && !/@[a-z0-9.-]+\.[a-z]{2,}/i.test(l) && !/无需自己想短标题/.test(l));
    if (!lines.length) return;

    let nameLine = '', hookLine = '', subLine = '', ctaVal = '', ctaNote = '';
    const metricLines = [];
    const bulletLines = [];
    let currentSec = 'auto';

    lines.forEach(rawL => {
      const l = rawL.replace(/^【([^】]+)】\s*/, (_, tag) => {
        if (/名称|主题|标题/.test(tag)) currentSec = 'title';
        else if (/副标题|钩子|口号|Slogan/i.test(tag)) currentSec = 'hook';
        else if (/定位|导语|简介|背景|概述/.test(tag)) currentSec = 'sub';
        else if (/数据|战绩|指标/.test(tag)) currentSec = 'metrics';
        else if (/卖点|亮点|玩法|功能|要点|规则|突破|内容/.test(tag)) currentSec = 'bullets';
        else if (/入口|方式|链接|引导|致谢|号召|CTA/i.test(tag)) currentSec = 'cta';
        else if (/时间|备注|说明|日期/.test(tag)) currentSec = 'note';
        return '';
      }).trim();

      if (!l) return;

      // Also support inline key:value like "产品名称：xxx"
      const kv = l.match(/^(产品名称|活动名称|宣发主题|战报主题|公告主题|名称|主题|一句话定位|定位|导语|简介|参与方式|体验入口|参与入口|活动入口|入口|活动时间|时间|备注)[:：]\s*(.+)$/);
      if (kv) {
        const k = kv[1], v = kv[2].trim();
        if (/名称|主题/.test(k)) nameLine = v;
        else if (/定位|导语|简介/.test(k)) subLine = v;
        else if (/方式|入口/.test(k)) ctaVal = v;
        else if (/时间|备注/.test(k)) ctaNote = v;
        return;
      }

      if (currentSec === 'title' && !nameLine) { nameLine = l; currentSec = 'auto'; return; }
      if (currentSec === 'hook' && !hookLine) { hookLine = l; currentSec = 'auto'; return; }
      if (currentSec === 'sub' && !subLine) { subLine = l; currentSec = 'auto'; return; }
      if (currentSec === 'cta' && !ctaVal) { ctaVal = l; currentSec = 'auto'; return; }
      if (currentSec === 'note' && !ctaNote) { ctaNote = l; currentSec = 'auto'; return; }
      if (currentSec === 'metrics') { metricLines.push(l); return; }
      if (currentSec === 'bullets') { bulletLines.push(l); return; }

      // Unstructured intelligent classification!
      if (!ctaVal && /^(打开\s*App|前往|点击|扫码|搜索|立即体验|参与入口|体验地址)/i.test(l) && l.length <= 42) {
        ctaVal = l; return;
      }
      if (!ctaNote && /^(活动时间|时间[:：]|即日起|截止至|\d{4}年|\d+月\d+日)/.test(l) && l.length <= 48) {
        ctaNote = l; return;
      }
      if (scen === 'milestone' && /^[0-9.+%wW万亿TOP#]+.*[|｜：:]/.test(l.replace(/^[-•·*\d.、\s]+/, ''))) {
        metricLines.push(l); return;
      }
      if (/^[-—•·*①②③④⑤⑥]|^\d+[.、)）]/.test(l)) {
        bulletLines.push(l); return;
      }
      if (!nameLine) { nameLine = l; return; }
      if (!subLine) { subLine = l; return; }
      bulletLines.push(l);
    });

    // Synthesize Title Line 1 & Title Line 2
    if (nameLine) {
      const splitTitle = nameLine.split(/\s*[—｜|：:]\s*/);
      if (splitTitle.length >= 2) {
        d.titleLine1 = splitTitle[0].slice(0, 18);
        d.titleLine2 = hookLine || splitTitle.slice(1).join(' · ').slice(0, 18);
      } else {
        d.titleLine1 = nameLine.slice(0, 18);
        d.titleLine2 = hookLine || (scen === 'launch' ? '全新功能玩法正式上线！' : (scen === 'milestone' ? '核心业务指标再创新高！' : '实用核心要点一图速览！'));
      }
    }
    if (subLine) {
      d.subtitle = subLine;
    }

    // Synthesize Highlights / Items (auto-extract crisp short card title even if user pasted raw long sentences!)
    if (bulletLines.length) {
      const parsedItems = bulletLines.slice(0, 4).map((rawB, idx) => {
        const cleaned = rawB.replace(/^[-—•·*①②③④⑤⑥0-9.、)）\s]+/, '').trim();
        let badge = scen === 'milestone' ? `高光 0${idx + 1}` : `亮点 0${idx + 1}`;
        let rest = cleaned;
        const bm = rest.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (bm) { badge = bm[1]; rest = bm[2]; }

        const sepMatch = rest.match(/^([^：:|｜]{2,15})[：:|｜]\s*(.+)$/);
        if (sepMatch) {
          return { badge, title: sepMatch[1].trim(), desc: sepMatch[2].trim() };
        }
        // Raw sentence without title -> auto-distill a crisp 5-12 char card title!
        const autoTitle = distillSingleDutyPhrase({ lead: '', body: rest }) || `核心看点 0${idx + 1}`;
        return { badge, title: autoTitle, desc: rest };
      });
      if (scen === 'notice') {
        d.items = parsedItems.map((it, idx) => ({ title: `${idx + 1}. ${it.title.replace(/^\d+[.、\s]*/, '')}`, desc: it.desc }));
      } else {
        d.highlights = parsedItems;
      }
    }

    if (scen === 'milestone' && metricLines.length) {
      d.metrics = metricLines.slice(0, 3).map(m => {
        const c = m.replace(/^[-—•·*0-9.、)）\s]+/, '').trim();
        const parts = c.split(/[|｜：:]/);
        return { value: (parts[0] || '').trim(), label: (parts.slice(1).join(' ') || '核心增长指标').trim() };
      });
    }

    if (ctaVal) d.ctaValue = ctaVal;
    if (ctaNote) d.ctaNote = ctaNote;

    // Auto-match theme, 3D illustration & tags from corpus
    const corpus = `${d.titleLine1} ${d.titleLine2} ${d.subtitle} ${bulletLines.join(' ')}`;
    const ti = inferThemeAndIcon(d.titleLine1, corpus, 0);
    d.theme = ti.theme;
    d.icon = ti.icon;

    if (scen === 'launch') {
      const autoTags = [];
      if (/ai|智能|大模型|秒懂/i.test(corpus)) autoTags.push('✨ AI黑科技加持');
      if (/音乐|歌单|语音/i.test(corpus)) autoTags.push('🎵 专属声音互动');
      if (/颜文字|表情|键盘|输入法/i.test(corpus)) autoTags.push('⌨️ 高情商神仙输入');
      if (/同担|追星|好友|pk|合拍/i.test(corpus)) autoTags.push('💖 好友/同担互动');
      if (/周边|礼盒|抽奖|福利|限时/i.test(corpus)) autoTags.push('🎁 限时赢周边好礼');
      if (/分享|晒图|x|line/i.test(corpus)) autoTags.push('🔥 一键生成分享卡');
      for (const fb of ['🚀 全新玩法上线', '✨ 零门槛秒速体验', '🌟 官方重磅推荐']) {
        if (autoTags.length >= 3) break;
        if (!autoTags.includes(fb)) autoTags.push(fb);
      }
      d.tags = autoTags.slice(0, 3);
    }
  }

  // ==========================================================================
  // HTML5 2D Canvas Drawing Engine (Auto-Fitting + Full-Content WeChat Long)
  // ==========================================================================
  const FONT_SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';
  const FONT_ROUND = 'ui-rounded, "SF Pro Rounded", "PingFang SC", "Microsoft YaHei", -apple-system, sans-serif';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillCard(ctx, x, y, w, h, r, bg, borderColor, shadowColor, shadowBlur = 16, shadowY = 5) {
    ctx.save();
    if (shadowColor) {
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = shadowY;
    }
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();

    if (borderColor) {
      ctx.save();
      roundRectPath(ctx, x, y, w, h, r);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPill(ctx, x, y, text, fontSize, fg, bg, border, padH = 12, padV = 5.5, bold = 600, maxWidth = 0) {
    ctx.save();
    ctx.font = `${bold} ${fontSize}px ${FONT_SANS}`;
    let displayTxt = text;
    if (maxWidth > 0) {
      while (displayTxt.length > 2 && ctx.measureText(displayTxt).width + padH * 2 > maxWidth) {
        displayTxt = displayTxt.slice(0, -2) + '…';
      }
    }
    const tw = ctx.measureText(displayTxt).width;
    const pw = tw + padH * 2;
    const ph = fontSize + padV * 2 + 2;
    roundRectPath(ctx, x, y, pw, ph, ph / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.textBaseline = 'middle';
    ctx.fillText(displayTxt, x + padH, y + ph / 2 + 0.5);
    ctx.restore();
    return { width: pw, height: ph };
  }

  function stripLeadingEmoji(str) {
    return String(str || '')
      .replace(/^(?:[\u2600-\u27BF]|[\uD83C-\uDBFF][\uDC00-\uDFFF]|\uFE0F|\u200D|[🔥✨🚀💡⚡🌏📱🤝💼🎓🌟🎯📌💬🌐📩🏢🧠🔬📈📊🎬🎙️💖🌸✈️🗣️✍️💻📄])+\s*/g, '')
      .trim();
  }

  function inferTagVectorIconKind(tagStr) {
    const s = String(tagStr || '');
    if (/手机|OEM|预装|App|终端|C端|客户端/i.test(s)) return 'phone';
    if (/海外|全球|日本|国际|日语|英语|语言|母语|留学|跨国/i.test(s)) return 'globe';
    if (/学历|本科|硕士|硕博|经验|年|实习|出勤|论文|科研/i.test(s)) return 'cap';
    if (/AI|模型|Agent|算法|深度学习|Python|Coding|评测|语音/i.test(s)) return 'chip';
    if (/商业化|变现|增长|数据|SQL|CTR|合作|厂商|生态|协同|渠道|商务/i.test(s)) return 'building';
    return 'spark';
  }

  // Crisp 2x-Retina Monochrome Vector Line-Art Icon Renderer (Matches 图3 & 图5!)
  function drawMonoVectorIcon(ctx, kind, cx, cy, size, color) {
    const r = size / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.5, size * 0.115);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'pin') {
      // Minimalist location pin + subtle base arc (图3/图5 top-right)
      const pr = r * 0.56;
      const py = cy - r * 0.22;
      ctx.beginPath();
      ctx.arc(cx, py, pr, Math.PI * 0.82, Math.PI * 0.18, false);
      ctx.lineTo(cx, cy + r * 0.68);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, py, pr * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.76, r * 0.62, r * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'briefcase') {
      // Clean solid-accent corporate briefcase (图3/图5 工作职责)
      const bw = size * 0.92, bh = size * 0.68;
      const bx = cx - bw / 2, by = cy - bh / 2 + size * 0.1;
      ctx.beginPath();
      roundRectPath(ctx, cx - bw * 0.24, by - size * 0.2, bw * 0.48, size * 0.24, 2.5);
      ctx.stroke();
      roundRectPath(ctx, bx, by, bw, bh, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + bh * 0.44);
      ctx.lineTo(bx + bw - 2, by + bh * 0.44);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 2, by + bh * 0.44 - 1.6, 4, 3.2);
    } else if (kind === 'verified') {
      // Verified badge circle/shield with crisp white checkmark (图3/图5 任职资格)
      ctx.beginPath();
      const lobes = 8;
      for (let i = 0; i < lobes * 2; i++) {
        const ang = (i * Math.PI) / lobes;
        const rad = (i % 2 === 0) ? r * 0.94 : r * 0.78;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.8, size * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.36, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.08, cy + r * 0.32);
      ctx.lineTo(cx + r * 0.40, cy - r * 0.26);
      ctx.stroke();
    } else if (kind === 'check') {
      // Clean crisp requirement checkmark ✓ (图3/图5)
      ctx.lineWidth = Math.max(2.0, size * 0.15);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy + r * 0.04);
      ctx.lineTo(cx - r * 0.14, cy + r * 0.46);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.38);
      ctx.stroke();
    } else if (kind === 'scan') {
      // Viewfinder scan-QR icon (图3/图4/图5 footer)
      const s = r * 0.78, len = r * 0.36;
      const corners = [
        [cx - s, cy - s + len, cx - s, cy - s, cx - s + len, cy - s],
        [cx + s - len, cy - s, cx + s, cy - s, cx + s, cy - s + len],
        [cx - s, cy + s - len, cx - s, cy + s, cx - s + len, cy + s],
        [cx + s - len, cy + s, cx + s, cy + s, cx + s, cy + s - len]
      ];
      corners.forEach(([x1, y1, x2, y2, x3, y3]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.65, cy);
      ctx.lineTo(cx + s * 0.65, cy);
      ctx.stroke();
    } else if (kind === 'mail') {
      const mw = r * 1.6, mh = r * 1.18;
      roundRectPath(ctx, cx - mw / 2, cy - mh / 2, mw, mh, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - mw / 2 + 1.5, cy - mh / 2 + 2);
      ctx.lineTo(cx, cy + 1);
      ctx.lineTo(cx + mw / 2 - 1.5, cy - mh / 2 + 2);
      ctx.stroke();
    } else if (kind === 'phone') {
      const pw = r * 1.05, ph = r * 1.66;
      roundRectPath(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + ph * 0.3, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'globe') {
      const gr = r * 0.80;
      ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, gr * 0.44, gr, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - gr, cy); ctx.lineTo(cx + gr, cy); ctx.stroke();
    } else if (kind === 'building') {
      const bw = r * 0.92, bh = r * 1.5;
      ctx.strokeRect(cx - r * 0.72, cy - bh / 2, bw, bh);
      ctx.strokeRect(cx + r * 0.2, cy - bh * 0.15, r * 0.56, bh * 0.65);
      ctx.fillRect(cx - r * 0.44, cy - bh * 0.26, 2, 2);
      ctx.fillRect(cx - r * 0.14, cy - bh * 0.26, 2, 2);
      ctx.fillRect(cx - r * 0.44, cy + bh * 0.04, 2, 2);
      ctx.fillRect(cx - r * 0.14, cy + bh * 0.04, 2, 2);
    } else if (kind === 'cap') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.66);
      ctx.lineTo(cx + r * 0.88, cy - r * 0.18);
      ctx.lineTo(cx, cy + r * 0.26);
      ctx.lineTo(cx - r * 0.88, cy - r * 0.18);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.52, cy + r * 0.06);
      ctx.lineTo(cx - r * 0.52, cy + r * 0.54);
      ctx.quadraticCurveTo(cx, cy + r * 0.78, cx + r * 0.52, cy + r * 0.54);
      ctx.lineTo(cx + r * 0.52, cy + r * 0.06);
      ctx.stroke();
    } else if (kind === 'chip') {
      const cw = r * 1.16;
      roundRectPath(ctx, cx - cw / 2, cy - cw / 2, cw, cw, 2.2);
      ctx.stroke();
      ctx.fillRect(cx - cw * 0.22, cy - cw * 0.22, cw * 0.44, cw * 0.44);
    } else {
      // Sparkle diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.quadraticCurveTo(cx, cy, cx + r * 0.78, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy + r * 0.78);
      ctx.quadraticCurveTo(cx, cy, cx - r * 0.78, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy - r * 0.78);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Style-aware Tag Pill: keeps colorful Emoji in vibrant (图4), switches to monochrome vector icon in minimal/brand_blue (图5/图3)!
  function drawStyledTagPill(ctx, x, y, rawTag, fontSize, st, padH = 11, padV = 4.5, maxWidth = 0) {
    if (!st.useMonoIcons) {
      return drawPill(ctx, x, y, clean(rawTag), fontSize, st.heroPillFg, st.heroPillBg, st.heroPillBorder, padH, padV, 600, maxWidth);
    }
    const cleanRaw = clean(rawTag);
    const labelTxt = stripLeadingEmoji(cleanRaw) || cleanRaw;
    const iconKind = inferTagVectorIconKind(cleanRaw);
    const iconSz = fontSize + 1.5;
    const iconGap = 6;

    ctx.save();
    ctx.font = `600 ${fontSize}px ${FONT_SANS}`;
    let displayTxt = labelTxt;
    const extraW = padH * 2 + iconSz + iconGap;
    if (maxWidth > 0) {
      while (displayTxt.length > 2 && ctx.measureText(displayTxt).width + extraW > maxWidth) {
        displayTxt = displayTxt.slice(0, -2) + '…';
      }
    }
    const tw = ctx.measureText(displayTxt).width;
    const pw = tw + extraW;
    const ph = fontSize + padV * 2 + 2;
    roundRectPath(ctx, x, y, pw, ph, 7.5);
    ctx.fillStyle = st.heroPillBg;
    ctx.fill();
    if (st.heroPillBorder) {
      ctx.strokeStyle = st.heroPillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    drawMonoVectorIcon(ctx, iconKind, x + padH + iconSz / 2, y + ph / 2, iconSz, st.primary);
    ctx.fillStyle = st.heroPillFg;
    ctx.textBaseline = 'middle';
    ctx.fillText(displayTxt, x + padH + iconSz + iconGap, y + ph / 2 + 0.5);
    ctx.restore();
    return { width: pw, height: ph };
  }

  function getStyleTokens(styleKey, pal) {
    const basePal = pal || PALETTES.royal;
    if (styleKey === 'royal_blue') {
      const bPal = PALETTES.royal;
      return {
        key: 'royal_blue',
        useMonoIcons: true,
        lightFooter: true,
        bgTop: '#235CDA', bgMid: '#1C4BC8', bgBottom: '#2563EB',
        glow1: '#60A5FA', glow2: '#3B82F6', pattern: 'brand_facets',
        topBarBg: '#FFFFFF', topBarBorder: 'rgba(255,255,255,0.9)', topBarText: '#0F172A',
        topBadgeBg: bPal.accent, topBadgeText: '#FFFFFF',
        locPillBg: '#FFFFFF', locPillText: '#1E293B', locPillBorder: 'rgba(255,255,255,0.9)',
        heroStops: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
        heroBorder: 'rgba(255,255,255,0.95)', kickerBar: true,
        heroKicker: bPal.accent, heroTitle: '#0F172A', heroSubStops: [bPal.accent, '#0284C7'], heroLoc: '#1E3A8A',
        heroPillFg: '#1E293B', heroPillBg: '#EEF3FF', heroPillBorder: '#DCE7FF',
        secBannerTitleColor: '#FFFFFF', secBannerSubColor: 'rgba(255,255,255,0.82)', secBannerBarColor: '#FFFFFF',
        cardRadius: 18, cardBorder: 'rgba(255,255,255,0.95)',
        badgeSquare: true, checkReqs: true,
        dutiesEn: 'RESPONSIBILITIES', reqsEn: 'QUALIFICATIONS',
        primary: bPal.accent, secondary: bPal.secondary, softBg: '#EEF3FF', softBorder: '#CBDCFF',
        footerBg: '#FFFFFF'
      };
    }
    if (styleKey === 'minimal') {
      return {
        key: 'minimal',
        useMonoIcons: true,
        lightFooter: false,
        bgTop: '#F3F6FB', bgMid: '#F7F9FC', bgBottom: basePal.bgBottom,
        glow1: basePal.accent, glow2: basePal.secondary, pattern: 'arch_grid',
        topBarBg: '#FFFFFF', topBarBorder: '#E2E8F0', topBarText: '#0F172A',
        topBadgeBg: basePal.accent, topBadgeText: '#FFFFFF',
        locPillBg: '#FFFFFF', locPillText: '#1E293B', locPillBorder: '#E2E8F0',
        heroStops: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
        heroBorder: '#E2E8F0', kickerBar: true,
        heroKicker: basePal.accent, heroTitle: '#0F172A', heroSubStops: [basePal.accent, basePal.secondary], heroLoc: '#334155',
        heroPillFg: '#1E293B', heroPillBg: basePal.pillBg, heroPillBorder: basePal.pillBorder,
        secBannerTitleColor: '#0F172A', secBannerSubColor: '#64748B', secBannerBarColor: basePal.accent,
        cardRadius: 18, cardBorder: '#E2E8F0',
        badgeSquare: true, checkReqs: true,
        dutiesEn: 'RESPONSIBILITIES', reqsEn: 'QUALIFICATIONS',
        primary: basePal.accent, secondary: basePal.secondary, softBg: basePal.pillBg, softBorder: basePal.pillBorder,
        footerBg: basePal.darkFooter || '#0D1B36'
      };
    }
    // Default: ✨ 活力种草风 (图4 — orthogonal to all 6 PALETTES!)
    return {
      key: 'vibrant',
      useMonoIcons: false,
      lightFooter: false,
      bgTop: basePal.bgTop, bgMid: '#FAFAFC', bgBottom: basePal.bgBottom,
      glow1: basePal.accent, glow2: basePal.secondary, pattern: 'vibrant_mist',
      topBarBg: '#FFFFFF', topBarBorder: basePal.pillBorder, topBarText: '#18181B',
      topBadgeBg: basePal.accent, topBadgeText: '#FFFFFF',
      locPillBg: 'rgba(255,255,255,0.96)', locPillText: basePal.accent, locPillBorder: basePal.pillBorder,
      heroStops: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
      heroBorder: basePal.pillBorder, kickerBar: false,
      heroKicker: basePal.accent, heroTitle: '#111827', heroSubStops: [basePal.accent, '#E11D48'], heroLoc: basePal.accent,
      heroPillFg: basePal.accent, heroPillBg: basePal.pillBg, heroPillBorder: basePal.pillBorder,
      secBannerTitleColor: '#18181B', secBannerSubColor: '#71717A', secBannerBarColor: basePal.accent,
      cardRadius: 23, cardBorder: '#E4E4E7',
      badgeSquare: false, checkReqs: false,
      dutiesEn: 'WHAT YOU WILL DO', reqsEn: 'WHO WE ARE LOOKING FOR',
      primary: basePal.accent, secondary: basePal.secondary, softBg: basePal.pillBg, softBorder: basePal.pillBorder,
      footerBg: '#18181B'
    };
  }

  function drawPosterBackground(ctx, w, h, topHex, bottomHex, glowHex, styleTokens = null) {
    const st = styleTokens;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, st ? st.bgTop : topHex);
    grad.addColorStop(0.5, st ? st.bgMid : '#FAFAFC');
    grad.addColorStop(1, st ? st.bgBottom : bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const pat = st ? st.pattern : 'vibrant_mist';
    ctx.save();
    if (pat === 'brand_facets') {
      // 图3 Immersive brand Royal Blue geometric glass facets + soft luminous highlights
      const gTop = ctx.createRadialGradient(w * 0.86, 120, 20, w * 0.86, 120, 480);
      gTop.addColorStop(0, 'rgba(96, 165, 250, 0.34)');
      gTop.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = gTop;
      ctx.fillRect(0, 0, w, 760);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.beginPath();
      ctx.moveTo(w * 0.56, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.42); ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58); ctx.lineTo(w * 0.46, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 44; x < w; x += 56) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 44; y < h; y += 56) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    } else if (pat === 'arch_grid') {
      // 图5 Clean Cool-White Architectural Square Grid + ultra-subtle theme corner glow
      const g1 = ctx.createRadialGradient(w * 0.88, 110, 10, w * 0.88, 110, 340);
      g1.addColorStop(0, (st ? st.glow1 : glowHex) + '12');
      g1.addColorStop(1, (st ? st.glow1 : glowHex) + '00');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, 600);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
      ctx.lineWidth = 1;
      for (let x = 36; x < w; x += 36) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 36; y < h; y += 36) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    } else {
      // 图4 Vibrant Dreamy Pastel Mist + Soft Micro-Dots (tinted by selected palette!)
      const g1Hex = st ? st.glow1 : glowHex;
      const g2Hex = st ? st.glow2 : glowHex;
      const g1 = ctx.createRadialGradient(w * 0.84, 140, 10, w * 0.84, 140, 380);
      g1.addColorStop(0, g1Hex + '24');
      g1.addColorStop(1, g1Hex + '00');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, Math.min(h, 760));

      const g2 = ctx.createRadialGradient(w * 0.14, h - 180, 10, w * 0.14, h - 180, 340);
      g2.addColorStop(0, g2Hex + '1C');
      g2.addColorStop(1, g2Hex + '00');
      ctx.fillStyle = g2;
      ctx.fillRect(0, Math.max(0, h - 740), w, 740);

      ctx.fillStyle = 'rgba(0,0,0,0.038)';
      for (let x = 16; x < w; x += 28) {
        for (let y = 16; y < h; y += 28) {
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawHeroCardSurface(ctx, x, y, w, h, st) {
    const shadowCol = st.key === 'royal_blue'
      ? 'rgba(10, 28, 82, 0.22)'
      : (st.key === 'minimal' ? 'rgba(15, 23, 42, 0.05)' : (st.primary + '14'));
    fillCard(ctx, x, y, w, h, st.cardRadius + 1, '#FFFFFF', st.heroBorder, shadowCol, 18, 6);
  }

  function decorateContentCard(ctx, x, y, w, h, st) {
    const shadowCol = st.key === 'royal_blue'
      ? 'rgba(10, 28, 82, 0.18)'
      : 'rgba(15, 23, 42, 0.04)';
    fillCard(ctx, x, y, w, h, st.cardRadius, '#FFFFFF', st.cardBorder, shadowCol, 12, 4);
  }

  function drawWrappedRichText(ctx, x, y, maxW, lead, body, fontSize, lineHeight, leadColor, bodyColor, dryRun = false) {
    const segments = [];
    for (const ch of (lead || '')) segments.push({ ch, bold: true, color: leadColor });
    for (const ch of (body || '')) segments.push({ ch, bold: false, color: bodyColor });

    const lines = [];
    let curLine = [];
    let curW = 0;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.ch === '\n') {
        lines.push(curLine);
        curLine = [];
        curW = 0;
        continue;
      }
      ctx.font = `${seg.bold ? 600 : 400} ${fontSize}px ${FONT_SANS}`;
      const cw = ctx.measureText(seg.ch).width;
      const isClosingPunc = /[，。！？；：、）》」】,.!?;:)]/.test(seg.ch);
      if (curW + cw > maxW && curLine.length > 0 && !isClosingPunc) {
        lines.push(curLine);
        curLine = [seg];
        curW = cw;
      } else {
        curLine.push(seg);
        curW += cw;
      }
    }
    if (curLine.length) lines.push(curLine);

    if (!dryRun) {
      ctx.textBaseline = 'top';
      lines.forEach((ln, lIdx) => {
        let cx = x;
        const cy = y + lIdx * lineHeight;
        ln.forEach(seg => {
          ctx.font = `${seg.bold ? 600 : 400} ${fontSize}px ${FONT_SANS}`;
          ctx.fillStyle = seg.color;
          ctx.fillText(seg.ch, cx, cy);
          cx += ctx.measureText(seg.ch).width;
        });
      });
    }
    return Math.max(lines.length, 1) * lineHeight;
  }

  function drawAutoFitSingleLine(ctx, text, x, y, maxW, startSize, minSize, weight, color) {
    let sz = startSize;
    ctx.font = `${weight} ${sz}px ${FONT_SANS}`;
    while (sz > minSize && ctx.measureText(text).width > maxW) {
      sz -= 1;
      ctx.font = `${weight} ${sz}px ${FONT_SANS}`;
    }
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.fillText(text, x, y, maxW);
    return { size: sz, width: Math.min(ctx.measureText(text).width, maxW) };
  }

  function drawContainedImage(ctx, img, x, y, w, h) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const ir = img.naturalWidth / img.naturalHeight;
    const br = w / h;
    let dw = w, dh = h;
    if (ir > br) { dh = w / ir; } else { dw = h * ir; }
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawTopBrandBar(ctx, padX, y, canvasW, badgeText, accent, borderHex, styleTokens = null) {
    const b = state.brand;
    const st = styleTokens;
    const logo = imgCache['brand_logo'];
    let leftW = 30;
    const logoH = 24;
    const logoW = (b.showLogo && logo && logo.naturalWidth) ? (logo.naturalWidth / logo.naturalHeight) * logoH : 0;
    if (logoW > 0) leftW += logoW + 18;

    ctx.font = `600 15.5px ${FONT_SANS}`;
    const orgName = clean(b.orgName || '星海科技');
    const orgW = ctx.measureText(orgName).width;
    leftW += orgW;

    let badgeW = 0;
    if (badgeText) {
      ctx.font = `700 11.5px ${FONT_SANS}`;
      badgeW = ctx.measureText(badgeText).width + 18;
      leftW += badgeW + 10;
    }

    const barH = 44;
    const barShadow = (st && st.key === 'royal_blue') ? 'rgba(10,28,82,0.16)' : 'rgba(0,0,0,0.04)';
    fillCard(
      ctx, padX, y, leftW, barH, 22,
      '#FFFFFF',
      st ? st.topBarBorder : borderHex,
      barShadow, 8, 2
    );

    let cx = padX + 15;
    if (logoW > 0) {
      ctx.drawImage(logo, cx, y + (barH - logoH) / 2, logoW, logoH);
      cx += logoW + 9;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx, y + 13, 1.2, 18);
      cx += 9;
    }
    ctx.font = `600 15.5px ${FONT_SANS}`;
    ctx.fillStyle = '#0F172A';
    ctx.textBaseline = 'middle';
    ctx.fillText(orgName, cx, y + barH / 2 + 0.5);
    cx += orgW + 9;

    if (badgeText) {
      roundRectPath(ctx, cx, y + 10.5, badgeW, 23, st && st.badgeSquare ? 6.5 : 11.5);
      ctx.fillStyle = st ? st.topBadgeBg : accent;
      ctx.fill();
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, cx + 9, y + 22.5);
    }

    const locClean = clean(b.location);
    if (locClean) {
      const maxLocW = canvasW - padX * 2 - leftW - 14;
      if (maxLocW > 130) {
        if (st && st.useMonoIcons) {
          ctx.save();
          ctx.font = `600 13px ${FONT_SANS}`;
          let dispLoc = locClean;
          while (dispLoc.length > 4 && ctx.measureText(dispLoc).width + 48 > maxLocW) {
            dispLoc = dispLoc.slice(0, -2) + '…';
          }
          const pw = ctx.measureText(dispLoc).width + 44;
          const px = canvasW - padX - pw;
          fillCard(ctx, px, y + 2, pw, 40, 20, '#FFFFFF', st.locPillBorder, barShadow, 8, 2);
          drawMonoVectorIcon(ctx, 'pin', px + 18, y + 22, 14.5, st.primary);
          ctx.fillStyle = st.locPillText;
          ctx.textBaseline = 'middle';
          ctx.fillText(dispLoc, px + 30, y + 22.5);
          ctx.restore();
        } else {
          const rightPillTxt = '📍 ' + locClean;
          ctx.font = `600 13px ${FONT_SANS}`;
          drawPill(
            ctx,
            canvasW - padX - Math.min(maxLocW, ctx.measureText(rightPillTxt).width + 28),
            y + 2,
            rightPillTxt,
            13,
            st ? st.locPillText : accent,
            st ? st.locPillBg : 'rgba(255,255,255,0.96)',
            st ? st.locPillBorder : borderHex,
            13, 11, 600, maxLocW
          );
        }
      }
    }
    return barH;
  }

  const FOOTER_H = 132;

  function drawQrMatrixCrisp(ctx, x, y, boxSize, urlText, customDataUrl, framedOnLight = false) {
    if (framedOnLight) {
      roundRectPath(ctx, x - 3, y - 3, boxSize + 6, boxSize + 6, 14);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    roundRectPath(ctx, x, y, boxSize, boxSize, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    if (customDataUrl) {
      let im = qrImgCache[customDataUrl];
      if (!im) {
        im = new Image();
        qrImgCache[customDataUrl] = im;
        im.onload = () => refreshCanvasAndCopy();
        im.src = customDataUrl;
      }
      if (im.complete && im.naturalWidth) {
        drawContainedImage(ctx, im, x + 5, y + 5, boxSize - 10, boxSize - 10);
        return;
      }
    }

    const cleanTarget = extractCleanUrl(urlText) || 'https://careers.example.com';
    const qr = (typeof window.generateQrMatrix === 'function') ? window.generateQrMatrix(cleanTarget) : null;
    if (!qr) return;

    const pad = 7;
    const inner = boxSize - pad * 2;
    const cell = inner / qr.size;
    const qx = x + pad;
    const qy = y + pad;

    ctx.fillStyle = '#0F172A';
    for (let r = 0; r < qr.size; r++) {
      const row = qr.modules[r];
      const y0 = Math.round((qy + r * cell) * 2) / 2;
      const y1 = Math.round((qy + (r + 1) * cell) * 2) / 2;
      for (let c = 0; c < qr.size; c++) {
        if (row[c]) {
          const x0 = Math.round((qx + c * cell) * 2) / 2;
          const x1 = Math.round((qx + (c + 1) * cell) * 2) / 2;
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    }
  }

  // Universal Recruitment Footer (Matches 图5 Dual-Capsule Layout + 图3 Pure-White Card + 图4 Vibrant Card!)
  function drawDarkFooter(ctx, x, y, w, accent, secondary, rightTop, rightBottom, noteOverride, badgeOverride, styleTokens = null, roleContext = null) {
    const b = state.brand;
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const useQr = camp.applyMode === 'portal_qr';
    const h = FOOTER_H;
    const st = styleTokens || getStyleTokens('vibrant', PALETTES.indigo);
    const isLight = !!st.lightFooter;

    fillCard(
      ctx, x, y, w, h, st.cardRadius || 20,
      isLight ? '#FFFFFF' : (st.footerBg || '#18181B'),
      isLight ? 'rgba(255,255,255,0.95)' : null,
      isLight ? 'rgba(10, 28, 82, 0.22)' : 'rgba(15, 23, 42, 0.18)',
      18, 6
    );

    const qrSize = 104;
    const rightReserve = useQr ? (qrSize + 44) : 158;
    const maxLeftW = w - 26 - rightReserve;

    // Row 1: Vector Scan/Mail Icon + Header Title + Urgency Pill
    let cy = y + 18;
    const lx = x + 24;
    const iconCol = isLight ? st.primary : (st.useMonoIcons ? '#60A5FA' : '#FBBF24');
    drawMonoVectorIcon(ctx, useQr ? 'scan' : 'mail', lx + 8, cy + 9, 16, iconCol);

    const labelStr = useQr
      ? '官方扫码投递'
      : '简历投递邮箱';
    ctx.font = `700 15.5px ${FONT_SANS}`;
    ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
    ctx.textBaseline = 'top';
    ctx.fillText(labelStr, lx + 23, cy);

    const lw = ctx.measureText(labelStr).width;
    const defaultUrg = useQr ? '官网投递通道' : 'HR 简历接收通道';
    const urg = clean(badgeOverride !== undefined ? badgeOverride : defaultUrg);
    if (urg) {
      const urgFg = isLight ? st.primary : (st.useMonoIcons ? '#93C5FD' : '#FDE047');
      const urgBg = isLight ? st.softBg : (st.useMonoIcons ? 'rgba(59,130,246,0.22)' : 'rgba(255,255,255,0.12)');
      drawPill(ctx, lx + 23 + lw + 10, cy - 1.5, urg, 11.5, urgFg, urgBg, null, 9, 2.5, 600);
    }

    // Row 2 (图5 / 图4 Dual-Capsule Row): [ Role Title | Dept  (or Email / Custom Text) ] + [ 欢迎投递 · 期待加入 ↗ ]
    cy += 29;
    const ctaText = st.useMonoIcons ? '欢迎投递 · 期待加入 ↗' : '欢迎投递 · 期待加入 ✨';
    ctx.font = `600 13.5px ${FONT_SANS}`;
    const ctaW = useQr ? (ctx.measureText(ctaText).width + 28) : 0;
    const infoMaxW = useQr ? (maxLeftW - ctaW - 12) : maxLeftW;

    const defaultPortalPrompts = [
      '右侧扫码直达官方招聘主页一键投递',
      '右侧扫码直达官方招聘主页一键投递 →',
      '右侧扫码直达官方招聘主页投递 →',
      ''
    ];
    const customPortal = clean(camp.portalDisplayText || '');
    const hasCustomPortal = customPortal && !defaultPortalPrompts.includes(customPortal);

    let infoPrimary = '';
    let infoSecondary = '';
    if (!useQr) {
      infoPrimary = clean(camp.applyEmail || 'talent@novaglobal-example.com');
    } else if (hasCustomPortal) {
      infoPrimary = customPortal;
    } else if (roleContext) {
      infoPrimary = clean(roleContext.title);
      infoSecondary = clean(roleContext.dept);
    } else if ((camp.roles || []).length === 1) {
      infoPrimary = clean(camp.roles[0].title);
      infoSecondary = clean(camp.roles[0].dept);
    } else {
      infoPrimary = clean(b.orgName || '星海科技');
      infoSecondary = `${(camp.roles || []).length}大热招岗位官网投递`;
    }

    // Measure info capsule width cleanly
    ctx.font = `700 17.5px ${useQr ? FONT_SANS : FONT_ROUND}`;
    let pW = ctx.measureText(infoPrimary).width;
    ctx.font = `400 14px ${FONT_SANS}`;
    let sW = infoSecondary ? (ctx.measureText(infoSecondary).width + 22) : 0;
    let boxW = Math.min(Math.max(pW + sW + 30, 210), infoMaxW);

    roundRectPath(ctx, lx, cy, boxW, 38, 9.5);
    ctx.fillStyle = isLight ? '#F1F5F9' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.strokeStyle = isLight ? '#E2E8F0' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw infoPrimary + divider + infoSecondary inside info capsule
    let ix = lx + 14;
    const availForPrimary = infoSecondary ? (boxW - 28 - sW) : (boxW - 28);
    let pSz = useQr ? 17.5 : 21;
    ctx.font = `700 ${pSz}px ${useQr ? FONT_SANS : FONT_ROUND}`;
    while (pSz > 13 && ctx.measureText(infoPrimary).width > availForPrimary) {
      pSz -= 0.5;
      ctx.font = `700 ${pSz}px ${useQr ? FONT_SANS : FONT_ROUND}`;
    }
    ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(infoPrimary, ix, cy + 19.5, availForPrimary);
    ix += Math.min(ctx.measureText(infoPrimary).width, availForPrimary);

    if (infoSecondary && ix + 24 < lx + boxW - 10) {
      ctx.fillStyle = isLight ? '#CBD5E1' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(ix + 10, cy + 11, 1.2, 16);
      ctx.font = `400 13.8px ${FONT_SANS}`;
      ctx.fillStyle = isLight ? '#475569' : '#CBD5E1';
      ctx.fillText(infoSecondary, ix + 20, cy + 19.5, (lx + boxW - 12) - (ix + 20));
    }

    // Draw Companion Action CTA Pill right next to Info Capsule in QR mode (图4 & 图5!)
    if (useQr && ctaW > 0) {
      const cbx = lx + boxW + 10;
      roundRectPath(ctx, cbx, cy, ctaW, 38, st.badgeSquare ? 9.5 : 19);
      if (st.useMonoIcons) {
        ctx.fillStyle = st.primary;
      } else {
        const cg = ctx.createLinearGradient(cbx, cy, cbx + ctaW, cy + 38);
        cg.addColorStop(0, st.primary);
        cg.addColorStop(1, st.secondary);
        ctx.fillStyle = cg;
      }
      ctx.fill();
      ctx.font = `600 13.5px ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ctaText, cbx + ctaW / 2, cy + 19.5);
      ctx.textAlign = 'left';
    }

    // Row 3: Helper note
    cy += 48;
    ctx.font = `400 12.2px ${FONT_SANS}`;
    ctx.fillStyle = isLight ? '#64748B' : '#94A3B8';
    ctx.textBaseline = 'top';
    const fallbackNote = useQr
      ? '支持微信长按识别或手机扫码，前往招聘官网查看详情并投递简历'
      : (fullMode
        ? '邮件及简历命名：应聘岗位 + 姓名 + 工作年限（请附 PDF 简历）'
        : '邮件及简历命名：应聘岗位 + 姓名 + 学校 + 可实习时长 + 每周出勤天数');
    const note = clean(noteOverride || camp.footerNote || fallbackNote);
    ctx.fillText(note, lx, cy, maxLeftW);

    // Right side: Crisp QR Code (with soft accent ring on vibrant, clean frame on light) OR Email CTA Button
    if (useQr) {
      const qx = x + w - 20 - qrSize;
      const qy = y + (h - qrSize) / 2;
      if (!isLight && !st.useMonoIcons) {
        ctx.save();
        roundRectPath(ctx, qx - 2.5, qy - 2.5, qrSize + 5, qrSize + 5, 14);
        ctx.strokeStyle = st.primary;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
      drawQrMatrixCrisp(ctx, qx, qy, qrSize, camp.applyUrl, camp.customQrDataUrl, isLight);
    } else {
      const btnW = 114, btnH = 76;
      const bx = x + w - 22 - btnW;
      const by = y + (h - btnH) / 2;
      const bgGrad = ctx.createLinearGradient(bx, by, bx + btnW, by + btnH);
      bgGrad.addColorStop(0, st.primary);
      bgGrad.addColorStop(1, st.secondary);
      roundRectPath(ctx, bx, by, btnW, btnH, 15);
      ctx.fillStyle = bgGrad;
      ctx.fill();

      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rightTop, bx + btnW / 2, by + 27);
      ctx.fillText(rightBottom, bx + btnW / 2, by + 50);
      ctx.textAlign = 'left';
    }

    return h;
  }

  function getSlideList() {
    const camp = getActiveCampaign();
    if (ui.format === 'xhs_3x4') {
      const roles = camp.roles || [];
      if (roles.length === 1 && !ui.forceOverviewOnSingle) {
        const fullT = clean(roles[0].title);
        const shortT = fullT.length > 12 ? fullT.slice(0, 12) : fullT;
        return [{ type: 'role', roleIdx: 0, label: `单岗完整海报·${shortT}` }];
      }
      const slides = [{ type: 'overview', label: '岗位总览' }];
      roles.forEach((r, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const fullT = clean(r.title);
        const shortT = fullT.length > 9 ? fullT.replace(/实习生$/, '').trim().slice(0, 12) : fullT;
        slides.push({ type: 'role', roleIdx: idx, label: `岗位${num}·${shortT}` });
      });
      return slides;
    }
    return [{ type: 'single', label: '微信群_朋友圈完整长图' }];
  }

  function getSlideIndexForRole(roleIdx) {
    const slides = getSlideList();
    const found = slides.findIndex(s => s.type === 'role' && s.roleIdx === roleIdx);
    return found >= 0 ? found : 0;
  }

  // Helper to measure exact height of a Full-JD Role Card in WeChat/Moments Long Poster
  function measureWeChatLongRoleCard(ctx, role, cardW) {
    const innerMaxW = cardW - 48 - 30;
    const fSize = 14.8, lineH = 23.5, itemGap = 10.5;
    let h = 22 + 38 + 13 + 30 + 16;

    h += 30;
    (role.duties || []).forEach((d, idx) => {
      const bh = drawWrappedRichText(ctx, 0, 0, innerMaxW, clean(d.lead), clean(d.body), fSize, lineH, '#18181B', '#3F3F46', true);
      h += Math.max(bh, 23) + (idx < role.duties.length - 1 ? itemGap : 0);
    });

    h += 16 + 1 + 16;

    h += 30;
    (role.requirements || []).forEach((q, idx) => {
      const bh = drawWrappedRichText(ctx, 0, 0, innerMaxW, clean(q.lead), clean(q.body), fSize, lineH, '#18181B', '#3F3F46', true);
      h += Math.max(bh, 23) + (idx < role.requirements.length - 1 ? itemGap : 0);
    });

    h += 24;
    return h;
  }

  // Helper to measure Role Detail Poster height for elastic auto-fitting
  function measureRoleDetailHeight(ctx, role, W, cfg) {
    const secHeadH = cfg.secHeadGap || 34;
    const textMaxW = W - 44 * 2 - 48 - 34;
    let dutiesBaseNoGap = secHeadH;
    const dList = role.duties || [];
    dList.forEach(it => {
      const h = drawWrappedRichText(ctx, 0, 0, textMaxW, clean(it.lead), clean(it.body), cfg.fSize, cfg.lineH, '#18181B', '#3F3F46', true);
      dutiesBaseNoGap += Math.max(h, 22);
    });
    const dutiesH = dutiesBaseNoGap + Math.max(0, dList.length - 1) * cfg.itemGap;

    let reqsBaseNoGap = secHeadH;
    const rList = role.requirements || [];
    rList.forEach(it => {
      const h = drawWrappedRichText(ctx, 0, 0, textMaxW, clean(it.lead), clean(it.body), cfg.fSize, cfg.lineH, '#18181B', '#3F3F46', true);
      reqsBaseNoGap += Math.max(h, 22);
    });
    const reqsH = reqsBaseNoGap + Math.max(0, rList.length - 1) * cfg.itemGap;

    const dutiesBoxH = dutiesH + cfg.cardPadV * 2;
    const reqsBoxH = reqsH + cfg.cardPadV * 2;
    const total = 28 + 44 + cfg.outerGap + cfg.heroH + cfg.outerGap + dutiesBoxH + cfg.outerGap + reqsBoxH + cfg.outerGap + FOOTER_H + 28;
    return { total, dutiesBoxH, reqsBoxH, dutiesBaseNoGap, reqsBaseNoGap };
  }

  function renderToCanvas(canvas, slideSpec) {
    if (ui.format !== 'xhs_3x4' && ui.format !== 'wechat_long') ui.format = 'xhs_3x4';
    const scale = 2;
    let logicalW = 900, logicalH = 1200;
    const tmpCtx = canvas.getContext('2d');
    const camp = getActiveCampaign();
    const isCompact = (camp.canvasHeightMode === 'compact');

    if (ui.format === 'wechat_long') {
      logicalW = 860;
      const padX = 38;
      const cardW = logicalW - padX * 2;
      let sumCards = 0;
      (camp.roles || []).forEach(r => {
        sumCards += measureWeChatLongRoleCard(tmpCtx, r, cardW) + 18;
      });
      logicalH = 30 + 44 + 14 + 190 + 20 + sumCards + 14 + FOOTER_H + 32;
    } else if (slideSpec && slideSpec.type === 'overview') {
      const count = Math.max((camp.roles || []).length, 1);
      const chromeH = 28 + 44 + 12 + 190 + 14 + 30 + FOOTER_H + 28; // 478px
      if (isCompact) {
        if (count === 1) {
          logicalH = chromeH + 276 + 14;
        } else if (count <= 3) {
          logicalH = chromeH + count * 156 + count * 14;
        } else {
          logicalH = chromeH + count * 134 + count * 12;
        }
      } else if (count >= 6) {
        logicalH = chromeH + count * 132 + count * 12;
      }
    } else if (slideSpec && slideSpec.type === 'role') {
      const role = camp.roles[slideSpec.roleIdx] || camp.roles[0];
      if (role) {
        if (isCompact) {
          const comfCfg = { fSize: 15.8, lineH: 24.4, itemGap: 12.5, cardPadV: 20, secHeadGap: 35, heroH: 186, outerGap: 13.5 };
          const mComf = measureRoleDetailHeight(tmpCtx, role, 900, comfCfg);
          const minCfg = { fSize: 12.6, lineH: 18.5, itemGap: 6.5, cardPadV: 14, secHeadGap: 31, heroH: 162, outerGap: 10 };
          const mMin = measureRoleDetailHeight(tmpCtx, role, 900, minCfg);
          if (mComf.total <= 1180) {
            const locTipAdd = state.brand.location ? (48 + 13.5) : 0;
            logicalH = Math.max(820, Math.ceil(mComf.total + locTipAdd));
          } else if (mMin.total > 1200) {
            logicalH = Math.ceil(mMin.total + 12);
          } else {
            logicalH = 1200;
          }
        } else {
          const minCfg = { fSize: 12.6, lineH: 18.5, itemGap: 6.5, cardPadV: 14, secHeadGap: 31, heroH: 162, outerGap: 10 };
          const m = measureRoleDetailHeight(tmpCtx, role, 900, minCfg);
          if (m.total > 1200) logicalH = Math.ceil(m.total + 12);
        }
      }
    }

    canvas.width = logicalW * scale;
    canvas.height = logicalH * scale;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(scale, scale);

    if (ui.format === 'wechat_long') {
      renderWeChatLongRecruitment(ctx, logicalW, logicalH);
    } else if (slideSpec && slideSpec.type === 'role') {
      renderRoleDetailCard(ctx, logicalW, logicalH, slideSpec.roleIdx);
    } else {
      renderRecruitmentOverview(ctx, logicalW, logicalH);
    }

    ctx.restore();
  }

  // Helper to draw a rich Featured Role Card with real JD duties + bottom qualification bar (for 1~3 roles in 3:4 Overview)
  function drawFeaturedOverviewRoleCard(ctx, x, y, w, h, role, idx, rowSt, styleKey, maxDuties = 3) {
    decorateContentCard(ctx, x, y, w, h, rowSt);

    const isTall = h >= 280;
    const padTop = isTall ? 20 : 15;
    const padBot = isTall ? 16 : 13;
    const bSize = isTall ? 46 : 42;
    const iconSz = isTall ? 88 : 74;
    const iconBoxSz = iconSz + 10;

    // Right-top framed 3D illustration
    const iconBoxX = x + w - 20 - iconBoxSz;
    const iconBoxY = y + padTop;
    roundRectPath(ctx, iconBoxX, iconBoxY, iconBoxSz, iconBoxSz, 16);
    ctx.fillStyle = rowSt.key === 'minimal' ? '#F8FAFC' : (rowSt.softBg + '99');
    ctx.fill();
    const rIconKey = resolveRoleIllustrationKey(role, styleKey);
    drawContainedImage(ctx, imgCache[rIconKey], iconBoxX + 5, iconBoxY + 5, iconSz, iconSz);

    // Left numbered badge
    roundRectPath(ctx, x + 22, y + padTop + 4, bSize, bSize, rowSt.badgeSquare ? 10 : 13);
    ctx.fillStyle = rowSt.primary;
    ctx.fill();
    ctx.font = `800 ${isTall ? 18.5 : 17}px ${FONT_ROUND}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1).padStart(2, '0'), x + 22 + bSize / 2, y + padTop + 4 + bSize / 2 + 0.5);
    ctx.textAlign = 'left';

    // Header Row 1: Role Title + Full Un-truncated Department Pill
    const rx = x + 22 + bSize + 14;
    const hdrRightLimit = iconBoxX - 14;
    let ry = y + padTop + 2;
    const titleStartSz = isTall ? 23.5 : 21;
    const tFit = drawAutoFitSingleLine(ctx, clean(role.title), rx, ry, hdrRightLimit - rx - 135, titleStartSz, 17.5, 600, '#0F172A');
    const deptAvailW = Math.max(145, hdrRightLimit - (rx + tFit.width + 12));
    drawPill(ctx, rx + tFit.width + 10, ry + 1.5, clean(role.dept), isTall ? 12.5 : 12, rowSt.primary, rowSt.softBg, rowSt.softBorder, 10, 3, 600, deptAvailW);

    // Header Row 2: Plump Highlight Tag Pills (generous breathing gap below Title)
    ry += isTall ? 37 : 32;
    let tx = rx;
    (role.tags || []).slice(0, 4).forEach(tg => {
      const cleanTg = rowSt.useMonoIcons ? stripLeadingEmoji(clean(tg)) : clean(tg);
      ctx.font = `600 ${isTall ? 12.2 : 11.6}px ${FONT_SANS}`;
      const estW = ctx.measureText(cleanTg).width + (rowSt.useMonoIcons ? 40 : 22);
      if (tx + estW <= hdrRightLimit + 4) {
        const p = drawStyledTagPill(ctx, tx, ry, tg, isTall ? 12.2 : 11.6, rowSt, 10, isTall ? 4 : 3.2);
        tx += p.width + 7;
      }
    });

    // Subtle full-width divider below header
    const divY = Math.max(ry + (isTall ? 35 : 30), iconBoxY + iconBoxSz + (isTall ? 10 : 6));
    ctx.fillStyle = '#EEF2F7';
    ctx.fillRect(x + 22, divY, w - 44, 1.2);

    // Bottom Qualification Bar geometry
    const qualH = isTall ? 38 : 32;
    const qualY = y + h - padBot - qualH;

    // Middle Duties Zone: fit 2~3 real JD duties with relaxed breathing spacing
    const dutiesTop = divY + (isTall ? 13 : 10);
    const dutiesBottom = qualY - (isTall ? 12 : 9);
    const dutiesAvailH = Math.max(44, dutiesBottom - dutiesTop);
    const dutyList = (role.duties || []).slice(0, maxDuties);
    const dFont = isTall ? 14.8 : 13.8;
    const dLineH = isTall ? 22.4 : 20.4;
    const dMaxW = w - 44 - 30;

    // Prepare duty lines & measure exact heights so they never overflow dutiesAvailH
    const prepared = dutyList.map(d => {
      let ld = clean(d.lead);
      let bd = clean(d.body);
      let mh = drawWrappedRichText(ctx, 0, 0, dMaxW, ld, bd, dFont, dLineH, '#0F172A', '#334155', true);
      if (!isTall && mh > dLineH * 1.4) {
        // On 3-role medium cards, keep each bullet crisp 1 line if needed
        const concise = distillSingleDutyPhrase(d);
        if (concise) {
          bd = concise;
          mh = drawWrappedRichText(ctx, 0, 0, dMaxW, ld, bd, dFont, dLineH, '#0F172A', '#334155', true);
        }
      }
      return { ld, bd, h: Math.max(mh, dLineH) };
    });

    // Trim last bullet only if extreme multi-line text would overflow dutiesAvailH
    while (prepared.length > 1) {
      const sumH = prepared.reduce((s, it) => s + it.h, 0) + (prepared.length - 1) * 7;
      if (sumH <= dutiesAvailH + 4) break;
      prepared.pop();
    }

    const totalInkH = prepared.reduce((s, it) => s + it.h, 0);
    const nIntervals = Math.max(1, prepared.length - 1);
    const bulletGap = prepared.length > 1
      ? Math.min(18, Math.max(8, (dutiesAvailH - totalInkH) / nIntervals))
      : 0;
    const blockH = totalInkH + (prepared.length - 1) * bulletGap;
    let dy = dutiesTop + Math.max(0, (dutiesAvailH - blockH) * 0.42);

    prepared.forEach((it, dIdx) => {
      const bCy = dy + dLineH * 0.48;
      if (rowSt.badgeSquare) {
        roundRectPath(ctx, x + 22, bCy - 10, 20, 20, 5);
      } else {
        ctx.beginPath();
        ctx.arc(x + 32, bCy, 10, 0, Math.PI * 2);
      }
      ctx.fillStyle = rowSt.badgeSquare ? rowSt.primary : rowSt.softBg;
      ctx.fill();
      ctx.font = `700 11.5px ${FONT_ROUND}`;
      ctx.fillStyle = rowSt.badgeSquare ? '#FFFFFF' : rowSt.primary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(dIdx + 1), x + 32, bCy + 0.5);
      ctx.textAlign = 'left';

      drawWrappedRichText(ctx, x + 50, dy, dMaxW, it.ld, it.bd, dFont, dLineH, '#0F172A', '#334155', false);
      dy += it.h + bulletGap;
    });

    // Bottom Qualification Capsule Bar
    roundRectPath(ctx, x + 20, qualY, w - 40, qualH, 10);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();

    const qCy = qualY + qualH / 2 + 0.5;
    let qx = x + 32;
    if (rowSt.useMonoIcons) {
      drawMonoVectorIcon(ctx, 'cap', qx + 6, qCy - 0.5, 14.5, rowSt.primary);
      qx += 20;
    } else {
      ctx.font = `13px ${FONT_SANS}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('🎓', qx, qCy);
      qx += 20;
    }

    const ctaHint = '左滑看完整JD →';
    ctx.font = `600 12px ${FONT_SANS}`;
    const ctaHintW = ctx.measureText(ctaHint).width;
    ctx.fillStyle = rowSt.primary;
    ctx.textBaseline = 'middle';
    ctx.fillText(ctaHint, x + w - 34 - ctaHintW, qCy);

    const reqPrefix = '任职要求：';
    ctx.font = `600 ${isTall ? 13.2 : 12.6}px ${FONT_SANS}`;
    ctx.fillStyle = '#0F172A';
    ctx.fillText(reqPrefix, qx, qCy);
    const prefW = ctx.measureText(reqPrefix).width;

    const reqBody = distillRoleReqSummary(role);
    const reqMaxW = (x + w - 48 - ctaHintW) - (qx + prefW);
    drawAutoFitSingleLine(ctx, reqBody, qx + prefW, qualY + (qualH - (isTall ? 15 : 14)) / 2, Math.max(120, reqMaxW), isTall ? 13.2 : 12.6, 11.5, 400, '#475569');
  }

  // 1A. Adaptive Styled Xiaohongshu Overview Poster (Supports Vibrant[图4], Minimal[图5], brandBlue[图3] + 6 Palettes)
  function renderRecruitmentOverview(ctx, W, H) {
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const isCompact = (camp.canvasHeightMode === 'compact');
    const styleKey = resolvePosterStyle(null);
    const overviewPalKey = camp.globalTheme || (camp.roles && camp.roles[0] && camp.roles[0].theme) || (fullMode ? 'royal' : 'indigo');
    const overviewPal = PALETTES[overviewPalKey] || PALETTES.royal;
    const st = getStyleTokens(styleKey, overviewPal);
    const padX = 44, padY = 28;
    drawPosterBackground(ctx, W, H, st.bgTop, st.bgBottom, st.glow1, st);

    let y = padY;
    y += drawTopBrandBar(ctx, padX, y, W, fullMode ? '社会招聘' : '实习生招募', st.primary, st.softBorder, st) + 12;

    const heroH = 190;
    drawHeroCardSurface(ctx, padX, y, W - padX * 2, heroH, st);

    const hx = padX + 26;
    let hy = y + 17;
    const logo = imgCache['brand_logo'];
    let subX = hx;
    if (st.kickerBar) {
      roundRectPath(ctx, subX, hy + 2, 3.5, 15, 1.8);
      ctx.fillStyle = st.primary;
      ctx.fill();
      subX += 10;
    } else if (state.brand.showLogo && logo && logo.naturalWidth) {
      const lw = (logo.naturalWidth / logo.naturalHeight) * 20;
      ctx.drawImage(logo, subX, hy, lw, 20);
      subX += lw + 8;
    }
    ctx.font = `700 12.5px ${FONT_ROUND}`;
    ctx.fillStyle = st.heroKicker;
    ctx.textBaseline = 'middle';
    ctx.fillText(clean(state.brand.orgSub), subX, hy + 10);

    hy += 26;
    drawAutoFitSingleLine(ctx, clean(camp.headlineLine1), hx, hy, W - padX * 2 - 265, 36, 26, 600, st.heroTitle);

    hy += 43;
    const titleGrad = ctx.createLinearGradient(hx, hy, hx + 460, hy);
    titleGrad.addColorStop(0, st.heroSubStops[0]);
    titleGrad.addColorStop(1, st.heroSubStops[1]);
    drawAutoFitSingleLine(ctx, clean(camp.headlineLine2), hx, hy, W - padX * 2 - 265, 33, 24, 600, titleGrad);

    hy += 43;
    if (state.brand.location) {
      ctx.font = `600 13.8px ${FONT_SANS}`;
      ctx.fillStyle = st.heroLoc;
      ctx.textBaseline = 'top';
      if (st.useMonoIcons) {
        drawMonoVectorIcon(ctx, 'pin', hx + 7, hy + 8.5, 14, st.primary);
        ctx.fillText('工作地点：' + clean(state.brand.location), hx + 19, hy, W - padX * 2 - 284);
      } else {
        ctx.fillText('🏢 工作地点：' + clean(state.brand.location), hx, hy, W - padX * 2 - 265);
      }
      hy += 23;
    }

    let tagX = hx;
    (camp.heroTags || []).slice(0, 3).forEach(t => {
      const res = drawStyledTagPill(ctx, tagX, hy, clean(t), 12, st, 10, 3.5);
      tagX += res.width + 7;
    });

    const ovIconKey = resolveOverviewIllustrationKey(camp, styleKey);
    drawContainedImage(ctx, imgCache[ovIconKey], W - padX - 234, y + 10, 210, heroH - 20);
    y += heroH + 14;

    const roles = camp.roles || [];
    const count = Math.max(roles.length, 1);
    const cnNums = ['', '精选', '两大', '三大', '四大', '五大', '六大', '七大', '八大', '九大', '十大'];
    const secTitle = `${cnNums[count] || count + '大'}热招岗位总览`;

    roundRectPath(ctx, padX + 4, y + 3, 6, 18, 3);
    ctx.fillStyle = st.secBannerBarColor;
    ctx.fill();
    ctx.font = `600 18.5px ${FONT_SANS}`;
    ctx.fillStyle = st.secBannerTitleColor;
    ctx.textBaseline = 'top';
    ctx.fillText(secTitle, padX + 18, y);
    const secW = ctx.measureText(secTitle).width;
    ctx.font = `400 13.5px ${FONT_SANS}`;
    ctx.fillStyle = st.secBannerSubColor;
    ctx.fillText(st.useMonoIcons ? '左滑查看各岗位详细职责与要求 →' : '左滑查看各岗位详细职责与要求 👉', padX + 28 + secW, y + 3);
    y += 30;

    const footerY = H - padY - FOOTER_H;
    const availH = footerY - y;

    if (count === 1 && roles[0]) {
      // Single-role overview (only when user explicitly enables "+ 加总览首图")
      const r = roles[0];
      const pal = PALETTES[r.theme] || overviewPal;
      const roleSt = getStyleTokens(styleKey, pal);
      const outerGap = 14;
      const featCardH = Math.max(260, availH - outerGap);
      drawFeaturedOverviewRoleCard(ctx, padX, y, W - padX * 2, featCardH, r, 0, roleSt, styleKey, isCompact ? 3 : 5);
    } else if (!isCompact && (count === 2 || count === 3)) {
      // 2~3 roles in 3:4 Standard Mode -> Rich Featured Role Cards (with real JD duties + bottom qual bar, ZERO filler fluff & ZERO wide gaps!)
      const gap = count === 2 ? 16 : 14;
      const rowH = Math.floor((availH - gap * count) / count);
      const maxDuties = count === 2 ? 3 : 2;
      roles.forEach((r, idx) => {
        const pal = PALETTES[r.theme] || overviewPal;
        const rowSt = getStyleTokens(styleKey, pal);
        drawFeaturedOverviewRoleCard(ctx, padX, y, W - padX * 2, rowH, r, idx, rowSt, styleKey, maxDuties);
        y += rowH + gap;
      });
    } else {
      // 4, 5, 6+ roles (OR 2+ roles in Compact Auto-Height Mode):
      // Proportional Breathing Row Cards — tight outer padding, generous inner line spacing, un-truncated dept pill & right framed 3D icon on every card!
      const baseGap = count >= 5 ? 12 : 14;
      const rowH = isCompact
        ? (count <= 3 ? 156 : 134)
        : (count >= 6 ? 132 : Math.floor((availH - baseGap * count) / count));
      const gap = (count >= 6 || isCompact)
        ? baseGap
        : Math.max(10, (availH - rowH * count) / count);

      roles.forEach((r, idx) => {
        const pal = PALETTES[r.theme] || overviewPal;
        const rowSt = getStyleTokens(styleKey, pal);
        decorateContentCard(ctx, padX, y, W - padX * 2, rowH, rowSt);

        // Left numbered badge
        const bSize = 44;
        roundRectPath(ctx, padX + 18, y + (rowH - bSize) / 2, bSize, bSize, rowSt.badgeSquare ? 10 : 12);
        ctx.fillStyle = rowSt.primary;
        ctx.fill();
        ctx.font = `800 18px ${FONT_ROUND}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1).padStart(2, '0'), padX + 18 + bSize / 2, y + rowH / 2 + 0.5);
        ctx.textAlign = 'left';

        // Right-side framed 3D illustration on EVERY card (eliminates right-hand empty white void!)
        const iconSz = rowH >= 148 ? 72 : 62;
        const iconBoxSz = iconSz + 10;
        const iconBoxX = W - padX - 18 - iconBoxSz;
        const iconBoxY = y + (rowH - iconBoxSz) / 2;
        roundRectPath(ctx, iconBoxX, iconBoxY, iconBoxSz, iconBoxSz, 15);
        ctx.fillStyle = rowSt.key === 'minimal' ? '#F8FAFC' : (rowSt.softBg + '88');
        ctx.fill();
        const rIconKey = resolveRoleIllustrationKey(r, styleKey);
        drawContainedImage(ctx, imgCache[rIconKey], iconBoxX + 5, iconBoxY + 5, iconSz, iconSz);

        // Proportional Vertical Rhythm Calculation (generous line spacing, tight balanced card margin!)
        const rx = padX + 76;
        const rightTextLimit = iconBoxX - 14;
        const maxTextW = rightTextLimit - rx;
        const showReqRow = rowH >= 148;

        const h1 = 23; // Title + Dept Pill
        const h2 = 16; // Summary
        const h3 = 25; // Plump Tag Pills
        const h4 = showReqRow ? 15 : 0; // Optional 4th row: Qualification summary
        const inkH = h1 + h2 + h3 + h4;
        const nGaps = showReqRow ? 3 : 2;
        const freeV = Math.max(22, rowH - inkH);
        const padV = Math.min(showReqRow ? 18 : 15.5, Math.max(13, freeV * 0.22));
        const lineGap = Math.min(20, Math.max(10, (rowH - padV * 2 - inkH) / nGaps));
        const usedInnerH = inkH + lineGap * nGaps;
        let ry = y + (rowH - usedInnerH) / 2;

        // Row 1: Role Title + Full Un-truncated Department Pill
        const tFit = drawAutoFitSingleLine(ctx, clean(r.title), rx, ry, maxTextW - 135, rowH >= 148 ? 21.5 : 20.5, 16.5, 600, '#0F172A');
        const deptMaxW = Math.max(145, rightTextLimit - (rx + tFit.width + 12));
        drawPill(ctx, rx + tFit.width + 10, ry + 1, clean(r.dept), 12.2, rowSt.primary, rowSt.softBg, rowSt.softBorder, 9.5, 2.8, 600, deptMaxW);

        // Row 2: Crisp Summary
        ry += h1 + lineGap;
        const summaryTxt = clean(r.summary || distillRoleOverviewSummary(r));
        drawAutoFitSingleLine(ctx, summaryTxt, rx, ry, maxTextW, 14.6, 12.5, 400, '#334155');

        // Row 3: Plump Highlight Tag Pills
        ry += h2 + lineGap;
        let tx = rx;
        (r.tags || []).slice(0, 4).forEach(tg => {
          const cleanTg = rowSt.useMonoIcons ? stripLeadingEmoji(clean(tg)) : clean(tg);
          ctx.font = `600 12px ${FONT_SANS}`;
          const estW = ctx.measureText(cleanTg).width + (rowSt.useMonoIcons ? 39 : 21);
          if (tx + estW <= rightTextLimit + 6) {
            const p = drawStyledTagPill(ctx, tx, ry, tg, 12, rowSt, 9.8, 3.6);
            tx += p.width + 6.5;
          }
        });

        // Row 4 (when rowH >= 148): Qualification Summary
        if (showReqRow) {
          ry += h3 + lineGap;
          const reqLine = (rowSt.useMonoIcons ? '任职要求：' : '🎓 要求：') + distillRoleReqSummary(r);
          drawAutoFitSingleLine(ctx, reqLine, rx, ry, maxTextW, 13.4, 11.8, 500, '#475569');
        }

        y += rowH + gap;
      });
    }

    drawDarkFooter(
      ctx, padX, footerY, W - padX * 2,
      st.primary, st.secondary,
      '左滑查看',
      `${roles.length}岗详情 →`,
      undefined,
      undefined,
      st,
      roles.length === 1 ? roles[0] : null
    );
  }

  // 1B. Full-Auto Elastic Role Detail Poster (Supports Vibrant[图4], Minimal[图5], brandBlue[图3] + 6 Palettes + Compact Mode)
  function renderRoleDetailCard(ctx, W, H, roleIdx) {
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const isCompact = (camp.canvasHeightMode === 'compact');
    const role = (camp.roles || [])[roleIdx] || (camp.roles || [])[0];
    if (!role) return;
    const pal = PALETTES[role.theme] || PALETTES.royal;
    const styleKey = resolvePosterStyle(role);
    const st = getStyleTokens(styleKey, pal);
    const padX = 44, padY = 28;
    drawPosterBackground(ctx, W, H, st.bgTop, st.bgBottom, st.glow1, st);

    const presets = [
      { fSize: 17.6, lineH: 27.6, itemGap: 16.5, cardPadV: 22, secHeadGap: 38, heroH: 198, outerGap: 14.5 },
      { fSize: 17.0, lineH: 26.6, itemGap: 15.2, cardPadV: 21, secHeadGap: 37, heroH: 194, outerGap: 14 },
      { fSize: 16.4, lineH: 25.4, itemGap: 14.0, cardPadV: 20, secHeadGap: 36, heroH: 190, outerGap: 13.5 },
      { fSize: 15.8, lineH: 24.4, itemGap: 12.5, cardPadV: 20, secHeadGap: 35, heroH: 186, outerGap: 13.5 },
      { fSize: 15.3, lineH: 23.4, itemGap: 11.5, cardPadV: 19, secHeadGap: 34, heroH: 182, outerGap: 13 },
      { fSize: 14.8, lineH: 22.4, itemGap: 10.5, cardPadV: 18, secHeadGap: 34, heroH: 176, outerGap: 12 },
      { fSize: 14.2, lineH: 21.2, itemGap: 9.2,  cardPadV: 17, secHeadGap: 33, heroH: 170, outerGap: 11.5 },
      { fSize: 13.7, lineH: 20.2, itemGap: 8.2,  cardPadV: 16, secHeadGap: 32, heroH: 166, outerGap: 11 },
      { fSize: 13.2, lineH: 19.3, itemGap: 7.2,  cardPadV: 15, secHeadGap: 31, heroH: 164, outerGap: 10.5 },
      { fSize: 12.6, lineH: 18.5, itemGap: 6.5,  cardPadV: 14, secHeadGap: 31, heroH: 162, outerGap: 10 }
    ];
    let chosen = presets[presets.length - 1];
    let measured = measureRoleDetailHeight(ctx, role, W, chosen);
    const candidatePresets = isCompact ? presets.slice(3) : presets;
    for (const p of candidatePresets) {
      const m = measureRoleDetailHeight(ctx, role, W, p);
      if (m.total <= H + 2) {
        chosen = p;
        measured = m;
        break;
      }
    }

    const footerY = H - padY - FOOTER_H;
    const spanH = footerY - padY;
    const dCount = (role.duties || []).length;
    const rCount = (role.requirements || []).length;
    let finalHeroH = chosen.heroH;
    let baseBlocksH = 44 + finalHeroH + measured.dutiesBoxH + measured.reqsBoxH;
    let availAfterBase = spanH - (baseBlocksH + chosen.outerGap * 4);

    if (!isCompact && availAfterBase >= 220) {
      finalHeroH += 18;
      baseBlocksH += 18;
      availAfterBase -= 18;
    }

    let showSpotlightGrid = false;
    let gridH = 0;
    let showTipStrip = false;
    let tipH = 0;
    let numGaps = 4;

    if (!isCompact && availAfterBase >= 230 && state.brand.location) {
      showSpotlightGrid = true;
      gridH = Math.min(252, Math.max(112, Math.floor((availAfterBase - 62) * 0.86)));
      showTipStrip = true;
      tipH = 48;
      numGaps = 6;
    } else if (!isCompact && availAfterBase >= 136) {
      showSpotlightGrid = true;
      gridH = Math.min(168, Math.max(98, Math.floor(availAfterBase * 0.76)));
      numGaps = 5;
    } else if (availAfterBase >= 52 && state.brand.location) {
      showTipStrip = true;
      tipH = 48;
      numGaps = 5;
    }

    const extraH = gridH + tipH;
    const rawSlack = Math.max(0, spanH - (baseBlocksH + extraH + chosen.outerGap * numGaps));
    const totalItemIntervals = Math.max(0, dCount - 1) + Math.max(0, rCount - 1);
    // Keep outer card top/bottom padding tight when multi-item (max +6px) and put slack into relaxed inter-item line breathing!
    const padCap = totalItemIntervals > 0 ? 6 : 16;
    const padAdd = Math.min(padCap, (rawSlack * (totalItemIntervals > 0 ? 0.16 : 0.48)) / 4);
    const remInnerSlack = Math.max(0, rawSlack * 0.68 - padAdd * 4);
    const itemGapAdd = totalItemIntervals > 0 ? Math.min(15, remInnerSlack / totalItemIntervals) : 0;

    const finalCardPadV = chosen.cardPadV + padAdd;
    const finalItemGap = chosen.itemGap + itemGapAdd;
    const finalDutiesBoxH = measured.dutiesBaseNoGap + Math.max(0, dCount - 1) * finalItemGap + finalCardPadV * 2;
    const finalReqsBoxH = measured.reqsBaseNoGap + Math.max(0, rCount - 1) * finalItemGap + finalCardPadV * 2;

    const usedBlocksH = 44 + finalHeroH + finalDutiesBoxH + finalReqsBoxH + extraH;
    const finalOuterGap = Math.max(chosen.outerGap, (spanH - usedBlocksH) / numGaps);

    const roleTopBadge = (camp.roles || []).length <= 1
      ? (fullMode ? '社会招聘' : '实习生招募')
      : `${fullMode ? '社招' : '实习'} · ${String(roleIdx + 1).padStart(2, '0')}`;

    let y = padY;
    y += drawTopBrandBar(ctx, padX, y, W, roleTopBadge, st.primary, st.softBorder, st) + finalOuterGap;

    // Styled Role Hero Card (图3/图5 vertical bar + mono vector pills + Pro 3D vs 图4 Emoji pills + Playful 3D)
    drawHeroCardSurface(ctx, padX, y, W - padX * 2, finalHeroH, st);
    const hx = padX + 26;
    const heroContentH = (role.tags || []).length > 2 ? 132 : 102;
    let hy = y + Math.max(17, Math.floor((finalHeroH - heroContentH) / 2));

    let kickX = hx;
    if (st.kickerBar) {
      roundRectPath(ctx, kickX, hy + 2, 3.5, 16, 1.8);
      ctx.fillStyle = st.primary;
      ctx.fill();
      kickX += 10;
    }
    ctx.font = `600 15px ${FONT_SANS}`;
    ctx.fillStyle = st.heroKicker;
    ctx.textBaseline = 'top';
    ctx.fillText(`${clean(state.brand.orgName)} · ${clean(role.dept)}`, kickX, hy);

    hy += 26;
    drawAutoFitSingleLine(ctx, clean(role.title), hx, hy, W - padX * 2 - 236, 36, 24, 600, st.heroTitle);

    hy += 49;
    const tags = (role.tags || []).slice(0, 4);
    let tx = hx;
    tags.slice(0, 2).forEach(t => {
      const p = drawStyledTagPill(ctx, tx, hy, t, 12.8, st, 11, 4, 280);
      tx += p.width + 8;
    });
    if (tags.length > 2) {
      hy += 32;
      tx = hx;
      tags.slice(2, 4).forEach(t => {
        const p = drawStyledTagPill(ctx, tx, hy, t, 12.8, st, 11, 4, 280);
        tx += p.width + 8;
      });
    }

    const rIconKey = resolveRoleIllustrationKey(role, styleKey);
    drawContainedImage(ctx, imgCache[rIconKey], W - padX - 208, y + 8, 190, finalHeroH - 16);
    y += finalHeroH + finalOuterGap;

    const textMaxW = W - padX * 2 - 48 - 34;
    const secHeadGap = chosen.secHeadGap || 34;
    function drawSection(secTitle, secSub, emojiIcon, monoKind, list, boxH, numbered) {
      decorateContentCard(ctx, padX, y, W - padX * 2, boxH, st);
      let cy = y + finalCardPadV;
      const sx = padX + 24;

      if (st.useMonoIcons) {
        drawMonoVectorIcon(ctx, monoKind, sx + 12, cy + 14.5, 21, st.primary);
        ctx.font = `700 19.5px ${FONT_SANS}`;
        ctx.fillStyle = '#0F172A';
        ctx.textBaseline = 'middle';
        ctx.fillText(secTitle, sx + 32, cy + 14.5);
        ctx.font = `700 11.5px ${FONT_ROUND}`;
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(secSub, sx + 120, cy + 15.5);
      } else {
        roundRectPath(ctx, sx, cy, 28, 28, 8);
        ctx.fillStyle = st.softBg; ctx.fill();
        ctx.font = `15px ${FONT_SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(emojiIcon, sx + 14, cy + 14.5); ctx.textAlign = 'left';

        ctx.font = `600 19.5px ${FONT_SANS}`; ctx.fillStyle = '#18181B';
        ctx.fillText(secTitle, sx + 37, cy + 14.5);
        ctx.font = `700 11.5px ${FONT_ROUND}`; ctx.fillStyle = st.primary + 'BF';
        ctx.fillText(secSub, sx + 126, cy + 15.5);
      }

      cy += secHeadGap;
      list.forEach((it, idx) => {
        const bCenterY = cy + chosen.lineH * 0.48;
        if (!numbered && st.checkReqs) {
          // 图3 / 图5 Clean Minimalist Vector Checkmark ✓
          drawMonoVectorIcon(ctx, 'check', sx + 10, bCenterY + 0.5, 14.5, st.primary);
        } else {
          if (st.badgeSquare) {
            roundRectPath(ctx, sx, bCenterY - 11, 22, 22, 5.5);
          } else {
            ctx.beginPath();
            ctx.arc(sx + 11, bCenterY, 11, 0, Math.PI * 2);
          }
          ctx.fillStyle = numbered ? st.primary : st.softBg;
          ctx.fill();
          ctx.font = `${numbered ? '700 12px ' + FONT_ROUND : '700 13px ' + FONT_SANS}`;
          ctx.fillStyle = numbered ? '#FFFFFF' : st.primary;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(numbered ? String(idx + 1) : (it.highlight ? '🔥' : '✦'), sx + 11, bCenterY + 0.5);
          ctx.textAlign = 'left';
        }

        const leadCol = (!numbered && !st.checkReqs && it.highlight) ? st.primary : '#0F172A';
        const h = drawWrappedRichText(
          ctx, sx + 33, cy + 1, textMaxW,
          clean(it.lead), clean(it.body), chosen.fSize, chosen.lineH,
          leadCol, '#334155', false
        );
        cy += Math.max(h, 22) + finalItemGap;
      });
      y += boxH + finalOuterGap;
    }

    drawSection('工作职责', st.dutiesEn, '🎯', 'briefcase', role.duties || [], finalDutiesBoxH, true);
    drawSection('任职资格', st.reqsEn, '🌟', 'verified', role.requirements || [], finalReqsBoxH, false);

    if (showSpotlightGrid) {
      const colGap = 14;
      const colW = (W - padX * 2 - colGap) / 2;
      decorateContentCard(ctx, padX, y, colW, gridH, st);
      decorateContentCard(ctx, padX + colW + colGap, y, colW, gridH, st);

      const padTop = Math.max(16, Math.floor((gridH - 68) / 2));
      ctx.font = `600 14.8px ${FONT_SANS}`;
      ctx.fillStyle = st.useMonoIcons ? '#0F172A' : st.primary;
      ctx.textBaseline = 'top';
      if (st.useMonoIcons) {
        drawMonoVectorIcon(ctx, 'spark', padX + 27, y + padTop + 8.5, 14, st.primary);
        ctx.fillText('岗位核心看点', padX + 40, y + padTop);
      } else {
        ctx.fillText('🎯 岗位核心看点', padX + 20, y + padTop);
      }
      drawWrappedRichText(
        ctx, padX + 20, y + padTop + 25, colW - 36, '',
        clean(role.summary || distillRoleOverviewSummary(role)),
        13.6, 21, '#18181B', '#475569', false
      );

      const rx2 = padX + colW + colGap + 20;
      ctx.font = `600 14.8px ${FONT_SANS}`;
      ctx.fillStyle = st.useMonoIcons ? '#0F172A' : st.primary;
      if (st.useMonoIcons) {
        drawMonoVectorIcon(ctx, 'verified', rx2 + 7, y + padTop + 8.5, 14, st.primary);
        ctx.fillText('团队与平台优势', rx2 + 20, y + padTop);
      } else {
        ctx.fillText('🌟 团队与平台优势', rx2, y + padTop);
      }
      const rightTxt = fullMode
        ? '深耕亿级全球化产品与前沿 AI 赛道 · 多元开放团队氛围，广阔职业发展空间'
        : '深入亿级海外产品一线实战 · 资深导师带教指导，沉淀高含金量项目经验';
      drawWrappedRichText(ctx, rx2, y + padTop + 25, colW - 36, '', rightTxt, 13.6, 21, '#18181B', '#475569', false);
      y += gridH + finalOuterGap;
    }

    if (showTipStrip) {
      fillCard(ctx, padX, y, W - padX * 2, tipH, 15, 'rgba(255,255,255,0.95)', st.softBorder, null);
      ctx.font = `600 13.8px ${FONT_SANS}`;
      ctx.fillStyle = st.primary;
      ctx.textBaseline = 'middle';
      ctx.fillText(st.useMonoIcons ? '办公地点：' : '📍 办公地点：', padX + 20, y + tipH / 2 + 0.5);
      ctx.font = `400 13.8px ${FONT_SANS}`;
      ctx.fillStyle = '#3F3F46';
      const tipChannelGuide = camp.applyMode === 'portal_qr'
        ? '欢迎扫描下方二维码前往招聘官网查看详情并投递'
        : '欢迎按下方格式发送简历至招聘邮箱投递';
      ctx.fillText(`Base ${clean(state.brand.location)} ｜ ${tipChannelGuide}`, padX + (st.useMonoIcons ? 94 : 108), y + tipH / 2 + 0.5, W - padX * 2 - 126);
      y += tipH + finalOuterGap;
    }

    const detailNote = camp.applyMode === 'portal_qr'
      ? (camp.footerNote || '支持微信长按识别或手机扫码，前往招聘官网查看详情并投递简历')
      : (fullMode
        ? `邮件及简历命名：${clean(role.title)} + 姓名 + 工作年限（请附 PDF 简历）`
        : `邮件及简历命名：${clean(role.title)} + 姓名 + 学校 + 可实习时长 + 每周出勤天数`);

    drawDarkFooter(
      ctx, padX, footerY, W - padX * 2,
      st.primary, st.secondary, '欢迎投递', '期待加入 ✨',
      detailNote, undefined, st, role
    );
  }

  // 1C. Complete Zero-Truncation WeChat Group Long Poster (Styled + Every Role's Full Duties & Requirements!)
  function renderWeChatLongRecruitment(ctx, W, H) {
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const styleKey = resolvePosterStyle(null);
    const overviewPalKey = camp.globalTheme || (camp.roles && camp.roles[0] && camp.roles[0].theme) || (fullMode ? 'royal' : 'indigo');
    const overviewPal = PALETTES[overviewPalKey] || PALETTES.royal;
    const st = getStyleTokens(styleKey, overviewPal);
    const padX = 38;
    const cardW = W - padX * 2;
    drawPosterBackground(ctx, W, H, st.bgTop, st.bgBottom, st.glow1, st);

    let y = 30;
    y += drawTopBrandBar(ctx, padX, y, W, fullMode ? '社招全岗位长图' : '全岗位完整长图', st.primary, st.softBorder, st) + 14;

    drawHeroCardSurface(ctx, padX, y, cardW, 190, st);
    drawAutoFitSingleLine(ctx, clean(camp.headlineLine1), padX + 26, y + 22, cardW - 235, 35, 25, 600, st.heroTitle);

    const g = ctx.createLinearGradient(padX + 26, 0, padX + 460, 0);
    g.addColorStop(0, st.heroSubStops[0]); g.addColorStop(1, st.heroSubStops[1]);
    drawAutoFitSingleLine(ctx, clean(camp.headlineLine2), padX + 26, y + 68, cardW - 235, 31, 22, 600, g);

    ctx.font = `600 13.8px ${FONT_SANS}`;
    ctx.fillStyle = st.heroLoc;
    ctx.textBaseline = 'top';
    const applyShortTip = camp.applyMode === 'portal_qr'
      ? (st.useMonoIcons ? '投递通道：滑至底部扫描二维码前往官网投递' : '🌐 投递通道：滑至底部长按识别二维码前往官网投递')
      : ((st.useMonoIcons ? '简历投递邮箱：' : '📩 简历投递邮箱：') + clean(camp.applyEmail || 'talent@novaglobal-example.com'));
    const baseInfo = (state.brand.location ? (st.useMonoIcons ? 'Base：' : '📍 Base：') + clean(state.brand.location) + '  ｜  ' : '') + applyShortTip;
    ctx.fillText(baseInfo, padX + 26, y + 118, cardW - 230);

    let htx = padX + 26;
    (camp.heroTags || []).slice(0, 3).forEach(t => {
      const p = drawStyledTagPill(ctx, htx, y + 148, clean(t), 12, st, 9, 3);
      htx += p.width + 8;
    });
    const ovIconKey = resolveOverviewIllustrationKey(camp, styleKey);
    drawContainedImage(ctx, imgCache[ovIconKey], W - padX - 206, y + 14, 186, 162);
    y += 210;

    const fSize = 14.8, lineH = 23.5, itemGap = 10.5;
    const innerMaxW = cardW - 48 - 30;

    (camp.roles || []).forEach((r, idx) => {
      const pal = PALETTES[r.theme] || overviewPal;
      const roleSt = getStyleTokens(styleKey, pal);
      const cardH = measureWeChatLongRoleCard(ctx, r, cardW);
      decorateContentCard(ctx, padX, y, cardW, cardH, roleSt);

      const cx = padX + 24;
      let cy = y + 22;

      roundRectPath(ctx, cx, cy, 38, 38, roleSt.badgeSquare ? 8.5 : 11);
      ctx.fillStyle = roleSt.primary; ctx.fill();
      ctx.font = `800 17px ${FONT_ROUND}`; ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1).padStart(2, '0'), cx + 19, cy + 19.5);
      ctx.textAlign = 'left';

      const hdrRight = W - padX - 118;
      const tFit = drawAutoFitSingleLine(ctx, clean(r.title), cx + 50, cy + 5, hdrRight - (cx + 50) - 135, 24, 18, 600, '#0F172A');
      const deptAvailW = Math.max(145, hdrRight - (cx + 60 + tFit.width));
      drawPill(ctx, cx + 60 + tFit.width, cy + 6, clean(r.dept), 12.2, roleSt.primary, roleSt.softBg, roleSt.softBorder, 9.5, 3, 600, deptAvailW);

      const rIconKey = resolveRoleIllustrationKey(r, styleKey);
      drawContainedImage(ctx, imgCache[rIconKey], W - padX - 108, y + 16, 86, 78);

      cy += 51;
      let pillX = cx;
      (r.tags || []).slice(0, 4).forEach(tg => {
        const cleanTg = roleSt.useMonoIcons ? stripLeadingEmoji(clean(tg)) : clean(tg);
        ctx.font = `600 11.8px ${FONT_SANS}`;
        if (pillX + ctx.measureText(cleanTg).width + (roleSt.useMonoIcons ? 40 : 22) <= W - padX - 105) {
          const p = drawStyledTagPill(ctx, pillX, cy, tg, 11.8, roleSt, 9.5, 3.4);
          pillX += p.width + 6;
        }
      });

      cy += 46;

      if (roleSt.useMonoIcons) {
        drawMonoVectorIcon(ctx, 'briefcase', cx + 9, cy + 9, 16, roleSt.primary);
        ctx.font = `700 16px ${FONT_SANS}`;
        ctx.fillStyle = '#0F172A';
        ctx.textBaseline = 'top';
        ctx.fillText('工作职责', cx + 24, cy);
      } else {
        ctx.font = `600 16px ${FONT_SANS}`;
        ctx.fillStyle = roleSt.primary;
        ctx.textBaseline = 'top';
        ctx.fillText('🎯 工作职责', cx, cy);
      }
      cy += 30;

      (r.duties || []).forEach((d, dIdx) => {
        if (roleSt.badgeSquare) {
          roundRectPath(ctx, cx + 0.5, cy + 2, 19, 19, 4.5);
        } else {
          ctx.beginPath();
          ctx.arc(cx + 10, cy + 11.5, 9.5, 0, Math.PI * 2);
        }
        ctx.fillStyle = roleSt.primary; ctx.fill();
        ctx.font = `700 11px ${FONT_ROUND}`; ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(dIdx + 1), cx + 10, cy + 12);
        ctx.textAlign = 'left';

        const bh = drawWrappedRichText(ctx, cx + 28, cy, innerMaxW, clean(d.lead), clean(d.body), fSize, lineH, '#0F172A', '#334155', false);
        cy += Math.max(bh, 23) + (dIdx < r.duties.length - 1 ? itemGap : 0);
      });

      cy += 16;
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(cx, cy, cardW - 48, 1.2);
      cy += 17;

      if (roleSt.useMonoIcons) {
        drawMonoVectorIcon(ctx, 'verified', cx + 9, cy + 9, 16, roleSt.primary);
        ctx.font = `700 16px ${FONT_SANS}`;
        ctx.fillStyle = '#0F172A';
        ctx.textBaseline = 'top';
        ctx.fillText('任职资格', cx + 24, cy);
      } else {
        ctx.font = `600 16px ${FONT_SANS}`;
        ctx.fillStyle = '#18181B';
        ctx.textBaseline = 'top';
        ctx.fillText('🌟 任职资格', cx, cy);
      }
      cy += 30;

      (r.requirements || []).forEach((q, qIdx) => {
        if (roleSt.checkReqs) {
          drawMonoVectorIcon(ctx, 'check', cx + 10, cy + 11.5, 13.5, roleSt.primary);
        } else {
          ctx.beginPath();
          ctx.arc(cx + 10, cy + 11.5, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = roleSt.softBg; ctx.fill();
          ctx.font = `700 12px ${FONT_SANS}`; ctx.fillStyle = roleSt.primary;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(q.highlight ? '🔥' : '✦', cx + 10, cy + 12);
          ctx.textAlign = 'left';
        }

        const leadCol = (!roleSt.checkReqs && q.highlight) ? roleSt.primary : '#0F172A';
        const bh = drawWrappedRichText(ctx, cx + 28, cy, innerMaxW, clean(q.lead), clean(q.body), fSize, lineH, leadCol, '#334155', false);
        cy += Math.max(bh, 23) + (qIdx < r.requirements.length - 1 ? itemGap : 0);
      });

      y += cardH + 18;
    });

    const singleRoleCtx = (camp.roles || []).length === 1 ? camp.roles[0] : null;
    drawDarkFooter(ctx, padX, H - FOOTER_H - 32, cardW, st.primary, st.secondary, '欢迎投递', '期待加入 ✨', undefined, undefined, st, singleRoleCtx);
  }

  // 2. Product Launch / Event Poster (Dynamic card sizing across all ratios)
  function renderLaunchPoster(ctx, W, H) {
    const d = state.launch;
    const pal = PALETTES[d.theme] || PALETTES.berry;
    const padX = 44, padY = 30;
    drawPosterBackground(ctx, W, H, pal.bgTop, pal.bgBottom, pal.accent);

    let y = padY;
    y += drawTopBrandBar(ctx, padX, y, W, 'NEW LAUNCH', pal.accent, pal.pillBorder) + 14;

    const heroH = 248;
    fillCard(ctx, padX, y, W - padX * 2, heroH, 28, '#FFFFFF', pal.pillBorder, pal.accent + '18', 20, 8);
    const hx = padX + 30;
    ctx.font = `700 13px ${FONT_ROUND}`; ctx.fillStyle = pal.accent; ctx.textBaseline = 'top';
    ctx.fillText(clean(d.kicker), hx, y + 24);
    drawAutoFitSingleLine(ctx, clean(d.titleLine1), hx, y + 50, W - padX * 2 - 265, 40, 26, 600, '#111827');

    const g = ctx.createLinearGradient(hx, 0, hx + 440, 0);
    g.addColorStop(0, pal.accent); g.addColorStop(1, pal.secondary);
    drawAutoFitSingleLine(ctx, clean(d.titleLine2), hx, y + 100, W - padX * 2 - 265, 36, 24, 600, g);

    drawWrappedRichText(ctx, hx, y + 150, W - padX * 2 - 265, '', clean(d.subtitle), 15.5, 23, '#52525B', '#52525B', false);

    let tx = hx;
    (d.tags || []).slice(0, 3).forEach(t => {
      const p = drawPill(ctx, tx, y + 204, clean(t), 12.5, pal.accent, pal.pillBg, pal.pillBorder, 10, 4);
      tx += p.width + 8;
    });
    drawContainedImage(ctx, imgCache[d.icon || 'icon_fandom'], W - padX - 230, y + 20, 204, 204);
    y += heroH + 16;

    const items = d.highlights || [];
    const availH = H - padY - 132 - y;
    const gap = 14;
    const cardH = Math.min(170, Math.floor((availH - gap * Math.max(items.length - 1, 0)) / Math.max(items.length, 1)));

    items.forEach(hl => {
      fillCard(ctx, padX, y, W - padX * 2, cardH, 22, '#FFFFFF', pal.pillBorder, 'rgba(0,0,0,0.035)', 10, 4);
      drawPill(ctx, padX + 26, y + 18, clean(hl.badge), 12.5, '#FFFFFF', pal.accent, null, 11, 3.5, 700);
      drawAutoFitSingleLine(ctx, clean(hl.title), padX + 26, y + 54, W - padX * 2 - 52, 22, 17, 600, '#18181B');
      drawWrappedRichText(ctx, padX + 26, y + 88, W - padX * 2 - 52, '', clean(hl.desc), 15, 22, '#52525B', '#52525B', false);
      y += cardH + gap;
    });

    const prevL = state.brand.contactLabel, prevV = state.brand.contactValue;
    state.brand.contactLabel = d.ctaLabel; state.brand.contactValue = d.ctaValue;
    drawDarkFooter(ctx, padX, H - padY - 118, W - padX * 2, pal.accent, pal.secondary, '立即参与', '解锁体验 →', d.ctaNote, '全新上线 · 欢迎体验');
    state.brand.contactLabel = prevL; state.brand.contactValue = prevV;
  }

  // 3. Milestone / Battle Report Poster
  function renderMilestonePoster(ctx, W, H) {
    const d = state.milestone;
    const pal = PALETTES[d.theme] || PALETTES.indigo;
    const padX = 44, padY = 30;
    drawPosterBackground(ctx, W, H, pal.bgTop, pal.bgBottom, pal.accent);

    let y = padY;
    y += drawTopBrandBar(ctx, padX, y, W, 'REPORT', pal.accent, pal.pillBorder) + 14;

    fillCard(ctx, padX, y, W - padX * 2, 224, 28, '#FFFFFF', pal.pillBorder, pal.accent + '18', 20, 8);
    const hx = padX + 30;
    ctx.font = `700 13px ${FONT_ROUND}`; ctx.fillStyle = pal.accent; ctx.textBaseline = 'top';
    ctx.fillText(clean(d.kicker), hx, y + 24);
    drawAutoFitSingleLine(ctx, clean(d.titleLine1), hx, y + 50, W - padX * 2 - 255, 40, 26, 600, '#111827');
    drawAutoFitSingleLine(ctx, clean(d.titleLine2), hx, y + 100, W - padX * 2 - 255, 36, 24, 600, pal.accent);
    drawWrappedRichText(ctx, hx, y + 154, W - padX * 2 - 255, '', clean(d.subtitle), 15.5, 23, '#52525B', '#52525B', false);
    drawContainedImage(ctx, imgCache[d.icon || 'icon_monetization'], W - padX - 220, y + 18, 190, 188);
    y += 242;

    const metrics = (d.metrics || []).slice(0, 3);
    if (metrics.length) {
      const mGap = 16;
      const mw = (W - padX * 2 - mGap * (metrics.length - 1)) / metrics.length;
      metrics.forEach((m, i) => {
        const mx = padX + i * (mw + mGap);
        fillCard(ctx, mx, y, mw, 152, 22, '#FFFFFF', pal.pillBorder, pal.accent + '12', 12, 4);
        ctx.font = `800 42px ${FONT_ROUND}`; ctx.fillStyle = pal.accent;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(clean(m.value), mx + mw / 2, y + 62, mw - 20);
        ctx.font = `600 15.5px ${FONT_SANS}`; ctx.fillStyle = '#3F3F46';
        ctx.fillText(clean(m.label), mx + mw / 2, y + 114, mw - 20);
        ctx.textAlign = 'left';
      });
      y += 170;
    }

    const items = d.highlights || [];
    const availH = H - padY - 132 - y;
    const gap = 14;
    const cardH = Math.min(168, Math.floor((availH - gap * Math.max(items.length - 1, 0)) / Math.max(items.length, 1)));

    items.forEach(hl => {
      fillCard(ctx, padX, y, W - padX * 2, cardH, 22, '#FFFFFF', '#E4E4E7', 'rgba(0,0,0,0.03)', 10, 4);
      drawPill(ctx, padX + 26, y + 18, clean(hl.badge), 12.5, pal.accent, pal.pillBg, pal.pillBorder, 11, 3.5, 700);
      drawAutoFitSingleLine(ctx, clean(hl.title), padX + 26, y + 54, W - padX * 2 - 52, 22, 17, 600, '#18181B');
      drawWrappedRichText(ctx, padX + 26, y + 88, W - padX * 2 - 52, '', clean(hl.desc), 15, 22, '#52525B', '#52525B', false);
      y += cardH + gap;
    });

    const prevL = state.brand.contactLabel, prevV = state.brand.contactValue;
    state.brand.contactLabel = d.ctaLabel; state.brand.contactValue = d.ctaValue;
    drawDarkFooter(ctx, padX, H - padY - 118, W - padX * 2, pal.accent, pal.secondary, '荣耀同行', '共创未来 ✨', d.ctaNote, '核心战绩速递');
    state.brand.contactLabel = prevL; state.brand.contactValue = prevV;
  }

  // 4. Community Notice / Knowledge Card Poster
  function renderNoticePoster(ctx, W, H) {
    const d = state.notice;
    const pal = PALETTES[d.theme] || PALETTES.violet;
    const padX = 44, padY = 30;
    drawPosterBackground(ctx, W, H, pal.bgTop, pal.bgBottom, pal.accent);

    let y = padY;
    y += drawTopBrandBar(ctx, padX, y, W, 'GUIDE', pal.accent, pal.pillBorder) + 14;

    fillCard(ctx, padX, y, W - padX * 2, 214, 26, '#FFFFFF', pal.pillBorder, pal.accent + '15', 18, 6);
    const hx = padX + 28;
    ctx.font = `700 12.5px ${FONT_ROUND}`; ctx.fillStyle = pal.accent; ctx.textBaseline = 'top';
    ctx.fillText(clean(d.kicker), hx, y + 22);
    drawAutoFitSingleLine(ctx, clean(d.titleLine1), hx, y + 46, W - padX * 2 - 250, 38, 25, 600, '#111827');
    drawAutoFitSingleLine(ctx, clean(d.titleLine2), hx, y + 94, W - padX * 2 - 250, 34, 23, 600, pal.accent);
    drawWrappedRichText(ctx, hx, y + 142, W - padX * 2 - 250, '', clean(d.subtitle), 15, 22, '#52525B', '#52525B', false);
    drawContainedImage(ctx, imgCache[d.icon || 'hero_cluster'], W - padX - 216, y + 16, 190, 182);
    y += 230;

    const items = d.items || [];
    const availH = H - padY - 132 - y;
    const gap = 12;
    const cardH = Math.min(148, Math.floor((availH - gap * Math.max(items.length - 1, 0)) / Math.max(items.length, 1)));

    items.forEach(it => {
      fillCard(ctx, padX, y, W - padX * 2, cardH, 20, '#FFFFFF', '#E4E4E7', 'rgba(0,0,0,0.03)', 8, 3);
      drawAutoFitSingleLine(ctx, clean(it.title), padX + 26, y + 18, W - padX * 2 - 52, 20, 16, 600, pal.accent);
      drawWrappedRichText(ctx, padX + 26, y + 50, W - padX * 2 - 52, '', clean(it.desc), 14.8, 22, '#3F3F46', '#3F3F46', false);
      y += cardH + gap;
    });

    const prevL = state.brand.contactLabel, prevV = state.brand.contactValue;
    state.brand.contactLabel = d.ctaLabel; state.brand.contactValue = d.ctaValue;
    drawDarkFooter(ctx, padX, H - padY - 118, W - padX * 2, pal.accent, pal.secondary, '收藏干货', '欢迎转发 ⭐', d.ctaNote, '官方干货 · 建议收藏');
    state.brand.contactLabel = prevL; state.brand.contactValue = prevV;
  }

  // ==========================================================================
  // 100% Dynamic Multi-Channel Copywriting & HR Kit Generator
  // ==========================================================================
  function generateAllChannelCopy() {
    const b = state.brand;
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const useQr = camp.applyMode === 'portal_qr';
    const org = clean(b.orgName || '星海科技');
    const loc = clean(b.location || '');
    const email = clean(camp.applyEmail || 'talent@novaglobal-example.com');
    const portalUrl = extractCleanUrl(camp.applyUrl) || 'https://careers.example.com';

    const roles = camp.roles || [];
    const n = roles.length;

    const allCorpus = roles.map(r => [
      r.title, r.dept, r.summary,
      ...(r.duties || []).map(d => d.lead + d.body),
      ...(r.requirements || []).map(q => q.lead + q.body)
    ].join(' ')).join(' ');

    const tracks = [];
    const hashtags = fullMode
      ? [`#${org}`, '#互联网社招', '#大厂内推']
      : [`#${org}`, '#互联网大厂实习', '#日常实习'];
    if (/深圳/.test(loc)) hashtags.push(fullMode ? '#深圳看机会' : '#深圳实习');
    else if (/北京/.test(loc)) hashtags.push(fullMode ? '#北京看机会' : '#北京实习');
    if (/品牌/.test(org)) hashtags.unshift(fullMode ? '#品牌社招' : '#品牌实习');

    if (/商务|预装|oem|渠道|bd/i.test(allCorpus)) { tracks.push('海外商务'); hashtags.push('#海外商务', '#出海BD'); }
    if (/算法|深度学习|机器学习|ctr|cvr|推荐系统/i.test(allCorpus)) { tracks.push('算法'); hashtags.push(fullMode ? '#算法岗' : '#算法实习'); }
    if (/多模态|agent|大模型|llm|nlp|语音模型|(?:^|[^a-z])ai(?:[^a-z]|$)/i.test(allCorpus)) { tracks.push('AI/大模型'); hashtags.push(fullMode ? '#AI大模型' : '#AI实习'); }
    if (/研发|开发|工程|后端|前端|架构/i.test(allCorpus)) { tracks.push('研发'); hashtags.push(fullMode ? '#研发社招' : '#研发实习'); }
    if (/产品/.test(allCorpus)) { tracks.push('产品'); hashtags.push(fullMode ? '#产品经理' : '#产品实习'); }
    if (/运营|社媒|增长|变现|商业化/.test(allCorpus)) { tracks.push('运营'); hashtags.push(fullMode ? '#出海运营' : '#运营实习'); }
    if (/海外|日本|国际化/.test(allCorpus)) hashtags.push('#出海业务');
    if (/日语|n1|n2/i.test(allCorpus)) { tracks.push('日语'); hashtags.push(fullMode ? '#日语工作' : '#日语实习'); }
    if (!fullMode && /追星|推し|担当|饭圈/.test(allCorpus)) { tracks.push('追星文化'); hashtags.push('#神仙实习'); }

    const shortTrackLabel = tracks.slice(0, 2).join('/') || '核心业务';
    const audienceLabel = tracks.slice(0, 3).join(' / ') || '相关领域';
    const cityShort = /深圳/.test(loc) ? '深圳' : (/北京/.test(loc) ? '北京' : (/上海/.test(loc) ? '上海' : ''));
    const baseTag = cityShort ? `Base${cityShort}` : '热招中';
    const r0Short = clean(roles[0]?.title || '核心岗').replace(/实习生$/, '');
    const r1Short = roles[1] ? clean(roles[1].title).replace(/实习生$/, '') : '';
    const pairPreview = r1Short ? `${r0Short}/${r1Short}` : r0Short;

    const xhsTitles = fullMode
      ? [
        `${org}社招！${baseTag}${n === 1 ? r0Short : n + '大岗'}🔥`.slice(0, 20),
        `${cityShort}${org}热招✨${shortTrackLabel}正职`.slice(0, 20),
        `${org}招聘！${r0Short}开放投递`.slice(0, 20),
        `${org}全球化业务热招｜期待加入🚀`.slice(0, 20),
        `${baseTag}｜${org}${n === 1 ? '正式岗热招' : n + '大社招岗'}`.slice(0, 20)
      ]
      : [
        `${org}招实习生！${baseTag}${n}大岗✨`.slice(0, 20),
        `${cityShort}${org}热招🔥${shortTrackLabel}实习`.slice(0, 20),
        `${org}实习生招募！${pairPreview}`.slice(0, 20),
        `${org}实习岗位开放投递｜期待加入🚀`.slice(0, 20),
        `${baseTag}｜${org}${n}大核心实习岗`.slice(0, 20)
      ];

    const getDutyBrief = r => clean(r.summary || distillRoleOverviewSummary(r));
    const getReqBrief = r => clean(distillRoleReqSummary(r));

    const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
    const tagLineStr = Array.from(new Set(hashtags)).slice(0, 9).join(' ');

    // Dynamic delivery CTA block for Xiaohongshu / WeChat / Moments (Official Portal QR vs HR Mailbox)
    const xhsApplyBlock = useQr
      ? `📱 官网投递方式：保存或扫描图末二维码，前往招聘官网查看详情并投递简历（也可查看置顶评论指引）`
      : (fullMode
        ? `📮 简历投递邮箱：${email}\n📌 邮件&简历命名：应聘岗位-姓名-工作年限（请附 PDF 简历）`
        : `📮 简历投递邮箱：${email}\n📌 邮件&简历命名：应聘岗位-姓名-学校-可实习时长-每周出勤天数`);

    let xhsBody = '';
    if (fullMode) {
      if (ui.xhsTone === 'friendly') {
        const roleBlock = roles.map((r, i) => {
          const tg = (r.tags || []).slice(0, 3).map(clean).join(' · ');
          return `${emojis[i] || '🔹'} ${clean(r.title)}（${clean(r.dept)}）\n• 核心方向：${getDutyBrief(r)}\n• 岗位要求：${getReqBrief(r)}${tg ? '\n• 岗位亮点：' + tg : ''}`;
        }).join('\n\n');
        xhsBody = `${org}社会招聘岗位正在热招中！🙌\n欢迎关注全球化与前沿业务机会的伙伴投递简历✨\n\n${loc ? '📍 办公地点：' + loc + '\n' : ''}🌏 亿级海外产品与全球化业务舞台，多元开放的团队文化与广阔成长空间！\n\n👇 热招岗位速览（详细职责与要求见配图）：\n\n${roleBlock}\n\n——————\n${xhsApplyBlock}\n\n欢迎 ${audienceLabel} 方向的优秀伙伴投递或转发分享～💌\n\n${tagLineStr}`;
      } else if (ui.xhsTone === 'viral') {
        const roleLines = roles.map(r => `🔥【${clean(r.title)}｜${clean(r.dept)}】\n做：${getDutyBrief(r)}\n招：${getReqBrief(r)}`).join('\n\n');
        xhsBody = `近期在看核心出海与全球化机会的朋友看过来！！🙌✨\n${org}正式岗位持续招募中，业务高速增长、成长空间广阔！\n\n${loc ? '🏢 坐标：' + loc + '\n\n' : ''}✨ 热招正职一览（完整JD见配图👉）：\n\n${roleLines}\n\n——————\n${xhsApplyBlock}\n\n欢迎转发给身边 ${audienceLabel} 领域正在看机会的朋友🚀\n\n${tagLineStr}`;
      } else {
        const roleLines = roles.map((r, i) => `• 0${i + 1} ${clean(r.title)}（${clean(r.dept)}）：${getDutyBrief(r)}`).join('\n');
        xhsBody = `【${org} · 社会招聘热招】\n${loc ? '📍 地点：' + loc + '\n' : ''}\n🔥 开放岗位（详细JD见配图）：\n${roleLines}\n\n${xhsApplyBlock}\n\n全球化核心业务平台，欢迎在线投递简历，期待你的加入！🙌\n\n${tagLineStr}`;
      }
    } else {
      if (ui.xhsTone === 'friendly') {
        const roleBlock = roles.map((r, i) => {
          const tg = (r.tags || []).slice(0, 3).map(clean).join(' · ');
          return `${emojis[i] || '🔹'} ${clean(r.title)}（${clean(r.dept)}）\n• 方向：${getDutyBrief(r)}\n• 要求：${getReqBrief(r)}${tg ? '\n• 亮点：' + tg : ''}`;
        }).join('\n\n');
        xhsBody = `${org}实习生招募开启啦！🙌\n想积累全球化产品与核心业务实战经验的同学欢迎投递✨\n\n${loc ? '📍 办公地点：' + loc + '\n' : ''}🚀 深入核心业务场景实战历练，资深导师带教指导，收获满满成长！\n\n👇 本次开放 ${n} 大岗位（详细JD见配图）：\n\n${roleBlock}\n\n——————\n${xhsApplyBlock}\n\n欢迎感兴趣的同学投递简历，也欢迎转发给身边 ${audienceLabel} 方向的小伙伴～💌\n\n${tagLineStr}`;
      } else if (ui.xhsTone === 'viral') {
        const roleLines = roles.map(r => `🔥【${clean(r.title)}｜${clean(r.dept)}】\n做：${getDutyBrief(r)}\n招：${getReqBrief(r)}`).join('\n\n');
        xhsBody = `找高含金量大厂核心实习的同学看过来！！🙌✨\n${org}实习生岗位开放投递，全球化视野 + 资深导师带教！\n\n${loc ? '🏢 坐标：' + loc + '\n\n' : ''}✨ 热招岗位速览（完整JD见配图👉）：\n\n${roleLines}\n\n——————\n${xhsApplyBlock}\n\n快转给你身边 ${audienceLabel} 方向的同学一起投递吧🚀\n\n${tagLineStr}`;
      } else {
        const roleLines = roles.map((r, i) => `• 0${i + 1} ${clean(r.title)}（${clean(r.dept)}）：${getDutyBrief(r)}`).join('\n');
        xhsBody = `【${org} · 实习生招募】\n${loc ? '📍 地点：' + loc + '\n' : ''}\n🔥 开放 ${n} 大实习岗位（详细JD见配图）：\n${roleLines}\n\n${xhsApplyBlock}\n\n核心业务实战历练、导师培养指导，欢迎投递简历！🙌\n\n${tagLineStr}`;
      }
    }

    const xhsPin = useQr
      ? `📌 官网投递指引：长按或扫描海报右下角二维码即可前往招聘官网投递，或电脑端访问：${portalUrl}\n${loc ? '📍 办公地点：' + loc + '\n' : ''}欢迎符合条件的候选人在线投递简历，期待加入～🙌`
      : (fullMode
        ? `📌 简历投递邮箱（长按复制）：${email}\n${loc ? '📍 办公地点：' + loc + '\n' : ''}邮件及简历请命名为【应聘岗位+姓名+工作年限】，欢迎投递～🙌`
        : `📌 简历投递邮箱（长按复制）：${email}\n${loc ? '📍 办公地点：' + loc + '\n' : ''}邮件及简历请命名为【应聘岗位+姓名+学校+可实习时长+每周出勤天数】，欢迎投递～🙌`);

    const shortList = roles.map((r, i) =>
      `${emojis[i] || (i + 1) + '.'} ${clean(r.title)}（${clean(r.dept)}）\n• 内容：${getDutyBrief(r)}\n• 要求：${getReqBrief(r)}`
    ).join('\n\n');

    const groupApplyFooter = useQr
      ? `🔗 官网投递链接：${portalUrl}\n📱 也可点开长图海报，扫描右下角二维码前往招聘官网投递！`
      : (fullMode
        ? `📩 简历投递邮箱：${email}\n📝 邮件命名：应聘岗位-姓名-工作年限（请附 PDF 简历）`
        : `📩 简历投递邮箱：${email}\n📝 邮件命名：应聘岗位-姓名-学校-可实习时长-每周出勤天数`);

    const wechatGroup = ui.groupMode === 'short'
      ? `【${org} · ${fullMode ? '社会招聘热招🔥' : '实习生招募🔥'}】\n${loc ? '📍 办公地点：' + loc + '\n' : ''}\n现开放以下${fullMode ? '正式社招岗位' : ` ${n} 个实习生岗位`}：\n\n${shortList}\n\n${groupApplyFooter}\n\n完整职责与任职要求见长图海报👆 欢迎感兴趣的${fullMode ? '朋友在线投递，也欢迎转发分享给身边伙伴' : '同学投递简历，也欢迎转发分享给身边小伙伴'}🙌`
      : `【${org} · ${fullMode ? '社会招聘岗位汇总' : '实习生招募岗位汇总'}】🌏\n${loc ? '🏢 办公地点：' + loc + '\n' : ''}\n${roles.map((r, i) => `🔹 岗位0${i + 1}：${clean(r.title)}（${clean(r.dept)}）\n   工作职责：\n${(r.duties || []).map((d, k) => `   ${k + 1}. ${clean(d.lead + d.body)}`).join('\n')}\n   任职要求：\n${(r.requirements || []).map(q => `   • ${clean(q.lead + q.body)}`).join('\n')}`).join('\n\n')}\n\n${groupApplyFooter}\n欢迎大家积极投递或转发分享，期待优秀伙伴加入！`;

    let moments = '';
    const roleNamesShort = roles.map(r => clean(r.title).replace(/实习生$/, '')).join(' / ');
    const momApplyLine = useQr
      ? `🔗 官网投递：${portalUrl}（或扫描海报二维码👇）`
      : `📩 投递邮箱：${email}（完整JD见海报👇）`;

    if (fullMode) {
      if (ui.momentsTone === 'direct') {
        moments = `🔥 ${org}${cityShort ? '（' + cityShort + '）' : ''}社招正式岗热招中！\n${loc ? '📍 坐标：' + loc + '\n' : ''}热招岗位：${roleNamesShort}\n欢迎 ${audienceLabel} 领域伙伴投递或转发分享✨\n${momApplyLine}`;
      } else if (ui.momentsTone === 'warm') {
        moments = `${org}持续招募全球化业务新伙伴🙌\n亿级海外产品舞台，开放包容、成长空间广阔！\n热招：${roleNamesShort}\n${loc ? '📍 ' + loc + '\n' : ''}${momApplyLine}`;
      } else {
        moments = `【${org} · 社会招聘】\n岗位：${roleNamesShort}\n${loc ? '地点：' + loc + '\n' : ''}${useQr ? '官网投递：' + portalUrl : '投递邮箱：' + email}`;
      }
    } else {
      if (ui.momentsTone === 'direct') {
        moments = `🔥 ${org}${cityShort ? '（' + cityShort + '）' : ''}实习生招募开启！\n${loc ? '📍 坐标：' + loc + '\n' : ''}开放岗位：${roleNamesShort}\n欢迎 ${audienceLabel} 方向的同学投递简历✨\n${momApplyLine}`;
      } else if (ui.momentsTone === 'warm') {
        moments = `${org}实习生岗位开放投递啦🙌\n深入全球化核心业务实战，资深导师带教指导！\n开放：${roleNamesShort}\n${loc ? '📍 ' + loc + '\n' : ''}${momApplyLine}`;
      } else {
        moments = `【${org} · 实习生招募】\n岗位：${roleNamesShort}\n${loc ? '地点：' + loc + '\n' : ''}${useQr ? '官网投递：' + portalUrl : '投递：' + email + '（岗位+姓名+学校+出勤天数）'}`;
      }
    }

    const hrKit = fullMode
      ? {
        autoReply: `主题：【已收到简历】感谢您应聘${org}正式岗位\n\n您好！\n\n我们已收到您的简历，非常感谢您对【${org}】的关注与认可！\nHR 与招聘团队正在认真评估您的工作履历，若与岗位需求契合，我们将在近期通过电话或邮件与您联系沟通后续面试安排，请保持通讯畅通。\n\n${loc ? '工作地点：' + loc + '\n' : ''}顺祝工作顺利，期待有机会与您携手共事！\n\n${org}招聘团队`,
        wechatAdd: `您好！我是${org}招聘HR，负责【${clean(roles[0]?.title || '核心正式岗')}】岗位的招聘沟通，看到您的履历与岗位非常契合，想加您沟通一下岗位详情与面试安排～`,
        interviewInvite: `【${org} · 面试邀约】\n您好！很高兴通知您已通过简历初筛，想与您协调一下线上视频一面时间：\n• 应聘岗位：${clean(roles[0]?.title || '【岗位名称】')}\n• 面试形式：视频会议（约 45 分钟）\n• 备选时间：近两日工作日 14:00-19:00 之间您哪个时段比较方便？\n${loc ? '• 工作地点：' + loc + '\n' : ''}\n收到请回复您方便的时间段，我将为您发送正式会议邀请链接，感谢！`
      }
      : {
        autoReply: `主题：【已收到简历】感谢应聘${org}实习生岗位\n\n同学你好！\n\n我们已收到你的简历，非常感谢你对【${org}】的关注与认可！✨\n招聘团队正在认真评估你的简历背景，若与岗位需求匹配，我们将在近期通过电话、邮件或微信与你联系安排面试，请保持通讯畅通。\n\n${loc ? '办公地点：' + loc + '\n' : ''}祝学业顺利，期待有机会与你共事！\n\n${org}招聘团队`,
        wechatAdd: `你好呀～我是${org}招聘HR，负责【${clean(roles[0]?.title || '实习生')}】岗位的招募，看到你投递的简历非常契合，想加你沟通一下面试安排～`,
        interviewInvite: `【${org} · 实习面试邀约】\n同学你好！恭喜通过简历初筛🙌 想和你约一下线上视频一面时间：\n• 应聘岗位：【请填写岗位名称】\n• 面试形式：视频会议（约 30-45 分钟）\n• 备选时间：明天或后天下午 14:00-18:00 之间你哪个时段方便？\n${loc ? '• 实习地点确认：' + loc + '（确认可线下到岗实习哦）\n' : ''}\n收到请回复方便的时间段，我给你发正式会议链接～✨`
      };

    return { xhsTitles, xhsBody, xhsPin, wechatGroup, moments, hrKit };
  }

  // ==========================================================================
  // UI Rendering & Event Binding
  // ==========================================================================
  function toast(msg) {
    const t = document.getElementById('toastBox');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-2');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      t.classList.add('opacity-0', 'pointer-events-none', 'translate-y-2');
    }, 2300);
  }

  function copyText(str, label = '已复制到剪贴板！') {
    navigator.clipboard.writeText(str).then(() => toast('✅ ' + label)).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = str; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      toast('✅ ' + label);
    });
  }

  function renderSlideStrip() {
    const strip = document.getElementById('slideStrip');
    if (!strip) return;
    const camp = getActiveCampaign();
    const roles = camp.roles || [];
    const slides = getSlideList();
    if (ui.activeSlideIdx >= slides.length) ui.activeSlideIdx = 0;

    if (ui.format === 'wechat_long') {
      strip.innerHTML = `<span class="text-xs text-slate-500">📜 微信群 / 朋友圈共用完整长图（含全部岗位完整 JD 无删减，可上下滚动预览）</span>`;
      return;
    }

    const isCompact = (camp.canvasHeightMode === 'compact');
    const fitBtnHtml = `
      <button type="button" id="btnToggleCanvasFit" title="${isCompact ? '当前为随内容紧凑自适应高度；点击切回小红书标准 3:4 满版（多图不裁切）' : '当前锁定小红书 3:4 黄金满版（防多图首图裁切）；点击可切换为随内容自适应高度'}" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
        isCompact
          ? 'bg-indigo-600 text-white shadow-xs'
          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
      }">${isCompact ? '↕️ 紧凑自适应高' : '📐 3:4 标准满版'}</button>
    `;

    let leftTabsHtml = '';
    if (roles.length === 1 && !ui.forceOverviewOnSingle) {
      leftTabsHtml = `
        <span class="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-xs whitespace-nowrap">🎯 ${escapeHtml(slides[0].label)}</span>
        <button type="button" id="btnToggleSingleOverview" title="需要额外生成一张首图总览卡时可点此开启" class="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 text-[11px] text-slate-600 font-medium whitespace-nowrap transition">+ 加总览首图</button>
      `;
    } else {
      leftTabsHtml = slides.map((s, idx) => `
        <button type="button" data-slide="${idx}" class="px-2.5 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
          idx === ui.activeSlideIdx
            ? 'bg-blue-600 text-white shadow-xs'
            : 'bg-white text-slate-700 border border-slate-200 hover:border-blue-400'
        }">${escapeHtml(s.label)}</button>
      `).join('');
      if (roles.length === 1 && ui.forceOverviewOnSingle) {
        leftTabsHtml += `
          <button type="button" id="btnToggleSingleOverview" class="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-600 font-medium whitespace-nowrap transition">仅出单张</button>
        `;
      }
    }

    strip.innerHTML = `
      <div class="flex items-center gap-1.5 overflow-x-auto flex-1">${leftTabsHtml}</div>
      ${fitBtnHtml}
    `;

    strip.querySelectorAll('[data-slide]').forEach(btn => {
      btn.onclick = () => {
        ui.activeSlideIdx = Number(btn.dataset.slide);
        const chosenSlide = slides[ui.activeSlideIdx];
        if (chosenSlide && chosenSlide.type === 'role') ui.editingRoleIdx = chosenSlide.roleIdx;
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
    });

    const btnSingleOv = document.getElementById('btnToggleSingleOverview');
    if (btnSingleOv) {
      btnSingleOv.onclick = () => {
        ui.forceOverviewOnSingle = !ui.forceOverviewOnSingle;
        ui.activeSlideIdx = 0;
        refreshCanvasAndCopy();
        toast(ui.forceOverviewOnSingle ? '📑 已开启「总览首图 + 详情图」双图模式' : '🎯 已切换为「单岗完整 JD 海报」单张直出模式');
      };
    }

    const btnFit = document.getElementById('btnToggleCanvasFit');
    if (btnFit) {
      btnFit.onclick = () => {
        camp.canvasHeightMode = (camp.canvasHeightMode === 'compact') ? 'xhs_3x4' : 'compact';
        refreshCanvasAndCopy();
        toast(camp.canvasHeightMode === 'compact'
          ? '↕️ 已开启「随内容自适应高度」：画布自动收紧不留多余空白'
          : '📐 已切回「小红书 3:4 标准满版」：多图统一比例不裁切');
      };
    }
  }

  function renderLeftEditor() {
    const box = document.getElementById('scenarioEditorContainer');
    if (!box) return;

    document.getElementById('inpOrgName').value = state.brand.orgName;
    document.getElementById('inpLocation').value = state.brand.location;
    document.getElementById('inpRedact').value = (state.brand.redactedKeywords || []).join(', ');
    document.getElementById('chkShowLogo').checked = !!state.brand.showLogo;
    document.getElementById('chkHideHC').checked = !!state.brand.hideHeadcount;

    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const useQr = camp.applyMode === 'portal_qr';
    const roles = camp.roles || [];
    if (ui.editingRoleIdx >= roles.length) ui.editingRoleIdx = Math.max(0, roles.length - 1);
    const cur = roles[ui.editingRoleIdx];
    const curStylePref = camp.posterStyle || 'auto';
    const resolvedCurStyle = resolvePosterStyle(cur || null);
    const resolvedStyleName = POSTER_STYLES[resolvedCurStyle]?.short || '✨ 活力种草';
    const activeThemeKey = resolvedCurStyle === 'royal_blue'
      ? 'royal'
      : ((cur && PALETTES[cur.theme] ? cur.theme : '') || (camp.globalTheme && PALETTES[camp.globalTheme] ? camp.globalTheme : '') || (fullMode ? 'royal' : 'indigo'));
    const curIconSel = (cur && cur._manualIcon && cur.icon && ICON_LABELS[cur.icon]) ? cur.icon : 'auto';
    const styleVisualDesc = resolvedCurStyle === 'royal_blue'
      ? '🟦 当前视觉：沉浸品牌蓝满底 · 纯白悬浮卡 · 同色线性图标 · 商务写实3D'
      : (resolvedCurStyle === 'minimal'
        ? '💼 当前视觉：极简建筑微网格 · 同色线性图标 · 黑曜/蓝晶商务3D插画'
        : '✨ 当前视觉：柔雾波点底纹 · 彩色 Emoji 胶囊 · 活力潮玩3D插画');

    box.innerHTML = `
      <div class="space-y-3">
        <!-- Clean Concise Universal Import Card (Windows & Mac) -->
        <div class="p-3 rounded-2xl bg-blue-50/75 border border-blue-200/90 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-800">${fullMode ? '📥 导入正职/社招岗位 JD' : '📥 导入实习岗位 JD'}</span>
            <span class="text-[11px] text-slate-500">支持 Ctrl+V / Cmd+V 粘贴或拖拽截图</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <button id="btnReadClipboardImg" class="w-full h-9 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition flex items-center justify-center whitespace-nowrap">📸 截图上传</button>
            <label class="w-full h-9 px-2 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-slate-800 text-xs font-semibold cursor-pointer transition flex items-center justify-center whitespace-nowrap">
              📁 本地上传 <input id="fileJdUpload" type="file" multiple accept="image/*" class="hidden" />
            </label>
            <button id="btnOpenPasteModal" class="w-full h-9 px-2 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-slate-800 text-xs font-semibold transition flex items-center justify-center whitespace-nowrap">📝 文字上传</button>
          </div>

          ${ui.stagedScreenshots.length ? `
          <div class="p-2.5 rounded-xl bg-white border border-blue-200 space-y-2 mt-1">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-800">🖼️ 待识别截图（${ui.stagedScreenshots.length} 张，可继续粘贴添加）</span>
              <button id="btnClearStaged" class="text-[11px] text-slate-400 hover:text-rose-600">清空</button>
            </div>
            <div class="flex gap-2 overflow-x-auto py-0.5">
              ${ui.stagedScreenshots.map((img, idx) => `
                <div class="relative shrink-0">
                  <img src="${img.dataUrl}" class="h-14 w-22 object-cover rounded-lg border border-slate-200 bg-slate-50" />
                  <button data-rm-shot="${idx}" class="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 rounded-full bg-rose-500 text-white text-[10px] leading-none flex items-center justify-center shadow">✕</button>
                </div>
              `).join('')}
            </div>
            ${ui.ocrBusy ? `
            <div id="ocrLiveProgressBox" class="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold text-center">
              ${escapeHtml(ui.ocrStatusText || '⏳ 正在网页内智能识别截图文字…')}
            </div>
            ` : `
            <div class="grid grid-cols-2 gap-2">
              <button id="btnOcrReplace" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">⚡ 识别并覆盖岗位</button>
              <button id="btnOcrAppend" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold">➕ 识别并追加岗位</button>
            </div>
            `}
          </div>
          ` : ''}
        </div>

        <!-- Two-Layer Poster Style & Color Swatch Card (3 High-Aesthetic Templates × 6 Color Palettes) -->
        <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-800">🎨 海报风格 & 配色</span>
            <span id="autoStyleResolvedBadge" class="text-[10px] px-2 py-0.5 rounded-full ${curStylePref === 'auto' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'} font-semibold">
              ${curStylePref === 'auto' ? `智能匹配：${escapeHtml(resolvedStyleName)}` : `当前模版：${escapeHtml(POSTER_STYLES[curStylePref]?.short || '✨ 活力种草')}`}
            </span>
          </div>

          <button type="button" data-poster-style="auto" class="w-full h-8 px-3 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            curStylePref === 'auto'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
          }">🪄 按岗位名称自动匹配风格（图标 / 3D插画 / 留白自适应）</button>

          <div class="grid grid-cols-3 gap-1.5">
            ${[
              ['vibrant', '✨ 活力种草'],
              ['minimal', '💼 专业极简'],
              ['royal_blue', '🟦 品牌蓝']
            ].map(([k, lbl]) => `
              <button type="button" data-poster-style="${k}" class="w-full h-8 px-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center whitespace-nowrap ${
                curStylePref === k
                  ? 'bg-blue-600 text-white shadow-xs border border-blue-600'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-blue-300 hover:bg-blue-50'
              }">${lbl}</button>
            `).join('')}
          </div>

          <div id="styleVisualHintText" class="text-[10px] text-slate-500 px-0.5">${escapeHtml(styleVisualDesc)}</div>

          <div class="pt-2 border-t border-slate-100 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold text-slate-700">主题配色（点击色点自由混搭）</span>
              <span class="text-[10px] text-slate-400">${resolvedCurStyle === 'royal_blue' ? '点其他色点自动切至混搭模版' : `当前：${escapeHtml(PALETTES[activeThemeKey]?.name || '经典皇家蓝')}`}</span>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              ${Object.entries(PALETTES).map(([k, v]) => {
                const isAct = activeThemeKey === k;
                return `
                  <button type="button" data-global-theme="${k}" class="w-full h-8 px-2 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    isAct
                      ? 'bg-slate-900 text-white border border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-white hover:border-slate-300'
                  }">
                    <span style="width:10px;height:10px;border-radius:9999px;background-color:${v.dot};border:${isAct ? '1.5px solid #FFFFFF' : '1px solid rgba(15,23,42,0.14)'};display:inline-block;flex-shrink:0"></span>
                    <span>${v.name}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- Per-Module Personalized Application Channel Card (Email vs Official Portal Link + Auto QR) -->
        <div class="p-3.5 rounded-2xl bg-white border border-indigo-200 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-800">📮 投递通道设置</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full ${fullMode ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-blue-50 text-blue-700 border border-blue-200'} font-semibold">
              ${fullMode ? '💼 正职模块独立保存' : '🎓 实习模块独立保存'}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-100/90 rounded-xl">
            <button type="button" data-apply-mode="portal_qr" class="w-full h-8 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap ${
              useQr ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200/70 hover:text-slate-900'
            }">🌐 官网链接 + 扫码</button>
            <button type="button" data-apply-mode="email" class="w-full h-8 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap ${
              !useQr ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200/70 hover:text-slate-900'
            }">📩 简历邮箱投递</button>
          </div>

          ${useQr ? `
          <div class="space-y-2 pt-0.5">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">官网投递链接（粘贴后海报自动生成高清二维码，文案自动带完整可点链接）</label>
              <input id="inpApplyUrl" placeholder="https://careers.example.com/jobs/..." value="${escapeAttr(camp.applyUrl || '')}" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-200 bg-indigo-50 font-mono text-slate-800 focus:outline-none focus:bg-white focus:border-blue-500" />
            </div>

            <div class="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <div class="flex items-center gap-2.5">
                <canvas id="miniQrPreview" width="136" height="136" style="width:62px;height:62px" class="rounded-lg border border-slate-200 bg-white shrink-0"></canvas>
                <div class="space-y-0.5">
                  <div class="text-xs font-semibold text-slate-800">${camp.customQrDataUrl ? '🖼️ 已启用自定义上传二维码' : '✅ 已按链接自动生成高清投递码'}</div>
                  <div class="text-[11px] text-slate-500 leading-relaxed">海报右下角自动排版可扫二维码，告别超长链接挤压变形；也可手动上传已有二维码图片替换</div>
                </div>
              </div>
              <div class="flex flex-col gap-1 shrink-0">
                <label class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold cursor-pointer text-center whitespace-nowrap transition">
                  📤 上传二维码 <input id="fileQrUpload" type="file" accept="image/*" class="hidden" />
                </label>
                ${camp.customQrDataUrl ? `
                <button type="button" id="btnResetAutoQr" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-medium whitespace-nowrap transition">↺ 恢复自动生成</button>
                ` : ''}
              </div>
            </div>

            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">海报底部左侧主信息框（留空默认展示「岗位名称｜所属部门」，也可自定义）</label>
              <input id="inpPortalText" value="${escapeAttr(camp.portalDisplayText || '')}" placeholder="留空自动显示：${escapeAttr(cur ? `${clean(cur.title)} ｜ ${clean(cur.dept)}` : '岗位名称 ｜ 所属部门')}" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500" />
            </div>

            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">海报底部补充说明</label>
              <input id="inpFooterNote" value="${escapeAttr(camp.footerNote || '')}" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          ` : `
          <div class="space-y-2 pt-0.5">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">${fullMode ? '简历接收邮箱（HR 招聘收件）' : '实习简历接收邮箱'}</label>
              <input id="inpApplyEmail" placeholder="talent@novaglobal-example.com" value="${escapeAttr(camp.applyEmail || '')}" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-blue-200 bg-blue-50/70 font-mono text-blue-700 font-semibold focus:outline-none focus:bg-white focus:border-blue-500" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">邮件及简历命名格式说明（展示在海报底部）</label>
              <input id="inpFooterNote" value="${escapeAttr(camp.footerNote || '')}" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          `}
        </div>

        <!-- Overview Header Texts -->
        <div class="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
          <span class="block text-xs font-bold text-slate-800">🖼️ 总览头图标题与背书标签</span>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">主标题行 1</label>
              <input id="recHead1" value="${escapeAttr(camp.headlineLine1)}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">副标题行 2</label>
              <input id="recHead2" value="${escapeAttr(camp.headlineLine2)}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>
          </div>
          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">总览头图亮点标签（逗号分隔，最多3个）</label>
            <input id="recHeroTags" value="${escapeAttr((camp.heroTags || []).join('，'))}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
          </div>
        </div>

        <!-- Role Selector & Add -->
        <div class="flex items-center justify-between pt-0.5 px-0.5">
          <span class="text-xs font-bold text-slate-800">📋 岗位列表（共 ${roles.length} 个）</span>
          <div class="flex items-center gap-1.5">
            ${new Set(roles.map(r => clean(r.title))).size < roles.length ? `
              <button id="btnDedupeRoles" title="自动清理重复上传的同名岗位" class="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 font-medium transition">🧹 一键去重</button>
            ` : ''}
            <button id="btnAddRole" class="text-xs px-2.5 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-700 font-medium transition">+ 新增岗位</button>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          ${roles.map((r, i) => {
            const isSel = i === ui.editingRoleIdx;
            const numStr = String(i + 1).padStart(2, '0');
            const fullTitle = clean(r.title);
            const pillLabel = fullTitle.length > 9 ? fullTitle.replace(/实习生$/, '').trim() : fullTitle;
            return `
              <div class="inline-flex items-center rounded-lg text-xs font-medium transition overflow-hidden ${
                isSel
                  ? 'bg-blue-600 text-white shadow-xs border border-blue-600'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-300'
              }">
                <button type="button" data-edit-role="${i}" title="${escapeAttr(fullTitle)}" class="pl-2.5 pr-1.5 py-1.5 truncate max-w-[146px] text-left">
                  ${numStr} ${escapeHtml(pillLabel)}
                </button>
                <button type="button" data-del-role="${i}" title="移除「${escapeAttr(fullTitle)}」" class="px-1.5 py-1.5 text-[11px] leading-none transition flex items-center justify-center ${
                  isSel
                    ? 'text-blue-100 hover:bg-rose-500 hover:text-white border-l border-blue-500/60'
                    : 'text-slate-400 hover:bg-rose-500 hover:text-white border-l border-slate-100'
                }">✕</button>
              </div>
            `;
          }).join('')}
        </div>

        ${cur ? `
        <div class="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2.5 shadow-xs">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <span class="text-xs font-bold text-slate-800">编辑岗位 0${ui.editingRoleIdx + 1}</span>
            <div class="flex items-center gap-1">
              ${ui.editingRoleIdx > 0 ? `<button id="btnMoveUp" title="上移" class="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700">↑</button>` : ''}
              ${ui.editingRoleIdx < roles.length - 1 ? `<button id="btnMoveDown" title="下移" class="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700">↓</button>` : ''}
              <button id="btnPreviewThisRole" class="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 font-medium">查看详情卡</button>
              ${roles.length > 1 ? `<button id="btnDeleteRole" class="text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100">删除</button>` : ''}
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">职位名称</label>
              <input id="roleTitle" value="${escapeAttr(cur.title)}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">所属团队/部门</label>
              <input id="roleDept" value="${escapeAttr(cur.dept)}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">单岗主题配色（多岗可分别设色）</label>
              <select id="roleTheme" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white">
                ${Object.entries(PALETTES).map(([k, v]) => `<option value="${k}" ${cur.theme === k ? 'selected' : ''}>${v.name}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">3D 插画图标</label>
              <select id="roleIcon" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white">
                ${Object.entries(ICON_LABELS).map(([k, v]) => `<option value="${k}" ${curIconSel === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-0.5">
              <label class="text-[11px] text-slate-500">亮点胶囊标签（随 JD 自动提取，最多4个）</label>
              <button id="btnAutoRegenTags" class="text-[11px] text-blue-600 hover:underline font-medium">🔄 按JD重新提取</button>
            </div>
            <input id="roleTags" value="${escapeAttr((cur.tags || []).join('，'))}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white" />
          </div>

          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">总览一句话简介（随职责自动更新，也可手改）</label>
            <input id="roleSummary" value="${escapeAttr(cur.summary)}" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200" />
          </div>

          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">工作职责（每行一条，修改后自动联动更新标签与文案）</label>
            <textarea id="roleDuties" rows="4" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 leading-relaxed">${escapeHtml((cur.duties || []).map(d => (d.lead || '') + (d.body || '')).join('\n'))}</textarea>
          </div>

          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">任职资格（每行一条，第1条默认重点高亮）</label>
            <textarea id="roleReqs" rows="4" class="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 leading-relaxed">${escapeHtml((cur.requirements || []).map(q => (q.lead || '') + (q.body || '')).join('\n'))}</textarea>
          </div>
        </div>
        ` : ''}
      </div>
    `;

    const renderMiniQrPreview = () => {
      const miniC = document.getElementById('miniQrPreview');
      if (!miniC) return;
      const mctx = miniC.getContext('2d');
      mctx.save();
      mctx.clearRect(0, 0, miniC.width, miniC.height);
      mctx.scale(2, 2);
      drawQrMatrixCrisp(mctx, 0, 0, 68, camp.applyUrl, camp.customQrDataUrl);
      mctx.restore();
    };
    renderMiniQrPreview();

    document.getElementById('btnOpenPasteModal').onclick = () => openSmartPasteModal();
    document.getElementById('btnReadClipboardImg').onclick = readScreenshotFromClipboardButton;
    document.getElementById('fileJdUpload').onchange = handleScreenshotUpload;

    box.querySelectorAll('[data-poster-style]').forEach(btn => {
      btn.onclick = () => {
        const nextStyle = btn.dataset.posterStyle;
        if (!POSTER_STYLES[nextStyle] || camp.posterStyle === nextStyle) return;
        camp.posterStyle = nextStyle;
        renderLeftEditor();
        refreshCanvasAndCopy();
        toast(nextStyle === 'auto'
          ? `🪄 已开启随岗位自动匹配（当前匹配：${POSTER_STYLES[resolvePosterStyle(cur || null)]?.short}）`
          : `🎨 已切换海报模版为「${POSTER_STYLES[nextStyle].label}」`);
      };
    });

    box.querySelectorAll('[data-global-theme]').forEach(btn => {
      btn.onclick = () => {
        const nextTheme = btn.dataset.globalTheme;
        if (!PALETTES[nextTheme]) return;
        camp.globalTheme = nextTheme;
        (camp.roles || []).forEach(r => {
          r.theme = nextTheme;
          r._manualTheme = true;
        });
        let switchedFrombrandFull = false;
        if (resolvePosterStyle(cur || null) === 'royal_blue' && nextTheme !== 'royal') {
          camp.posterStyle = fullMode ? 'minimal' : 'vibrant';
          switchedFrombrandFull = true;
        }
        renderLeftEditor();
        refreshCanvasAndCopy();
        toast(switchedFrombrandFull
          ? `🎨 已切换为「${PALETTES[nextTheme].name}」配色（${fullMode ? '专业极简' : '活力种草'}混搭模式）`
          : `🎨 已应用「${PALETTES[nextTheme].name}」主题配色`);
      };
    });

    box.querySelectorAll('[data-apply-mode]').forEach(btn => {
      btn.onclick = () => {
        const nextMode = btn.dataset.applyMode;
        if (camp.applyMode === nextMode) return;
        camp.applyMode = nextMode;
        const defaultQrNote = '支持微信长按识别或手机扫码，前往招聘官网查看详情并投递简历';
        const defaultInternEmailNote = '邮件及简历命名：应聘岗位 + 姓名 + 学校 + 可实习时长 + 每周出勤天数';
        const defaultFullEmailNote = '邮件及简历命名：应聘岗位 + 姓名 + 工作年限（请附 PDF 简历）';
        const curNote = (camp.footerNote || '').trim();
        if (nextMode === 'portal_qr' && (!curNote || curNote === defaultInternEmailNote || curNote === defaultFullEmailNote)) {
          camp.footerNote = defaultQrNote;
        } else if (nextMode === 'email' && (!curNote || curNote === defaultQrNote)) {
          camp.footerNote = fullMode ? defaultFullEmailNote : defaultInternEmailNote;
        }
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
    });

    const inpUrl = document.getElementById('inpApplyUrl');
    if (inpUrl) {
      inpUrl.oninput = e => {
        camp.applyUrl = extractCleanUrl(e.target.value);
        renderMiniQrPreview();
        refreshCanvasAndCopy();
      };
    }

    const inpPortalTxt = document.getElementById('inpPortalText');
    if (inpPortalTxt) {
      inpPortalTxt.oninput = e => {
        camp.portalDisplayText = e.target.value;
        refreshCanvasAndCopy();
      };
    }

    const inpEmail = document.getElementById('inpApplyEmail');
    if (inpEmail) {
      inpEmail.oninput = e => {
        camp.applyEmail = e.target.value.trim();
        refreshCanvasAndCopy();
      };
    }

    const inpFootNote = document.getElementById('inpFooterNote');
    if (inpFootNote) {
      inpFootNote.oninput = e => {
        camp.footerNote = e.target.value;
        refreshCanvasAndCopy();
      };
    }

    const fileQr = document.getElementById('fileQrUpload');
    if (fileQr) {
      fileQr.onchange = e => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          camp.customQrDataUrl = reader.result;
          const im = new Image();
          im.onload = () => {
            qrImgCache[camp.customQrDataUrl] = im;
            renderLeftEditor();
            refreshCanvasAndCopy();
            toast('✅ 已替换为自定义投递二维码！');
          };
          im.src = reader.result;
        };
        reader.readAsDataURL(f);
      };
    }

    const btnResetQr = document.getElementById('btnResetAutoQr');
    if (btnResetQr) {
      btnResetQr.onclick = () => {
        camp.customQrDataUrl = '';
        renderLeftEditor();
        refreshCanvasAndCopy();
        toast('↺ 已恢复根据官网链接自动生成二维码！');
      };
    }

    const btnClear = document.getElementById('btnClearStaged');
    if (btnClear) btnClear.onclick = () => { ui.stagedScreenshots = []; renderLeftEditor(); };
    box.querySelectorAll('[data-rm-shot]').forEach(btn => {
      btn.onclick = () => { ui.stagedScreenshots.splice(Number(btn.dataset.rmShot), 1); renderLeftEditor(); };
    });
    const btnRep = document.getElementById('btnOcrReplace');
    if (btnRep) btnRep.onclick = () => runOcrOnStaged('replace');
    const btnApp = document.getElementById('btnOcrAppend');
    if (btnApp) btnApp.onclick = () => runOcrOnStaged('append');

    const syncAutoCountHeadlineIfApplicable = () => {
      const h2 = camp.headlineLine2 || '';
      if (!camp._manualHead2 || /^([一二两三四五六七八九十\d]+大.*岗|.*火热招募！)$/.test(h2.trim())) {
        camp.headlineLine2 = inferCampaignHeadline2(camp.roles, fullMode);
        camp.heroTags = inferDynamicHeroTags(camp.roles, fullMode);
      }
    };

    const removeRoleAt = delIdx => {
      if (roles.length <= 1) {
        toast('⚠️ 至少需保留 1 个岗位，可直接编辑或上传新截图覆盖');
        return;
      }
      const removedName = clean(roles[delIdx]?.title || `岗位 0${delIdx + 1}`);
      roles.splice(delIdx, 1);
      if (delIdx < ui.editingRoleIdx) {
        ui.editingRoleIdx -= 1;
      } else if (ui.editingRoleIdx >= roles.length) {
        ui.editingRoleIdx = roles.length - 1;
      }
      if (ui.format === 'xhs_3x4') {
        ui.activeSlideIdx = roles.length === 1 ? 0 : Math.min(ui.activeSlideIdx, roles.length);
      }
      syncAutoCountHeadlineIfApplicable();
      renderLeftEditor();
      refreshCanvasAndCopy();
      toast(`🗑️ 已移除岗位「${removedName}」`);
    };

    document.getElementById('recHead1').oninput = e => { camp.headlineLine1 = e.target.value; refreshCanvasAndCopy(); };
    document.getElementById('recHead2').oninput = e => {
      camp.headlineLine2 = e.target.value;
      camp._manualHead2 = true;
      refreshCanvasAndCopy();
    };
    document.getElementById('recHeroTags').oninput = e => {
      camp.heroTags = e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean).slice(0, 3);
      refreshCanvasAndCopy();
    };

    box.querySelectorAll('[data-edit-role]').forEach(btn => {
      btn.onclick = () => {
        ui.editingRoleIdx = Number(btn.dataset.editRole);
        if (ui.format === 'xhs_3x4') ui.activeSlideIdx = getSlideIndexForRole(ui.editingRoleIdx);
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
    });

    box.querySelectorAll('[data-del-role]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        removeRoleAt(Number(btn.dataset.delRole));
      };
    });

    const btnDedupe = document.getElementById('btnDedupeRoles');
    if (btnDedupe) {
      btnDedupe.onclick = () => {
        const seen = new Set();
        const beforeCount = roles.length;
        camp.roles = roles.filter(r => {
          const key = clean(r.title) + '|' + clean(r.dept);
          if (seen.has(key) || seen.has(clean(r.title))) return false;
          seen.add(key);
          seen.add(clean(r.title));
          return true;
        });
        const removedCount = beforeCount - camp.roles.length;
        ui.editingRoleIdx = Math.min(ui.editingRoleIdx, camp.roles.length - 1);
        ui.activeSlideIdx = 0;
        syncAutoCountHeadlineIfApplicable();
        renderLeftEditor();
        refreshCanvasAndCopy();
        toast(`✨ 已自动清理 ${removedCount} 个重复岗位！`);
      };
    }

    document.getElementById('btnAddRole').onclick = () => {
      const newR = normalizeAndEnrichRoles([{
        title: fullMode ? '新增正职岗位' : '新增实习岗位',
        dept: fullMode ? '国际业务部' : '核心业务组',
        duties: ['负责核心业务模块的产品规划、商务拓展、研发迭代或运营增长推进。'],
        requirements: [fullMode ? '本科及以上学历，具备相关领域实战经验与优秀的跨团队推进能力。' : '具备扎实的专业能力、良好的跨团队沟通意识与自驱力。']
      }])[0];
      camp.roles.push(newR);
      ui.editingRoleIdx = camp.roles.length - 1;
      if (ui.format === 'xhs_3x4') ui.activeSlideIdx = getSlideIndexForRole(ui.editingRoleIdx);
      syncAutoCountHeadlineIfApplicable();
      renderLeftEditor();
      refreshCanvasAndCopy();
    };

    if (cur) {
      const moveRole = dir => {
        const target = ui.editingRoleIdx + dir;
        if (target < 0 || target >= roles.length) return;
        const tmp = roles[ui.editingRoleIdx];
        roles[ui.editingRoleIdx] = roles[target];
        roles[target] = tmp;
        ui.editingRoleIdx = target;
        if (ui.format === 'xhs_3x4') ui.activeSlideIdx = getSlideIndexForRole(target);
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
      const btnUp = document.getElementById('btnMoveUp');
      if (btnUp) btnUp.onclick = () => moveRole(-1);
      const btnDown = document.getElementById('btnMoveDown');
      if (btnDown) btnDown.onclick = () => moveRole(1);

      document.getElementById('btnPreviewThisRole').onclick = () => {
        ui.format = 'xhs_3x4';
        ui.activeSlideIdx = getSlideIndexForRole(ui.editingRoleIdx);
        syncFormatButtons();
        refreshCanvasAndCopy();
      };
      const delBtn = document.getElementById('btnDeleteRole');
      if (delBtn) delBtn.onclick = () => removeRoleAt(ui.editingRoleIdx);

      // Live Auto-Sync Helper when JD fields change!
      const autoRefreshRoleDerived = () => {
        cur._tagVariant = 0;
        if (!cur._manualTags) {
          cur.tags = generateSmartTagsForRole(cur, 0, fullMode);
          const tagInp = document.getElementById('roleTags');
          if (tagInp) tagInp.value = cur.tags.join('，');
        }
        if (!cur._manualSummary) {
          cur.summary = generateSmartSummaryForRole(cur, 0);
          const sumInp = document.getElementById('roleSummary');
          if (sumInp) sumInp.value = cur.summary;
        }
      };

      document.getElementById('btnAutoRegenTags').onclick = () => {
        const domTitle = document.getElementById('roleTitle')?.value;
        const domDept = document.getElementById('roleDept')?.value;
        const domDuties = document.getElementById('roleDuties')?.value;
        const domReqs = document.getElementById('roleReqs')?.value;
        if (domTitle && domTitle.trim()) cur.title = clean(domTitle);
        if (domDept && domDept.trim()) cur.dept = clean(domDept);
        if (domDuties && domDuties.trim()) {
          cur.duties = domDuties.split('\n').map(s => s.trim()).filter(Boolean).map(l => splitStringToBullet(l, false));
        }
        if (domReqs && domReqs.trim()) {
          cur.requirements = domReqs.split('\n').map(s => s.trim()).filter(Boolean).map((l, i) => splitStringToBullet(l, i === 0));
        }

        cur._manualTags = false;
        cur._manualSummary = false;
        const prevKey = (cur.tags || []).join('|');
        cur._tagVariant = (cur._tagVariant || 0) + 1;
        let nextTags = generateSmartTagsForRole(cur, cur._tagVariant, fullMode);
        if (nextTags.join('|') === prevKey) {
          cur._tagVariant += 1;
          nextTags = generateSmartTagsForRole(cur, cur._tagVariant, fullMode);
        }
        cur.tags = nextTags;
        cur.summary = distillRoleOverviewSummary(cur, cur._tagVariant);

        const ti = inferThemeAndIcon(cur.title, (cur.duties || []).map(d => d.lead + d.body).join(' '), ui.editingRoleIdx);
        cur.theme = ti.theme;
        cur.icon = ti.icon;

        renderLeftEditor();
        refreshCanvasAndCopy();

        ['roleTags', 'roleSummary'].forEach(id => {
          const el = document.getElementById(id);
          if (el) {
            el.classList.add('ring-2', 'ring-blue-400', 'bg-blue-50/70');
            setTimeout(() => el.classList.remove('ring-2', 'ring-blue-400', 'bg-blue-50/70'), 900);
          }
        });
        toast('✨ 已按 JD 重新提取亮点标签与精炼总览简介！（再点可切换备选标签）');
        if (isAiActive()) {
          aiEnhanceRoleDistill(cur);
        }
      };

      document.getElementById('roleTitle').oninput = e => {
        cur.title = e.target.value;
        const ti = inferThemeAndIcon(cur.title, (cur.duties || []).map(d => d.lead + d.body).join(' '), ui.editingRoleIdx);
        if (!cur._manualTheme && !camp.globalTheme) cur.theme = ti.theme;
        if (!cur._manualIcon) cur.icon = ti.icon;
        syncAutoCountHeadlineIfApplicable();
        const h2Inp = document.getElementById('recHead2');
        if (h2Inp) h2Inp.value = camp.headlineLine2;
        const nextResolved = resolvePosterStyle(cur);
        const styleBadge = document.getElementById('autoStyleResolvedBadge');
        if (styleBadge && (camp.posterStyle || 'auto') === 'auto') {
          styleBadge.textContent = `智能匹配：${POSTER_STYLES[nextResolved]?.short || '✨ 活力种草'}`;
        }
        const hintEl = document.getElementById('styleVisualHintText');
        if (hintEl && (camp.posterStyle || 'auto') === 'auto') {
          hintEl.textContent = nextResolved === 'minimal'
            ? '💼 当前视觉：极简建筑微网格 · 同色线性图标 · 黑曜/蓝晶商务3D插画'
            : '✨ 当前视觉：柔雾波点底纹 · 彩色 Emoji 胶囊 · 活力潮玩3D插画';
        }
        autoRefreshRoleDerived();
        refreshCanvasAndCopy();
      };
      document.getElementById('roleDept').oninput = e => { cur.dept = e.target.value; refreshCanvasAndCopy(); };
      document.getElementById('roleSummary').oninput = e => {
        cur.summary = e.target.value;
        cur._manualSummary = true;
        refreshCanvasAndCopy();
      };
      document.getElementById('roleTheme').onchange = e => {
        cur.theme = e.target.value;
        cur._manualTheme = true;
        if ((camp.roles || []).length <= 1) camp.globalTheme = cur.theme;
        if (resolvePosterStyle(cur) === 'royal_blue' && cur.theme !== 'royal') {
          camp.posterStyle = fullMode ? 'minimal' : 'vibrant';
        }
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
      document.getElementById('roleIcon').onchange = e => {
        cur.icon = e.target.value;
        cur._manualIcon = (e.target.value !== 'auto');
        refreshCanvasAndCopy();
      };
      document.getElementById('roleTags').oninput = e => {
        cur.tags = e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean).slice(0, 4);
        cur._manualTags = true;
        refreshCanvasAndCopy();
      };
      document.getElementById('roleDuties').oninput = e => {
        cur.duties = e.target.value.split('\n').map(s => s.trim()).filter(Boolean).map(l => splitStringToBullet(l, false));
        autoRefreshRoleDerived();
        refreshCanvasAndCopy();
      };
      document.getElementById('roleReqs').oninput = e => {
        cur.requirements = e.target.value.split('\n').map(s => s.trim()).filter(Boolean).map((l, i) => splitStringToBullet(l, i === 0));
        autoRefreshRoleDerived();
        refreshCanvasAndCopy();
      };
    }
  }

  async function aiEnhanceRoleDistill(role) {
    if (!isAiActive() || !role) return;
    try {
      toast('🤖 正在调用大模型深度精炼该岗位的亮点标签与一句话概括…');
      const dutiesTxt = (role.duties || []).map((d, i) => `${i + 1}. ${clean(d.lead + d.body)}`).join('\n');
      const reqsTxt = (role.requirements || []).map((q, i) => `${i + 1}. ${clean(q.lead + q.body)}`).join('\n');
      const redactHint = (state.brand.redactedKeywords || []).length ? `严禁出现这些词：${state.brand.redactedKeywords.join('、')}。` : '';
      const sys = `你是资深大厂雇主品牌运营专家。请只输出合法的 JSON 对象，不要输出任何额外解释。严禁披露招聘人数。${redactHint}`;
      const usr = `请根据以下岗位 JD，提炼用于小红书总览海报的「一句话核心方向概括」和「4个亮点胶囊标签」：\n岗位：${clean(role.title)}（${clean(role.dept)}）\n工作职责：\n${dutiesTxt}\n任职资格：\n${reqsTxt}\n\n要求：\n1. summary：用 " · " 连接 2~3 个精炼完整的核心模块词组（例如："多模态Agent理解推理研究 · 智能体业务场景落地 · 前沿技术转化"），总长严格控制在 24~38 字之间，绝对禁止使用省略号 "…" 或 "..."！\n2. tags：数组，包含 4 个带合适 Emoji 的吸睛短标签（每个 6~13 字，包含核心方向/特殊工具/硬性亮点/出勤要求等）。\n输出 JSON 格式：{"summary": "...", "tags": ["...", "...", "...", "..."]}`;
      const resTxt = await callExternalLLM(sys, usr, 0.35);
      const parsed = parseJsonFromLLM(resTxt);
      if (parsed && parsed.summary) {
        role.summary = clean(String(parsed.summary).replace(/[…\.]{2,}/g, ''));
      }
      if (parsed && Array.isArray(parsed.tags) && parsed.tags.length) {
        role.tags = parsed.tags.slice(0, 4).map(t => clean(t));
      }
      renderLeftEditor();
      refreshCanvasAndCopy();
      toast('🟢 大模型深度精炼完成！已更新标签与一句话概括');
    } catch (err) {
      console.warn('AI role distill fallback:', err);
    }
  }

  async function aiEnhancePRScenario(rawText, scen) {
    if (!isAiActive()) return;
    try {
      toast('🤖 正在调用大模型自动提炼海报标题与核心亮点卡片…');
      const redactHint = (state.brand.redactedKeywords || []).length ? `严禁出现：${state.brand.redactedKeywords.join('、')}。` : '';
      const sys = `你是资深产品市场与新媒体宣发专家。请将用户提供的原始资料提炼为高颜值海报结构化数据，只输出合法 JSON，不要任何多余文字。${redactHint}`;
      const usr = `宣发场景：${scen === 'launch' ? '新品/活动宣发' : (scen === 'milestone' ? '业务战报/喜报' : '社群公告/干货卡')}\n原始素材：\n${rawText}\n\n请输出严格符合以下格式的 JSON：\n{\n  "titleLine1": "主标题第1行（产品或主题名，6-14字）",\n  "titleLine2": "主标题第2行（吸睛高亮钩子，6-15字）",\n  "subtitle": "一句话精炼导语（18-38字，禁止省略号）",\n  "tags": ["✨ 标签1", "🔥 标签2", "🎁 标签3"],\n  "items": [\n    {"badge": "亮点 01", "title": "6-11字短标题", "desc": "20-46字清晰卖点描述"},\n    {"badge": "亮点 02", "title": "6-11字短标题", "desc": "20-46字清晰卖点描述"},\n    {"badge": "亮点 03", "title": "6-11字短标题", "desc": "20-46字清晰卖点描述"}\n  ],\n  "ctaValue": "参与方式或核心入口（18字内）",\n  "ctaNote": "活动时间或补充说明（28字内）"\n}`;
      const resTxt = await callExternalLLM(sys, usr, 0.45);
      const p = parseJsonFromLLM(resTxt);
      const d = state[scen];
      if (!d || !p) return;
      if (p.titleLine1) d.titleLine1 = clean(p.titleLine1);
      if (p.titleLine2) d.titleLine2 = clean(p.titleLine2);
      if (p.subtitle) d.subtitle = clean(p.subtitle);
      if (Array.isArray(p.tags) && p.tags.length && scen === 'launch') {
        d.tags = p.tags.slice(0, 3).map(clean);
      }
      if (Array.isArray(p.items) && p.items.length) {
        if (scen === 'notice') {
          d.items = p.items.slice(0, 4).map((it, i) => ({
            title: `${i + 1}. ${clean(it.title || '').replace(/^\d+[.、\s]*/, '')}`,
            desc: clean(it.desc || '')
          }));
        } else {
          d.highlights = p.items.slice(0, 4).map((it, i) => ({
            badge: clean(it.badge || `亮点 0${i + 1}`),
            title: clean(it.title || ''),
            desc: clean(it.desc || '')
          }));
        }
      }
      if (p.ctaValue) d.ctaValue = clean(p.ctaValue);
      if (p.ctaNote) d.ctaNote = clean(p.ctaNote);
      ui.aiCopyOverrides = {};
      renderLeftEditor();
      refreshCanvasAndCopy();
      toast('🟢 大模型提炼完成！海报与文案已同步升级');
    } catch (err) {
      toast('⚠️ 大模型调用未成功，已保留本地智能提炼结果：' + (err.message || '请检查配置'));
    }
  }

  async function aiPolishCurrentCopy() {
    if (!isAiActive()) {
      openAiConfigModal('💡 当前处于「本地免 API 模式」。如需使用 AI 深度润色，请在下方选择平台并填入 API Key 保存；不填也可继续免费使用默认文案！');
      return;
    }
    if (ui.aiBusy) return;
    const baseCopy = generateAllChannelCopy();
    const ch = ui.copyChannel;
    if (ch === 'hr_kit') {
      toast('💡 招聘标准话术已为最优精简版，请切换至「小红书 / 微信群 / 朋友圈」使用 AI 润色！');
      return;
    }

    const btn = document.getElementById('btnAiPolishCopy');
    ui.aiBusy = true;
    if (btn) { btn.textContent = '⏳ AI 润色中…'; btn.disabled = true; }
    toast('🤖 正在调用大模型为你深度改写当前渠道文案…');

    try {
      const redactHint = (state.brand.redactedKeywords || []).length ? `严禁出现关键词：${state.brand.redactedKeywords.join('、')}。` : '';
      const hcHint = state.brand.hideHeadcount ? '严禁出现具体招聘人数。' : '';
      const sys = `你是顶级互联网品牌新媒体金牌文案专家。请只输出合法 JSON 对象，不要任何解释。必须严格保留原有的投递邮箱/核心入口与真实信息，不胡编福利。${hcHint}${redactHint}`;

      let usr = '';
      if (ch === 'xhs') {
        usr = `请将以下官方招聘小红书文案深度润色得更具网感、吸引力和互动感（当前风格偏好：${ui.xhsTone === 'viral' ? '爆款吸睛风' : (ui.xhsTone === 'minimal' ? '极简干货风' : '亲切种草风')}）：\n\n原正文：\n${baseCopy.xhsBody}\n\n要求：\n1. 这是官方雇主品牌/HR招聘出口，严禁出现“直招、招满即止、简历直达业务负责人、部门直通、免海投排队”等表述，统一引导官网扫码投递或HR简历邮箱投递。\n2. xhsTitles：生成 5 个极具点击欲的小红书备选标题，每个标题严格 <= 20 个字（含标点Emoji）！\n3. xhsBody：分段清晰、Emoji自然灵动、重点突出且绝不使用省略号截断，末尾带 6~8 个精准 #话题标签。\n4. xhsPin：生成 1 条高转化评论区置顶投递引导话术。\n输出 JSON：{"xhsTitles": ["...", "...", "...", "...", "..."], "xhsBody": "...", "xhsPin": "..."}`;
      } else if (ch === 'wechat_group') {
        usr = `请将以下官方招聘微信群/社群快讯润色得精炼好读、重点突出、不刷屏、零省略号截断，严禁出现“直招、招满即止、简历直达业务负责人”等表述：\n\n原文：\n${baseCopy.wechatGroup}\n\n输出 JSON：{"wechatGroup": "..."}`;
      } else if (ch === 'moments') {
        usr = `请将以下官方招聘微信朋友圈文案润色得自然大方、有吸引力，严禁出现“直招、招满即止、简历直达业务负责人”等表述（严格防折叠硬指标：总行数 <= 5 行，总字数 <= 100 字！）：\n\n原文：\n${baseCopy.moments}\n\n输出 JSON：{"moments": "..."}`;
      }

      const raw = await callExternalLLM(sys, usr, 0.65);
      const p = parseJsonFromLLM(raw);
      const ovKey = `${state.activeScenario}_${ch}`;
      ui.aiCopyOverrides[ovKey] = p;
      renderRightCopyPanel();
      toast('🟢 AI 深度润色完成！可一键复制，也可随时还原默认文案');
    } catch (err) {
      toast('❌ AI 润色失败：' + (err.message || '请检查 API Key 或网络'));
    } finally {
      ui.aiBusy = false;
      if (btn) { btn.textContent = '✨ AI 润色文案'; btn.disabled = false; }
    }
  }

  function renderRightCopyPanel() {
    const panel = document.getElementById('copyPanelContent');
    if (!panel) return;
    if (!['xhs', 'wechat_group', 'moments', 'hr_kit'].includes(ui.copyChannel)) {
      ui.copyChannel = 'xhs';
      syncCopyTabButtons();
    }
    const baseCopy = generateAllChannelCopy();
    const ovKey = `${state.activeScenario}_${ui.copyChannel}`;
    const aiOv = ui.aiCopyOverrides[ovKey];
    const copy = aiOv ? Object.assign({}, baseCopy, aiOv) : baseCopy;
    const aiBannerHtml = aiOv ? `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-800">
        <span>✨ <strong>当前展示：大模型深度润色版</strong></span>
        <button id="btnRevertDefaultCopy" class="text-[11px] px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-medium">↺ 还原默认文案</button>
      </div>
    ` : '';

    if (ui.copyChannel === 'xhs') {
      panel.innerHTML = `
        <div class="space-y-3">
          ${aiBannerHtml}
          <div class="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/90 rounded-xl">
            ${[['friendly', '亲切种草风'], ['viral', '爆款吸睛风'], ['minimal', '极简干货风']].map(([k, lbl]) => `
              <button data-xhs-tone="${k}" class="w-full h-7 rounded-lg text-xs font-medium transition flex items-center justify-center ${ui.xhsTone === k ? 'bg-rose-500 text-white shadow-xs' : 'bg-white text-slate-600 hover:text-slate-900'}">${lbl}</button>
            `).join('')}
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-semibold text-slate-700">🔥 标题备选（自动检测小红书 20 字上限）</div>
            ${copy.xhsTitles.map(t => {
              const len = Array.from(t).length;
              const ok = len <= 20;
              return `
                <div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                  <span class="text-xs font-medium text-slate-800 truncate">${escapeHtml(t)}</span>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <span class="text-[10px] px-1.5 py-0.5 rounded ${ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">${len}/20字</span>
                    <button data-copy="${escapeAttr(t)}" class="text-xs px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100">复制</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">📝 小红书笔记正文 + 精准话题标签</span>
              <button data-copy="${escapeAttr(copy.xhsBody)}" class="text-xs px-2.5 py-1 rounded-lg bg-rose-500 text-white hover:bg-rose-600 font-medium">一键复制正文</button>
            </div>
            <pre class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-64 overflow-y-auto">${escapeHtml(copy.xhsBody)}</pre>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">📌 发帖后自评「置顶评论」话术</span>
              <button data-copy="${escapeAttr(copy.xhsPin)}" class="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-white hover:bg-slate-700">复制置顶话术</button>
            </div>
            <pre class="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-700 whitespace-pre-wrap font-sans">${escapeHtml(copy.xhsPin)}</pre>
          </div>
        </div>
      `;
      panel.querySelectorAll('[data-xhs-tone]').forEach(b => {
        b.onclick = () => { ui.xhsTone = b.dataset.xhsTone; renderRightCopyPanel(); };
      });
    } else if (ui.copyChannel === 'wechat_group') {
      panel.innerHTML = `
        <div class="space-y-3">
          ${aiBannerHtml}
          <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-100/90 rounded-xl">
            ${[['short', '简要概括版（推荐）'], ['full', '完整JD文字版']].map(([k, lbl]) => `
              <button data-grp-mode="${k}" class="w-full h-7 rounded-lg text-xs font-medium transition flex items-center justify-center ${ui.groupMode === k ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:text-slate-900'}">${lbl}</button>
            `).join('')}
          </div>
          <div class="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed">
            💡 <strong>群转发搭配建议</strong>：将中间画布切换至「<strong>💬 微信群 / 朋友圈长图</strong>」下载长图海报 + 复制下方简要概括消息同发，不刷屏且点开一张图看全所有完整 JD！
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-700">💬 微信群 / 校友群 / 内推群快讯</span>
            <button data-copy="${escapeAttr(copy.wechatGroup)}" class="text-xs px-3 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-medium">一键复制群消息</button>
          </div>
          <pre class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-96 overflow-y-auto">${escapeHtml(copy.wechatGroup)}</pre>
        </div>
      `;
      panel.querySelectorAll('[data-grp-mode]').forEach(b => {
        b.onclick = () => { ui.groupMode = b.dataset.grpMode; renderRightCopyPanel(); };
      });
    } else if (ui.copyChannel === 'moments') {
      const lines = copy.moments.split('\n').length;
      const chars = Array.from(copy.moments).length;
      const safe = lines <= 6 && chars <= 115;
      panel.innerHTML = `
        <div class="space-y-3">
          ${aiBannerHtml}
          <div class="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/90 rounded-xl">
            ${[['direct', '官方热招速递'], ['warm', '走心团队安利'], ['minimal', '极简热招速报']].map(([k, lbl]) => `
              <button data-mom-tone="${k}" class="w-full h-7 rounded-lg text-xs font-medium transition flex items-center justify-center ${ui.momentsTone === k ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:text-slate-900'}">${lbl}</button>
            `).join('')}
          </div>
          <div class="flex items-center justify-between p-2.5 rounded-lg border ${safe ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'} text-xs">
            <span>🔍 朋友圈防折叠检测：<strong>${lines} 行 / ${chars} 字</strong></span>
            <span class="font-semibold">${safe ? '✅ 直接展开不折叠' : '⚠️ 建议精简至6行内'}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-700">⭕️ 微信朋友圈文案</span>
            <button data-copy="${escapeAttr(copy.moments)}" class="text-xs px-3 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-medium">一键复制发圈文案</button>
          </div>
          <pre class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">${escapeHtml(copy.moments)}</pre>
          <div class="p-2.5 rounded-lg bg-slate-100 text-[11px] text-slate-600 leading-relaxed">
            📸 <strong>朋友圈配图建议</strong>：直接搭配「<strong>💬 微信群 / 朋友圈长图</strong>」单图发出（一张长图完整展示所有岗位职责与要求），也可搭配小红书 3:4 套图宫格发布。
          </div>
        </div>
      `;
      panel.querySelectorAll('[data-mom-tone]').forEach(b => {
        b.onclick = () => { ui.momentsTone = b.dataset.momTone; renderRightCopyPanel(); };
      });
    } else if (ui.copyChannel === 'hr_kit') {
      if (!copy.hrKit) {
        panel.innerHTML = `<div class="p-4 text-xs text-slate-500">切回「🎯 岗位JD招募」即可自动生成配套简历自动回复邮件、微信加好友及约面全套话术。</div>`;
        return;
      }
      panel.innerHTML = `
        <div class="space-y-3">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">① 简历回收邮箱自动回复模板</span>
              <button data-copy="${escapeAttr(copy.hrKit.autoReply)}" class="text-xs px-2.5 py-1 rounded bg-slate-800 text-white">复制</button>
            </div>
            <pre class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">${escapeHtml(copy.hrKit.autoReply)}</pre>
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">② 微信添加候选人好友申请语（≤50字）</span>
              <button data-copy="${escapeAttr(copy.hrKit.wechatAdd)}" class="text-xs px-2.5 py-1 rounded bg-slate-800 text-white">复制</button>
            </div>
            <pre class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans">${escapeHtml(copy.hrKit.wechatAdd)}</pre>
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">③ 一面正式邀约话术（微信/短信通用）</span>
              <button data-copy="${escapeAttr(copy.hrKit.interviewInvite)}" class="text-xs px-2.5 py-1 rounded bg-slate-800 text-white">复制</button>
            </div>
            <pre class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">${escapeHtml(copy.hrKit.interviewInvite)}</pre>
          </div>
        </div>
      `;
    }

    const revBtn = document.getElementById('btnRevertDefaultCopy');
    if (revBtn) {
      revBtn.onclick = () => {
        delete ui.aiCopyOverrides[ovKey];
        renderRightCopyPanel();
        toast('↺ 已还原为默认模板文案');
      };
    }

    panel.querySelectorAll('[data-copy]').forEach(btn => {
      btn.onclick = () => copyText(btn.dataset.copy);
    });
  }

  function openAiConfigModal(statusNotice = '') {
    const modal = document.getElementById('aiConfigModal');
    if (!modal) return;
    const selProv = document.getElementById('selAiProvider');
    const inpKey = document.getElementById('inpAiApiKey');
    const inpUrl = document.getElementById('inpAiBaseUrl');
    const inpMod = document.getElementById('inpAiModel');
    const statusBox = document.getElementById('aiConnStatusBox');

    if (selProv) selProv.value = aiConfig.provider || 'deepseek';
    if (inpKey) inpKey.value = aiConfig.apiKey || '';
    if (inpUrl) inpUrl.value = aiConfig.baseUrl || AI_PROVIDERS.deepseek.baseUrl;
    if (inpMod) inpMod.value = aiConfig.model || AI_PROVIDERS.deepseek.model;

    const syncModeUI = enabled => {
      const bLocal = document.getElementById('btnModeLocal');
      const bExt = document.getElementById('btnModeExternalAi');
      const fields = document.getElementById('aiExternalFields');
      const btnTest = document.getElementById('btnTestAiConn');
      if (bLocal) bLocal.className = `w-full py-2 px-2 rounded-lg text-xs font-semibold transition text-center ${!enabled ? 'bg-slate-900 text-white shadow-xs' : 'bg-white text-slate-600 hover:text-slate-900'}`;
      if (bExt) bExt.className = `w-full py-2 px-2 rounded-lg text-xs font-semibold transition text-center ${enabled ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:text-slate-900'}`;
      if (fields) fields.classList.toggle('opacity-50', !enabled);
      if (btnTest) btnTest.classList.toggle('invisible', !enabled);
      modal.dataset.tempEnabled = enabled ? '1' : '0';
    };

    syncModeUI(!!aiConfig.enabled || !!statusNotice);
    const bLocal = document.getElementById('btnModeLocal');
    const bExt = document.getElementById('btnModeExternalAi');
    if (bLocal) bLocal.onclick = () => syncModeUI(false);
    if (bExt) bExt.onclick = () => syncModeUI(true);

    if (statusBox) {
      if (statusNotice) {
        statusBox.textContent = statusNotice;
        statusBox.className = 'p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed';
      } else {
        statusBox.className = 'hidden';
      }
    }
    modal.classList.remove('hidden');
  }

  function applyImportedRoles(rawRoles, mode) {
    const camp = getActiveCampaign();
    const fullMode = isFulltimeMode();
    const enriched = normalizeAndEnrichRoles(rawRoles);
    camp.roles = mode === 'append'
      ? (camp.roles || []).concat(enriched)
      : enriched;
    camp.headlineLine1 = `${clean(state.brand.orgName || '星海科技')} · ${fullMode ? '正职热招' : '实习生招募'}`;
    camp.headlineLine2 = inferCampaignHeadline2(camp.roles, fullMode);
    camp._manualHead2 = false;
    camp.heroTags = inferDynamicHeroTags(camp.roles, fullMode);
    ui.stagedScreenshots = [];
    ui.editingRoleIdx = 0;
    ui.activeSlideIdx = 0;
    renderLeftEditor();
    refreshCanvasAndCopy();
  }

  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = rej;
      reader.readAsDataURL(blob);
    });
  }

  function openSmartPasteModal(prefillText = '') {
    const fullMode = isFulltimeMode();
    const mTitle = document.getElementById('modalTitleText');
    const mDesc = document.getElementById('modalDescText');
    const mRadios = document.getElementById('modalModeRadios');
    const btnTpl = document.getElementById('btnFillStdTemplate');
    const ta = document.getElementById('txtRawJDInput');

    if (mTitle) mTitle.textContent = fullMode ? '📝 文字上传（支持一次粘贴单个或多个正职/社招岗位 JD）' : '📝 文字上传（支持一次粘贴单个或多个实习岗位 JD）';
    if (mDesc) mDesc.textContent = '直接粘贴招聘系统中的岗位文字（含职位名称、需求部门、工作职责、任职资格；也可附带官网投递链接），系统会自动剔除招聘人数与水印，生成匹配的亮点标签、总览图、各岗位详情图及多渠道文案。';
    if (mRadios) mRadios.classList.remove('invisible');
    if (btnTpl) btnTpl.classList.add('hidden');
    if (ta) {
      ta.placeholder = fullMode
        ? '职位名称  海外预装商务经理\n需求部门  国际业务发展部\n工作职责\n- 负责自有 App 与全球手机厂商预装合作及商业化拓展...\n任职资格\n- 本科及以上学历，3年以上相关工作经验...\n投递链接：https://careers.example.com/jobs/...'
        : '职位名称  广告算法实习生\n需求部门  新业务模型组\n工作职责\n- 针对广告核心任务（如CTR/CVR预估、出价优化、广告排序），设计、开发并部署基于深度学习的模型...\n任职资格\n- 硕士及以上学历，计算机相关专业...';
    }
    if (prefillText && ta) ta.value = prefillText;
    document.getElementById('pasteModal').classList.remove('hidden');
  }

  // ==========================================================================
  // Self-Hosted Pure-Browser OCR Engine (Zero External CDN, Works on GitHub Pages!)
  // ==========================================================================
  let tesseractScriptPromise = null;
  let browserOcrWorkerPromise = null;
  let activeOcrProgressListener = null;

  function loadTesseractScriptOnce() {
    if (window.Tesseract && typeof window.Tesseract.createWorker === 'function') {
      return Promise.resolve(window.Tesseract);
    }
    if (tesseractScriptPromise) return tesseractScriptPromise;
    tesseractScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('./ocr/tesseract.min.js', window.location.href).href;
      s.async = true;
      s.onload = () => {
        if (window.Tesseract && typeof window.Tesseract.createWorker === 'function') {
          resolve(window.Tesseract);
        } else {
          tesseractScriptPromise = null;
          reject(new Error('网页识图组件加载异常'));
        }
      };
      s.onerror = () => {
        tesseractScriptPromise = null;
        reject(new Error('未找到网页内置识图资源文件'));
      };
      document.head.appendChild(s);
    });
    return tesseractScriptPromise;
  }

  function ensureBrowserOcrWorker() {
    if (browserOcrWorkerPromise) return browserOcrWorkerPromise;
    browserOcrWorkerPromise = (async () => {
      try {
        const Tess = await loadTesseractScriptOnce();
        const ocrBaseUrl = new URL('./ocr/', window.location.href).href.replace(/\/$/, '');
        const worker = await Tess.createWorker('chi_sim+eng', 1, {
          workerBlobURL: false,
          workerPath: `${ocrBaseUrl}/ocr_worker.js`,
          corePath: ocrBaseUrl,
          langPath: `${ocrBaseUrl}/__local_lang__`,
          logger: msg => {
            if (typeof activeOcrProgressListener === 'function' && msg) {
              activeOcrProgressListener(msg);
            }
          }
        });
        // Crucial: PSM 6 reads two-column JD screenshots row-by-row left-to-right instead of splitting columns vertically!
        await worker.setParameters({ tessedit_pageseg_mode: '6' });
        return worker;
      } catch (err) {
        browserOcrWorkerPromise = null;
        throw err;
      }
    })();
    return browserOcrWorkerPromise;
  }

  // Precomputed luminance curve: strips faint #DE+#E0 diagonal watermarks to pure white (255)
  // and crisply darkens light-gray (#777-#999) left-column JD labels ("职位名称", "需求部门", etc.)!
  const OCR_PIXEL_LUT = (() => {
    const lut = new Uint8Array(256);
    for (let lum = 0; lum < 256; lum++) {
      if (lum >= 222) {
        lut[lum] = 255;
      } else if (lum <= 108) {
        lut[lum] = Math.max(0, Math.floor(lum * 0.35));
      } else {
        const norm = (lum - 108) / 114.0;
        lut[lum] = Math.min(255, Math.max(0, Math.round(Math.pow(norm, 1.85) * 238.0)));
      }
    }
    return lut;
  })();

  function preprocessImageForBrowserOcr(dataUrl, cropBox = null) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        try {
          const fullW = img.naturalWidth || img.width || 800;
          const fullH = img.naturalHeight || img.height || 600;
          const sx = cropBox ? Math.round(fullW * cropBox.rx) : 0;
          const sy = cropBox ? Math.round(fullH * cropBox.ry) : 0;
          const sw = cropBox ? Math.max(80, Math.round(fullW * cropBox.rw)) : fullW;
          const sh = cropBox ? Math.max(40, Math.round(fullH * cropBox.rh)) : fullH;

          let scale = cropBox && cropBox.minScale ? cropBox.minScale : (sw < 1600 ? 2.4 : (sw < 2200 ? 1.8 : 1.0));
          if (Math.max(sw * scale, sh * scale) > 3300) {
            scale = 3300 / Math.max(sw, sh);
          }
          const pad = 36;
          const cw = Math.round(sw * scale) + pad * 2;
          const ch = Math.round(sh * scale) + pad * 2;
          const c = document.createElement('canvas');
          c.width = cw;
          c.height = ch;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, cw, ch);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, pad, pad, Math.round(sw * scale), Math.round(sh * scale));

          const imgData = ctx.getImageData(0, 0, cw, ch);
          const d = imgData.data;
          for (let i = 0, len = d.length; i < len; i += 4) {
            const lum = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
            const v = OCR_PIXEL_LUT[lum];
            d[i] = v;
            d[i + 1] = v;
            d[i + 2] = v;
            d[i + 3] = 255;
          }
          ctx.putImageData(imgData, 0, 0);
          resolve(c.toDataURL('image/png'));
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function normalizeBrowserOcrText(rawText) {
    if (!rawText) return '';
    const lines = String(rawText).replace(/\r\n/g, '\n').split('\n');
    const cleanedLines = [];

    for (let rawLine of lines) {
      let s = rawLine
        .replace(/[A-Za-z0-9._-]*@[a-z0-9.-]+\.[a-z]{2,}/gi, '')
        .trim();
      if (!s) continue;

      // Collapse spaces inserted by OCR between CJK characters & CJK punctuation
      for (let pass = 0; pass < 3; pass++) {
        s = s.replace(/([\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])[ \t]+(?=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])/g, '$1');
      }
      s = s
        .replace(/([，。、：；（）【】《》「」])[ \t]+/g, '$1')
        .replace(/[ \t]+([，。、：；（）【】《》「」])/g, '$1')
        .replace(/《([^《》\n）)]{1,24})[)）]/g, '（$1）')
        .replace(/[（(]([^（()\n》]{1,24})》/g, '（$1）')
        // Normalize gray JD table headers & headcount suffixes
        .replace(/^(?:职[立位]|眼位|即位|联位|岗位).{0,2}[名各]?[称丈你利玖栋移]?[:：。，、”"“'‘·.\s]+/, '职位名称 ')
        .replace(/^.{1,2}求部[门们口][:：。，、”"“'‘·.\s]*/, '需求部门 ')
        .replace(/^(?:工作|岗位)[职吕][责贵青][:：。，、”"“'‘·.\s]*/, '工作职责 ')
        .replace(/^任职(?:[资次][格恪枚属]|要[求来])[:：。，、”"“'‘·.\s]*/, '任职资格 ')
        .replace(/招.{0,2}人[数教下][:：。，.\s]*[0-9Il|]+\s*人?/g, '')
        // Normalize common CJK/English OCR stroke confusions in tech/ops JDs
        .replace(/买习生|头习生|实刁生|实习主/g, '实习生')
        .replace(/职位名称\s*[<cC“"'‘]?\s*端(?=产品|运营|业务|用户)/g, '职位名称 C端')
        .replace(/^[<cC“"'‘]?\s*端(?=产品|运营|业务|用户)/, 'C端')
        .replace(/([\u4e00-\u9fff])[ \t]*\/[ \t]*(?=[\u4e00-\u9fff])/g, '$1/')
        .replace(/([\u4e00-\u9fffA-Za-z0-9])[ \t]*:[ \t]*(?=[\u4e00-\u9fffA-Za-z])/g, '$1：')
        .replace(/([\u4e00-\u9fff）)])[ \t]*;[ \t]*/g, '$1；')
        .replace(/\bA\s*[|l1]\s*(?=产品|技术|智能|大模型|算法|应用|方向|语)/g, 'AI ')
        .replace(/\bAl\b(?=\s*(?:native|Native|产品|大模型|智能|算法|Coding))/g, 'AI')
        .replace(/模型(?:迁|选|送)代/g, '模型迭代')
        .replace(/策略(?:迁|选|送)代/g, '策略迭代')
        .replace(/(?:播|括)建自动化/g, '搭建自动化')
        .replace(/构建(?:恤羡|于益|覆羡)/g, '构建覆盖')
        .replace(/定尺目标/g, '定义目标')
        .replace(/(?:逮和辑|逻和辑|远加)性强/g, '逻辑性强')
        .replace(/产品\s*sanse\b/gi, '产品 sense')
        .replace(/\bC\s*T\s*R\s*\/\s*C\s*V\s*R\b/gi, 'CTR/CVR')
        .replace(/\bA\s*\/\s*B\b/g, 'A/B')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();

      if (!s) continue;

      // Fix leading hyphen '-' misread as CJK '一' before common JD verbs
      if (/^一(?=[\u4e00-\u9fff])/.test(s) && !/^一(?:般|定|致|流|线|站|体|直|起|些|种|下|周|月|年|个|面|轮|经|旦|切|律|同|并|共|览|图|键)/.test(s)) {
        s = '- ' + s.slice(1);
      }
      s = s.replace(/^((?:工作职责|岗位职责|任职资格|任职要求)[:：\s]*)一(?=[\u4e00-\u9fff])/, '$1- ');

      cleanedLines.push(s);
    }
    return cleanedLines.join('\n');
  }

  function extractTitleFromTopLeftHeaderOcr(headerNormTxt) {
    if (!headerNormTxt) return '';
    const lines = headerNormTxt.split('\n').map(l => l.trim()).filter(Boolean);
    for (const ln of lines) {
      if (/^职位名称/.test(ln)) {
        const rest = stripLeadingTitleLabel(ln.replace(/^职位名称[:：\s]*/, ''));
        if (rest && !isInvalidAsJobTitle(rest)) return rest;
      }
    }
    // If "职位名称" label was partially obscured, grab the line right above "需求部门" / "工作职责"
    const deptIdx = lines.findIndex(l => /^(需求部门|所属部门|工作职责|岗位职责)/.test(l));
    const searchSlice = deptIdx > 0 ? lines.slice(0, deptIdx) : lines.slice(0, 2);
    for (const ln of searchSlice) {
      const cand = stripLeadingTitleLabel(ln);
      if (cand && cand.length >= 2 && cand.length <= 28 && !isInvalidAsJobTitle(cand)) {
        return cand;
      }
    }
    return '';
  }

  function setOcrProgressUi(text) {
    ui.ocrStatusText = text;
    const el = document.getElementById('ocrLiveProgressBox');
    if (el) el.textContent = text;
  }

  async function runPureBrowserOcr(stagedList) {
    setOcrProgressUi('⏳ 正在加载网页内置识图引擎…');
    activeOcrProgressListener = msg => {
      if (!msg || !msg.status) return;
      const pct = Math.round((msg.progress || 0) * 100);
      if (msg.status.includes('loading') || msg.status.includes('initializing')) {
        setOcrProgressUi(`⏳ 正在准备中英文识图模型（${pct}%）…`);
      } else if (msg.status === 'recognizing text') {
        setOcrProgressUi(`🔍 正在识别截图文字（${pct}%）…`);
      }
    };

    try {
      const worker = await ensureBrowserOcrWorker();
      const chunks = [];
      for (let i = 0; i < stagedList.length; i++) {
        const prefix = stagedList.length > 1 ? `（第 ${i + 1}/${stagedList.length} 张）` : '';
        setOcrProgressUi(`🔍 正在识别截图${prefix}…`);
        activeOcrProgressListener = msg => {
          if (msg && msg.status === 'recognizing text') {
            const pct = Math.round((msg.progress || 0) * 100);
            setOcrProgressUi(`🔍 正在识别截图${prefix} ${pct}%…`);
          }
        };
        const prepped = await preprocessImageForBrowserOcr(stagedList[i].dataUrl);
        const res = await worker.recognize(prepped);
        const rawTxt = (res && res.data && res.data.text) ? res.data.text : '';
        let normTxt = normalizeBrowserOcrText(rawTxt);

        // Precision Pass 2: If first-row "职位名称" was skipped due to far-right "招聘人数 1" gap,
        // crop top-left 64% x 28% at 3x magnification to isolate "职位名称 <岗位名>" cleanly!
        const titleMatch = normTxt.match(/(?:^|\n)职位名称[ \t]+([^\n]+)/);
        const hasValidTitle = !!(titleMatch && titleMatch[1] && !isInvalidAsJobTitle(titleMatch[1]));
        if (!hasValidTitle) {
          setOcrProgressUi(`🎯 正在精准提取表头岗位名称${prefix}…`);
          activeOcrProgressListener = null;
          const headerCrop = await preprocessImageForBrowserOcr(stagedList[i].dataUrl, {
            rx: 0, ry: 0, rw: 0.64, rh: 0.28, minScale: 3.0
          });
          const hRes = await worker.recognize(headerCrop);
          const hNorm = normalizeBrowserOcrText((hRes && hRes.data && hRes.data.text) ? hRes.data.text : '');
          const recoveredTitle = extractTitleFromTopLeftHeaderOcr(hNorm);
          if (recoveredTitle) {
            normTxt = `职位名称 ${recoveredTitle}\n${normTxt.replace(/^职位名称[ \t]*\n?/m, '')}`;
          }
        }

        if (normTxt) chunks.push(normTxt);
      }
      return chunks;
    } finally {
      activeOcrProgressListener = null;
    }
  }

  async function stageImageBlobs(blobs) {
    if (!blobs.length) return;
    const items = await Promise.all(blobs.map(async (b, i) => ({
      name: b.name || `shot_${Date.now()}_${i}.png`,
      dataUrl: await blobToDataUrl(b)
    })));
    ui.stagedScreenshots = ui.stagedScreenshots.concat(items);
    renderLeftEditor();
    toast(`📸 已导入截图（共 ${ui.stagedScreenshots.length} 张），点击「识别」即可自动提炼成图！`);
    // Pre-warm pure browser OCR worker in background when local helper isn't active
    if (!ui.serverOnline) {
      ensureBrowserOcrWorker().catch(() => {});
    }
  }

  async function readScreenshotFromClipboardButton() {
    if (!navigator.clipboard || !navigator.clipboard.read) {
      toast('💡 请直接按键盘 Ctrl+V / Cmd+V 粘贴剪贴板中的截图！');
      return;
    }
    try {
      const clipItems = await navigator.clipboard.read();
      const imgBlobs = [];
      for (const item of clipItems) {
        const imgType = item.types.find(t => t.startsWith('image/'));
        if (imgType) imgBlobs.push(await item.getType(imgType));
      }
      if (imgBlobs.length) {
        await stageImageBlobs(imgBlobs);
      } else {
        toast('⚠️ 剪贴板中未检测到图片，请先截图后再点，或直接按 Ctrl+V / Cmd+V');
      }
    } catch (_) {
      toast('💡 浏览器权限提示：直接在页面空白处按 Ctrl+V / Cmd+V 即可粘贴截图！');
    }
  }

  async function runOcrOnStaged(mode = 'replace') {
    if (!ui.stagedScreenshots.length || ui.ocrBusy) return;
    const count = ui.stagedScreenshots.length;

    ui.ocrBusy = true;
    ui.ocrStatusText = `🔍 正在智能识别 ${count} 张截图文字…`;
    renderLeftEditor();

    try {
      // Tier 1: Fast native OS OCR when local helper is reachable
      if (ui.serverOnline) {
        toast(`🔍 正在智能识别 ${count} 张截图文字…`);
        try {
          const resp = await fetch(`${ui.apiBase}/api/ocr-jd`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ images: ui.stagedScreenshots })
          });
          if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
            const parsedRoles = await resp.json();
            const hasRealLines = Array.isArray(parsedRoles) && parsedRoles.length > 0 && parsedRoles.some(r => Array.isArray(r.rawLines) && r.rawLines.length > 0);
            if (hasRealLines) {
              ui.ocrBusy = false;
              applyImportedRoles(parsedRoles, mode);
              toast(`🎉 成功识别 ${parsedRoles.length} 个岗位，已自动提取亮点标签与全套海报文案！`);
              return;
            }
          }
        } catch (err) {
          console.warn('Local OCR unreachable, switching to built-in browser OCR:', err);
          ui.serverOnline = false;
          updateServerBadge();
        }
      }

      // Tier 2: Pure-Browser Self-Hosted Chinese + English OCR Engine (Works directly in browser!)
      toast(`🔍 正在网页内智能识别截图文字（约需 3～6 秒）…`);
      const textChunks = await runPureBrowserOcr(ui.stagedScreenshots);
      const combinedText = textChunks.filter(Boolean).join('\n\n').trim();
      if (combinedText) {
        ui.ocrBusy = false;
        const normalizedForRoles = textChunks
          .map(t => (/职位名称/.test(t) ? t : `职位名称 \n${t}`))
          .join('\n\n');
        const newRoles = parseRawJDTextToRoles(textChunks.length > 1 ? normalizedForRoles : combinedText);
        applyImportedRoles(newRoles, mode);
        toast(`🎉 成功识别 ${newRoles.length} 个岗位，已自动匹配海报模版与全套文案！`);
        return;
      }
    } catch (ocrErr) {
      console.warn('Browser OCR fallback triggered:', ocrErr);
    } finally {
      ui.ocrBusy = false;
      ui.ocrStatusText = '';
      renderLeftEditor();
    }

    const previewStrip = document.getElementById('modalImgPreviews');
    previewStrip.innerHTML = '';
    ui.stagedScreenshots.forEach(item => {
      const img = document.createElement('img');
      img.src = item.dataUrl;
      img.className = 'h-24 rounded-lg border border-slate-200 object-contain bg-white';
      previewStrip.appendChild(img);
    });
    openSmartPasteModal();
    toast('⚠️ 截图画面较模糊未能识别出清晰文字，可粘贴文字直接解析');
  }

  async function handleScreenshotUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    await stageImageBlobs(files);
    await runOcrOnStaged('replace');
  }

  function downloadCanvasPNG(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function downloadAllSlides() {
    const slides = getSlideList();
    const offCanvas = document.createElement('canvas');
    toast(`📦 正在导出全套 ${slides.length} 张超清 PNG 海报…`);
    for (let i = 0; i < slides.length; i++) {
      renderToCanvas(offCanvas, slides[i]);
      const safeName = `${String(i + 1).padStart(2, '0')}_${slides[i].label.replace(/[·\s/\\]+/g, '_')}.png`;
      downloadCanvasPNG(offCanvas, safeName);
      await new Promise(r => setTimeout(r, 260));
    }
    toast(`✅ 全套 ${slides.length} 张高清海报导出完成！`);
  }

  function downloadFullCopyMarkdown() {
    const c = generateAllChannelCopy();
    const md = [
      `# ${clean(state.brand.orgName)} · 宣发文案全案`,
      ``,
      `## 一、小红书文案`,
      `### 备选标题`,
      ...c.xhsTitles.map((t, i) => `${i + 1}. ${t}`),
      ``,
      `### 正文`,
      c.xhsBody,
      ``,
      `### 评论区置顶话术`,
      c.xhsPin,
      ``,
      `---`,
      `## 二、微信群 / 校友内推群快讯`,
      c.wechatGroup,
      ``,
      `---`,
      `## 三、微信朋友圈防折叠文案`,
      c.moments,
      ...(c.hrKit ? [
        ``,
        `---`,
        `## 四、招聘全链路配套话术`,
        `### 1. 收到简历自动回复邮件`,
        c.hrKit.autoReply,
        ``,
        `### 2. 微信加好友申请语`,
        c.hrKit.wechatAdd,
        ``,
        `### 3. 一面邀约话术`,
        c.hrKit.interviewInvite
      ] : [])
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${clean(state.brand.orgName)}_宣发文案包.md`;
    a.click();
    toast('📄 宣发文案 .md 文件已导出！');
  }

  function refreshCanvasAndCopy() {
    persistState();
    renderSlideStrip();
    const slides = getSlideList();
    const curSlide = slides[ui.activeSlideIdx] || slides[0];
    const canvas = document.getElementById('posterCanvas');
    if (canvas) {
      if (ui.format === 'wechat_long') {
        canvas.className = 'rounded-xl shadow-md bg-white canvas-fit-long';
      } else {
        canvas.className = 'rounded-xl shadow-md bg-white canvas-fit-standard my-auto';
      }
      renderToCanvas(canvas, curSlide);
      document.getElementById('canvasDimLabel').textContent = `${canvas.width} × ${canvas.height} px`;
    }
    renderRightCopyPanel();
  }

  function syncFormatButtons() {
    document.querySelectorAll('[data-format]').forEach(btn => {
      const active = btn.dataset.format === ui.format;
      btn.className = `w-full h-9 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
        active
          ? 'bg-slate-900 text-white shadow-xs'
          : 'bg-white text-slate-600 border border-slate-200/80 hover:text-slate-900 hover:bg-slate-50'
      }`;
    });
  }

  function syncScenarioButtons() {
    document.querySelectorAll('[data-scenario]').forEach(btn => {
      const active = btn.dataset.scenario === state.activeScenario;
      btn.className = `w-full h-8 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap ${
        active
          ? 'bg-blue-600 text-white shadow-xs'
          : 'bg-white text-slate-700 border border-slate-200/70 hover:bg-slate-50'
      }`;
    });
  }

  function syncCopyTabButtons() {
    document.querySelectorAll('[data-copy-tab]').forEach(btn => {
      const active = btn.dataset.copyTab === ui.copyChannel;
      btn.className = `w-full h-8 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap ${
        active
          ? 'bg-slate-900 text-white shadow-xs'
          : 'bg-white text-slate-600 border border-slate-200/80 hover:text-slate-900 hover:bg-slate-50'
      }`;
    });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
  }

  // ==========================================================================
  // Boot
  // ==========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-scenario]').forEach(btn => {
      btn.onclick = () => {
        state.activeScenario = btn.dataset.scenario;
        ui.editingRoleIdx = 0;
        ui.activeSlideIdx = 0;
        ui.stagedScreenshots = [];
        syncScenarioButtons();
        renderLeftEditor();
        refreshCanvasAndCopy();
      };
    });

    document.querySelectorAll('[data-format]').forEach(btn => {
      btn.onclick = () => {
        ui.format = btn.dataset.format;
        ui.activeSlideIdx = 0;
        syncFormatButtons();
        refreshCanvasAndCopy();
        const wrap = document.getElementById('canvasStageWrapper');
        if (wrap) wrap.scrollTop = 0;
      };
    });

    document.querySelectorAll('[data-copy-tab]').forEach(btn => {
      btn.onclick = () => {
        ui.copyChannel = btn.dataset.copyTab;
        syncCopyTabButtons();
        renderRightCopyPanel();
      };
    });

    document.getElementById('btnResetPreset').onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      state = JSON.parse(JSON.stringify(window.DEFAULT_CAMPAIGN_DATA));
      ui.stagedScreenshots = [];
      ui.editingRoleIdx = 0;
      ui.activeSlideIdx = 0;
      syncScenarioButtons();
      renderLeftEditor();
      refreshCanvasAndCopy();
      toast('↺ 已恢复预置默认模板！');
    };

    document.getElementById('inpOrgName').oninput = e => { state.brand.orgName = e.target.value; refreshCanvasAndCopy(); };
    document.getElementById('inpLocation').oninput = e => { state.brand.location = e.target.value; refreshCanvasAndCopy(); };
    document.getElementById('inpRedact').oninput = e => {
      state.brand.redactedKeywords = e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean);
      (state.recruitment?.roles || []).forEach(r => { if (!r._manualTags) r.tags = generateSmartTagsForRole(r, r._tagVariant || 0, false); });
      (state.fulltime?.roles || []).forEach(r => { if (!r._manualTags) r.tags = generateSmartTagsForRole(r, r._tagVariant || 0, true); });
      renderLeftEditor();
      refreshCanvasAndCopy();
    };
    document.getElementById('chkShowLogo').onchange = e => { state.brand.showLogo = e.target.checked; refreshCanvasAndCopy(); };
    document.getElementById('chkHideHC').onchange = e => { state.brand.hideHeadcount = e.target.checked; refreshCanvasAndCopy(); };

    document.getElementById('fileLogoUpload').onchange = e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          imgCache['brand_logo'] = im;
          state.brand.showLogo = true;
          document.getElementById('chkShowLogo').checked = true;
          refreshCanvasAndCopy();
          toast('✅ 已切换为自定义品牌 Logo！');
        };
        im.src = r.result;
      };
      r.readAsDataURL(f);
    };

    document.getElementById('btnDownloadCurrent').onclick = () => {
      const slides = getSlideList();
      const cur = slides[ui.activeSlideIdx] || slides[0];
      const canvas = document.getElementById('posterCanvas');
      downloadCanvasPNG(canvas, cur.label.replace(/[·\s/\\]+/g, '_') + '.png');
      toast('✅ 当前高清海报已下载！');
    };
    document.getElementById('btnDownloadAll').onclick = downloadAllSlides;
    document.getElementById('btnDownloadCopyMd').onclick = downloadFullCopyMarkdown;

    const btnPolish = document.getElementById('btnAiPolishCopy');
    if (btnPolish) btnPolish.onclick = aiPolishCurrentCopy;

    const btnOpenAi = document.getElementById('btnOpenAiConfig');
    if (btnOpenAi) btnOpenAi.onclick = () => openAiConfigModal();
    const btnCloseAi = document.getElementById('btnCloseAiModal');
    if (btnCloseAi) btnCloseAi.onclick = () => document.getElementById('aiConfigModal').classList.add('hidden');

    const btnOpenPort = document.getElementById('btnOpenPortableModal');
    if (btnOpenPort) {
      btnOpenPort.onclick = () => {
        const zipCard = document.getElementById('fullZipDownloadCard');
        const webappCard = document.getElementById('webappZipDownloadCard');
        if (zipCard) zipCard.classList.toggle('hidden', !ui.serverOnline);
        if (webappCard) webappCard.classList.toggle('hidden', !ui.serverOnline);
        document.getElementById('portableModal').classList.remove('hidden');
      };
    }
    const btnClosePort = document.getElementById('btnClosePortableModal');
    if (btnClosePort) btnClosePort.onclick = () => document.getElementById('portableModal').classList.add('hidden');

    const btnDlHtml = document.getElementById('btnDlSingleHtml');
    if (btnDlHtml) {
      btnDlHtml.onclick = () => {
        if (ui.serverOnline) {
          const a = document.createElement('a');
          a.href = `${ui.apiBase}/免安装单文件版_宣发工作台.html`;
          a.download = '免安装单文件版_宣发工作台.html';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          toast('✅ 免安装单文件版 (.html) 已开始下载！');
        } else {
          const blob = new Blob(['<!DOCTYPE html>\n' + document.documentElement.outerHTML], { type: 'text/html;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = '免安装单文件版_宣发工作台.html';
          a.click();
          toast('✅ 免安装单文件版 (.html) 已导出！');
        }
      };
    }

    const selProv = document.getElementById('selAiProvider');
    if (selProv) {
      selProv.onchange = e => {
        const p = AI_PROVIDERS[e.target.value];
        if (p && e.target.value !== 'custom') {
          document.getElementById('inpAiBaseUrl').value = p.baseUrl;
          document.getElementById('inpAiModel').value = p.model;
        }
        document.getElementById('aiConfigModal').dataset.tempEnabled = '1';
        document.getElementById('btnModeExternalAi')?.click();
      };
    }

    const btnVis = document.getElementById('btnToggleKeyVis');
    if (btnVis) {
      btnVis.onclick = () => {
        const inp = document.getElementById('inpAiApiKey');
        if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
      };
    }

    const btnTestAi = document.getElementById('btnTestAiConn');
    if (btnTestAi) {
      btnTestAi.onclick = async () => {
        const statusBox = document.getElementById('aiConnStatusBox');
        const tmpCfg = {
          baseUrl: document.getElementById('inpAiBaseUrl').value.trim(),
          model: document.getElementById('inpAiModel').value.trim(),
          apiKey: document.getElementById('inpAiApiKey').value.trim()
        };
        statusBox.textContent = '⏳ 正在向模型发送握手测试请求…';
        statusBox.className = 'p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs';
        try {
          const reply = await callExternalLLM('你是一个助手。', '请只回复“连接成功”四个字', 0.1, tmpCfg);
          statusBox.textContent = `✅ 接口连通正常！模型响应：「${reply.slice(0, 24)}」`;
          statusBox.className = 'p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium';
        } catch (err) {
          statusBox.textContent = `❌ 连接未通过：${err.message || '请检查 API Key、接口地址或模型名称是否正确'}`;
          statusBox.className = 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed';
        }
      };
    }

    const btnSaveAi = document.getElementById('btnSaveAiConfig');
    if (btnSaveAi) {
      btnSaveAi.onclick = () => {
        const modal = document.getElementById('aiConfigModal');
        const wantEnable = modal.dataset.tempEnabled === '1';
        const keyVal = document.getElementById('inpAiApiKey').value.trim();
        const urlVal = document.getElementById('inpAiBaseUrl').value.trim();
        const modVal = document.getElementById('inpAiModel').value.trim();
        const provVal = document.getElementById('selAiProvider').value;

        if (wantEnable && !keyVal) {
          toast('⚠️ 开启外部大模型需要粘贴 API Key（如暂不使用可切回「本地免 API 模式」）');
          return;
        }
        aiConfig = {
          enabled: wantEnable && !!keyVal,
          provider: provVal,
          baseUrl: urlVal,
          model: modVal,
          apiKey: keyVal
        };
        saveAiConfig();
        modal.classList.add('hidden');
        toast(aiConfig.enabled ? `🟢 已启用外部大模型（${AI_PROVIDERS[provVal]?.label || modVal}）！` : '⚡ 已切换回「本地免 API 模式」（免费断网可用）');
      };
    }

    const btnFillTpl = document.getElementById('btnFillStdTemplate');
    if (btnFillTpl) {
      btnFillTpl.onclick = () => {
        document.getElementById('txtRawJDInput').value = getStandardPRTemplate(state.activeScenario);
        toast('📋 已填入标准 4 要素模板，改几个词即可直接生成！');
      };
    }

    document.getElementById('btnCloseModal').onclick = () => document.getElementById('pasteModal').classList.add('hidden');
    document.getElementById('btnConfirmParseJD').onclick = () => {
      const raw = document.getElementById('txtRawJDInput').value.trim();
      if (!raw) { toast('⚠️ 请先粘贴文字内容'); return; }
      ui.aiCopyOverrides = {};
      const mode = document.querySelector('input[name="parseImportMode"]:checked')?.value || 'replace';
      const newRoles = parseRawJDTextToRoles(raw);
      applyImportedRoles(newRoles, mode);
      document.getElementById('pasteModal').classList.add('hidden');
      toast(`🎉 解析完成！已生成 ${getActiveCampaign().roles.length} 个岗位及全套海报文案`);
    };

    // Universal Windows (Ctrl+V) & Mac (Cmd+V) Clipboard Screenshot & Text Paste
    window.addEventListener('paste', async e => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles = items
        .filter(it => it.type && it.type.startsWith('image/'))
        .map(it => it.getAsFile())
        .filter(Boolean);

      if (imgFiles.length) {
        e.preventDefault();
        await stageImageBlobs(imgFiles);
        return;
      }

      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        const pastedTxt = (e.clipboardData?.getData('text/plain') || '').trim();
        if (/职位名称|工作职责|岗位职责|任职资格|任职要求/.test(pastedTxt)) {
          e.preventDefault();
          openSmartPasteModal(pastedTxt);
          toast('📝 已捕获剪贴板中的 JD 文字，点击「立即解析生成」即可！');
        }
      }
    });

    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', async e => {
      const files = Array.from(e.dataTransfer?.files || []).filter(f => f.type.startsWith('image/'));
      if (files.length) {
        e.preventDefault();
        await stageImageBlobs(files);
      }
    });

    syncScenarioButtons();
    syncFormatButtons();
    syncCopyTabButtons();
    updateAiHeaderBadge();

    preloadAssets(() => {
      renderLeftEditor();
      refreshCanvasAndCopy();
    });
  });
})();

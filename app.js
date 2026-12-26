(() => {
  "use strict";

  // =========================================================================
  // 常量与默认配置
  // =========================================================================

  const STORAGE_KEY_REAL = "equity_curve_real_v1";
  const MAX_SIM_TRADES = 20000;
  const MAX_CHART_POINTS = 480;
  const MAX_EQUITY_CAP = 1e15; // 1,000T 安全展示上限，防止指数复利溢出为 Infinity/NaN
  const MAX_INPUT_VALUE = 1e12;
  const MAX_TIME_VALUE = 10000;
  const MAX_HORIZON_DAYS = 365 * 1000;
  const SUB_CENT_THRESHOLD = 0.005; // 低于半美分时按 0.00 处理并视为归零/爆仓

  const DEFAULT_SIM_PARAMS = {
    initialCapital: 10000,
    winType: "pct_current",
    winValue: 4,
    lossType: "pct_current",
    lossValue: 2,
    winRate: 45,
    durationValue: 6,
    durationUnit: "month",
    freqValue: 5,
    freqUnit: "week",
  };

  const UNIT_TO_DAYS = {
    day: 1,
    week: 7,
    month: 30,
    year: 365,
  };

  const CURRENCY_FMT = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const INT_FMT = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });

  // =========================================================================
  // 多语言文案字典（默认英文 en，可即时切换至简体中文 zh）
  // =========================================================================

  const I18N = {
    en: {
      htmlLang: "en",
      meta: {
        title: "Live Equity Curve & Simulation Calculator",
        description:
          "Clean, fast, client-side trading equity curve calculator and simulator. Run Monte Carlo simulations with custom win rate, reward-to-risk, and trading frequency, or track real trades with live equity curves and drawdown metrics.",
        keywords:
          "trading equity curve,equity curve simulator,Monte Carlo trading simulator,win rate calculator,max drawdown calculator,trade log,risk management,reward to risk ratio",
        ogLocale: "en_US",
        ogSiteName: "Live Equity Curve & Simulation Calculator",
        ogTitle: "Live Equity Curve & Simulation Calculator",
        ogDescription:
          "Simulate trading equity curves using Monte Carlo probability modeling or log real trades to monitor live balance, total return, and maximum drawdown.",
        twitterTitle: "Live Equity Curve & Simulation Calculator",
        twitterDescription:
          "Free client-side Monte Carlo equity curve simulator and real trade performance tracker.",
      },
      header: {
        title: "Live Equity Curve & Simulation Calculator",
        subtitle:
          "Log your real trades to track your equity curve and drawdown, or stress-test a strategy with Monte Carlo simulation.",
        langAria: "Language switcher",
        modeAria: "Calculation mode",
        tabSim: "Simulation Mode",
        tabReal: "Real Trade Log",
      },
      units: {
        pct_current: "% Current Equity",
        pct_initial: "% Initial Capital",
        fixed: "Fixed Amount",
        pct_current_short: "% cur.",
        pct_initial_short: "% init.",
        day: "Days",
        week: "Weeks",
        month: "Months",
        year: "Years",
        per_day: "Per Day",
        per_week: "Per Week",
        per_month: "Per Month",
        freqSuffix: "trades",
      },
      sim: {
        asideAria: "Simulation parameters",
        heading: "Parameters",
        reset: "Reset Defaults",
        initialCapital: "Initial Capital",
        avgWin: "Avg. Win per Trade",
        avgWinTypeAria: "Average win calculation type",
        avgLoss: "Avg. Loss per Trade",
        avgLossTypeAria: "Average loss calculation type",
        winRate: "Win Rate",
        winRateSliderAria: "Win rate slider",
        duration: "Time Horizon",
        durationUnitAria: "Time horizon unit",
        frequency: "Trade Frequency",
        freqUnitAria: "Trade frequency period",
        runBtn: "Re-simulate",
        kpiAria: "Simulation summary metrics",
        kpiFinal: "Ending Capital",
        kpiFinalSub: (val) => `Initial ${val}`,
        kpiReturn: "Total Return",
        kpiReturnSub: (val) => `Total PnL ${val}`,
        kpiDd: "Max Drawdown",
        kpiDdSub: (val) => `Peak drop ${val}`,
        chartHeading: "Simulated Equity Curve",
        chartAria: "Monte Carlo simulated equity curve chart",
        chartFallback: "Unable to load the chart library. Please check your connection and refresh.",
        xaxisAria: "X-axis display mode",
        xaxisTrade: "Trades",
        xaxisTime: "Timeline",
        baseline: "Baseline",
        datasetEquity: "Equity",
        datasetBaseline: "Initial Capital",
        xTitleTrade: "Trades",
        xTitleTime: "Timeline",
        liquidatedBadge: (n) => `Liquidated · Trade #${INT_FMT.format(n)}`,
        overflowBadge: (n) => `Display cap reached · Trade #${INT_FMT.format(n)}`,
        metaAria: "Additional statistics",
        statTrades: "Executed / Planned",
        statWl: "Wins / Losses",
        statWlVal: (w, l) => `${INT_FMT.format(w)}W / ${INT_FMT.format(l)}L`,
        statWr: "Actual Win Rate",
        statRr: "Reward : Risk",
        statEv: "Expected Value",
        totalTradesEmpty: "Estimated total trades: —",
        totalTrades: (n) => `Estimated total trades: ${INT_FMT.format(n)}`,
        totalTradesCapped: (raw, cap) =>
          `Estimated total trades: ${INT_FMT.format(raw)} (capped at ${INT_FMT.format(cap)} per run)`,
        tooltipStart: (date) => `Start · ${date}`,
        tooltipTrade: (n, date) => `Trade #${INT_FMT.format(n)} · ${date}`,
        tooltipBalance: (val) => `Equity: ${val}`,
        tooltipPnl: (val) => `Trade PnL: ${val}`,
        tooltipDd: (val) => `Drawdown: ${val}`,
        tooltipLiquidated: "Status: Account liquidated (0.00)",
        tooltipOverflow: "Status: Stopped at display cap (1,000T)",
        errors: {
          initial: "Initial capital must be at least 1.",
          initialMax: "Initial capital cannot exceed 1T.",
          winVal: "Average win cannot be negative.",
          winValMax: "Average win value is too large.",
          lossVal: "Average loss cannot be negative.",
          lossValMax: "Average loss value is too large.",
          winRate: "Win rate must be between 0% and 100%.",
          duration: "Time horizon must be greater than 0.",
          durationMax: "Time horizon cannot exceed 10,000.",
          freq: "Trade frequency must be greater than 0.",
          freqMax: "Trade frequency cannot exceed 10,000.",
        },
      },
      real: {
        asideAria: "Log a real trade",
        heading: "Log Trade",
        autosave: "Saved locally",
        initialCapital: "Initial Capital",
        direction: "Direction",
        dirAria: "Trade profit or loss direction",
        winBtn: "Profit (+)",
        lossBtn: "Loss (−)",
        pnlLabel: "Trade PnL",
        pnlTypeAria: "Trade PnL unit type",
        pnlPlaceholder: "e.g. 350 or -180",
        noteLabel: "Note (Optional)",
        notePlaceholder: "e.g. Breakout long / Stop out",
        addBtn: "Add Trade",
        kpiAria: "Real trade summary metrics",
        kpiCurrent: "Current Capital",
        kpiCurrentSub: (val) => `Initial ${val}`,
        kpiPnl: "Cumulative PnL",
        kpiPnlSub: (val) => `Total return ${val}`,
        kpiDd: "Max Drawdown",
        kpiDdEmpty: "0 trades · Win rate —",
        kpiDdSub: (n, wr) => `${n === 1 ? "1 trade" : `${INT_FMT.format(n)} trades`} · Win rate ${wr}`,
        chartHeading: "Real Equity Curve",
        chartAria: "Real trade equity curve chart",
        chartFallback: "Unable to load the chart library. Please check your connection and refresh.",
        baseline: "Baseline",
        datasetEquity: "Real Equity",
        datasetBaseline: "Initial Capital",
        xTitleTrade: "Trades",
        depletedBadge: (n) => `Depleted · Trade #${INT_FMT.format(n)}`,
        ledgerHeading: "Trade History",
        countLabel: (n) => (n === 1 ? "1 trade" : `${INT_FMT.format(n)} trades`),
        clearAll: "Clear All",
        clearConfirm: "Confirm Clear?",
        emptyText:
          'No trades recorded yet. Enter a profit or loss on the left and click "Add Trade" to update your equity curve.',
        thInput: "Entry",
        thPnl: "Realized PnL",
        thBalance: "Balance",
        thNote: "Note",
        thAction: "Action",
        deleteBtn: "Delete",
        deleteConfirm: "Confirm?",
        exportBtn: "Export",
        importBtn: "Import",
        importConfirm: (n) => `Replace your current log with ${n} trade(s) from this file?`,
        deleteAria: (n) => `Delete trade #${n}`,
        tooltipStart: "Starting capital (Trade #0)",
        tooltipTrade: (n, note) => (note ? `Trade #${n} · ${note}` : `Trade #${n}`),
        tooltipBalance: (val) => `Equity: ${val}`,
        tooltipPnl: (val) => `Trade PnL: ${val}`,
        tooltipCumPnl: (val) => `Cumulative PnL: ${val}`,
        tooltipDd: (val) => `Drawdown: ${val}`,
        tooltipDepleted: "Status: Account depleted (0.00)",
        errors: {
          initial: "Initial capital must be at least 1.",
          initialMax: "Initial capital cannot exceed 1T.",
          value: "Please enter a valid trade PnL value.",
          import: "This file is not a valid backup. Nothing was changed.",
          valueMax: "Trade PnL value is too large.",
          depleted: "Account is at 0. Delete the last trade or clear all to continue.",
          save: "This browser could not save your log. It will be lost when you close the page.",
        },
      },
      footer: {
        sectionAria: "Methodology notes",
        m1Title: "Monte Carlo Simulation",
        m1Body:
          "Samples each trade outcome independently from your win rate to visualize realistic variance paths. Simulation stops automatically and flags liquidation if equity reaches zero.",
        m2Title: "Maximum Drawdown",
        m2Body:
          "Measures the largest peak-to-trough decline along the equity curve in both percentage and dollar terms, highlighting worst-case historical or simulated downside risk.",
        m3Title: "Local & Private",
        m3Body:
          "All simulations and trade records run purely in your browser. Nothing is uploaded to any server, and your real trade log stays saved locally across refreshes.",
        note: "Note: Simulated outcomes are for mathematical and risk-management reference only and do not constitute financial advice.",
      },
    },
    zh: {
      htmlLang: "zh-CN",
      meta: {
        title: "实盘资金曲线与模拟计算器",
        description:
          "实盘资金曲线与模拟计算器：支持蒙特卡洛随机模拟（自定义胜率、盈亏金额/百分比、交易周期与频率，测算预期资金与最大回撤）与真实交易记录追踪，实时绘制交互式资金曲线图，纯前端本地运行。",
        keywords:
          "交易资金曲线,资金曲线模拟器,蒙特卡洛模拟,交易胜率计算器,最大回撤计算,盈亏比,仓位管理,交易记录追踪",
        ogLocale: "zh_CN",
        ogSiteName: "实盘资金曲线与模拟计算器",
        ogTitle: "实盘资金曲线与模拟计算器",
        ogDescription:
          "通过蒙特卡洛模拟测试不同胜率、盈亏比与交易频率下的资金波动和爆仓风险，或手动记录每一笔真实交易盈亏，实时生成专业资金曲线图。",
        twitterTitle: "实盘资金曲线与模拟计算器",
        twitterDescription: "支持蒙特卡洛随机模拟与真实交易记录追踪的免费在线资金曲线工具。",
      },
      header: {
        title: "实盘资金曲线与模拟计算器",
        subtitle: "记录实盘交易，追踪资金曲线与回撤；或用蒙特卡洛模拟测试你的策略。",
        langAria: "语言切换",
        modeAria: "计算模式切换",
        tabSim: "参数模拟模式",
        tabReal: "真实记录模式",
      },
      units: {
        pct_current: "% 当前资金",
        pct_initial: "% 初始资金",
        fixed: "固定金额",
        pct_current_short: " 当前",
        pct_initial_short: " 初始",
        day: "天",
        week: "周",
        month: "月",
        year: "年",
        per_day: "每天",
        per_week: "每周",
        per_month: "每月",
        freqSuffix: "单",
      },
      sim: {
        asideAria: "模拟参数设置",
        heading: "模拟参数",
        reset: "恢复默认",
        initialCapital: "初始资金",
        avgWin: "平均每单盈利",
        avgWinTypeAria: "平均盈利计算方式",
        avgLoss: "平均每单亏损",
        avgLossTypeAria: "平均亏损计算方式",
        winRate: "胜率",
        winRateSliderAria: "胜率滑块",
        duration: "交易时间跨度",
        durationUnitAria: "时间跨度单位",
        frequency: "交易频率",
        freqUnitAria: "交易频率周期",
        runBtn: "重新模拟",
        kpiAria: "模拟核心结果",
        kpiFinal: "到期剩余资金",
        kpiFinalSub: (val) => `初始本金 ${val}`,
        kpiReturn: "总收益率",
        kpiReturnSub: (val) => `累计盈亏 ${val}`,
        kpiDd: "最大回撤",
        kpiDdSub: (val) => `峰值回落 ${val}`,
        chartHeading: "模拟资金曲线",
        chartAria: "蒙特卡洛模拟资金曲线图",
        chartFallback: "图表库加载失败，请检查网络连接后刷新页面。",
        xaxisAria: "横轴显示方式",
        xaxisTrade: "按笔数",
        xaxisTime: "按时间",
        baseline: "本金线",
        datasetEquity: "账户资金",
        datasetBaseline: "初始本金",
        xTitleTrade: "交易笔数",
        xTitleTime: "模拟时间",
        liquidatedBadge: (n) => `已爆仓 · 第 ${INT_FMT.format(n)} 笔归零`,
        overflowBadge: (n) => `已达显示上限 · 第 ${INT_FMT.format(n)} 笔`,
        metaAria: "补充统计指标",
        statTrades: "执行 / 计划笔数",
        statWl: "实际胜 / 负",
        statWlVal: (w, l) => `${INT_FMT.format(w)} 胜 / ${INT_FMT.format(l)} 负`,
        statWr: "实际胜率",
        statRr: "盈亏比",
        statEv: "单笔理论期望",
        totalTradesEmpty: "预计总交易笔数：—",
        totalTrades: (n) => `预计总交易笔数：${INT_FMT.format(n)} 笔`,
        totalTradesCapped: (raw, cap) =>
          `预计总交易笔数：${INT_FMT.format(raw)} 笔（单次模拟上限 ${INT_FMT.format(cap)} 笔）`,
        tooltipStart: (date) => `起始 · ${date}`,
        tooltipTrade: (n, date) => `第 ${INT_FMT.format(n)} 笔 · ${date}`,
        tooltipBalance: (val) => `账户资金：${val}`,
        tooltipPnl: (val) => `本笔盈亏：${val}`,
        tooltipDd: (val) => `当前回撤：${val}`,
        tooltipLiquidated: "状态：账户爆仓归零",
        tooltipOverflow: "状态：达到安全显示上限（1,000T）",
        errors: {
          initial: "初始资金不能小于 1。",
          initialMax: "初始资金不能超过 1T。",
          winVal: "平均每单盈利不能为负数。",
          winValMax: "平均每单盈利数值过大。",
          lossVal: "平均每单亏损不能为负数。",
          lossValMax: "平均每单亏损数值过大。",
          winRate: "胜率必须在 0% 到 100% 之间。",
          duration: "交易时间跨度必须大于 0。",
          durationMax: "交易时间跨度不能超过 10,000。",
          freq: "交易频率必须大于 0。",
          freqMax: "交易频率不能超过 10,000。",
        },
      },
      real: {
        asideAria: "真实交易记录输入",
        heading: "记录交易",
        autosave: "本地自动保存",
        initialCapital: "初始资金",
        direction: "盈亏方向",
        dirAria: "交易盈亏方向",
        winBtn: "盈利 (+)",
        lossBtn: "亏损 (−)",
        pnlLabel: "本笔盈亏数值",
        pnlTypeAria: "本笔盈亏计量方式",
        pnlPlaceholder: "例如：350 或 -180",
        noteLabel: "备注（可选）",
        notePlaceholder: "例如：突破做多 / 止损离场",
        addBtn: "添加交易记录",
        kpiAria: "真实记录核心统计",
        kpiCurrent: "当前剩余资金",
        kpiCurrentSub: (val) => `初始本金 ${val}`,
        kpiPnl: "累计盈亏",
        kpiPnlSub: (val) => `总收益率 ${val}`,
        kpiDd: "最大回撤",
        kpiDdEmpty: "记录 0 笔 · 胜率 —",
        kpiDdSub: (n, wr) => `记录 ${INT_FMT.format(n)} 笔 · 胜率 ${wr}`,
        chartHeading: "真实资金曲线",
        chartAria: "真实交易记录资金曲线图",
        chartFallback: "图表库加载失败，请检查网络连接后刷新页面。",
        baseline: "本金线",
        datasetEquity: "真实资金",
        datasetBaseline: "初始本金",
        xTitleTrade: "交易笔数",
        depletedBadge: (n) => `账户归零 · 第 ${INT_FMT.format(n)} 笔`,
        ledgerHeading: "交易明细",
        countLabel: (n) => `${INT_FMT.format(n)} 笔`,
        clearAll: "清空全部",
        clearConfirm: "确认清空？",
        emptyText: "暂无交易记录。在左侧输入每笔盈亏金额或百分比并点击“添加交易记录”，曲线将实时更新。",
        thInput: "录入值",
        thPnl: "实际盈亏",
        thBalance: "账户余额",
        thNote: "备注",
        thAction: "操作",
        deleteBtn: "删除",
        deleteConfirm: "确认删除？",
        exportBtn: "导出备份",
        importBtn: "导入备份",
        importConfirm: (n) => `用备份文件里的 ${n} 笔记录替换当前记录？`,
        deleteAria: (n) => `删除第 ${n} 笔交易`,
        tooltipStart: "起始资金（第 0 笔）",
        tooltipTrade: (n, note) => (note ? `第 ${n} 笔 · ${note}` : `第 ${n} 笔`),
        tooltipBalance: (val) => `账户资金：${val}`,
        tooltipPnl: (val) => `本笔盈亏：${val}`,
        tooltipCumPnl: (val) => `累计盈亏：${val}`,
        tooltipDd: (val) => `当前回撤：${val}`,
        tooltipDepleted: "状态：账户归零",
        errors: {
          initial: "初始资金不能小于 1。",
          initialMax: "初始资金不能超过 1T。",
          value: "请输入有效的本笔盈亏数值。",
          import: "这不是有效的备份文件，现有记录未改动。",
          valueMax: "本笔盈亏数值过大。",
          depleted: "账户已归零。请删除导致归零的记录或清空后再录入。",
          save: "浏览器无法保存记录，关闭页面后数据会丢失。",
        },
      },
      footer: {
        sectionAria: "计算说明",
        m1Title: "蒙特卡洛随机模拟",
        m1Body:
          "按输入的胜率独立抽样每笔盈亏，精确呈现相同策略在随机波动下的可能路径。当账户资金归零时自动终止模拟并标记爆仓。",
        m2Title: "最大回撤定义",
        m2Body:
          "统计资金曲线从任意历史最高点到后续最低点的最大下跌幅度（百分比与金额），用于衡量策略承受的极端回撤压力。",
        m3Title: "隐私与本地计算",
        m3Body:
          "所有模拟运算与真实交易记录均在浏览器本地完成，不会上传至任何服务器，刷新页面后真实记录仍会保留。",
        note: "提示：模拟结果仅作数学概率与风险管理参考，不构成任何投资建议。",
      },
    },
  };

  // =========================================================================
  // 应用状态
  // =========================================================================

  const state = {
    lang: "en",
    activeMode: "sim",
    simXAxis: "trade", // "trade" | "time"
    simShowBaseline: true,
    realShowBaseline: true,
    realDirection: "win", // "win" | "loss"
    simErrorKey: null,
    realErrorKey: null,
    lastSimResult: null,
    simChart: null,
    realChart: null,
    clearConfirmTimer: null,
    simInputDebounce: null,
    real: loadRealState(),
  };

  // =========================================================================
  // DOM 缓存
  // =========================================================================

  const dom = {
    // 顶部标题、语言切换、模式切换
    siteTitle: document.getElementById("site-title"),
    siteSubtitle: document.getElementById("site-subtitle"),
    langSwitcher: document.getElementById("lang-switcher"),
    langEnBtn: document.getElementById("lang-en-btn"),
    langZhBtn: document.getElementById("lang-zh-btn"),
    modeSwitcher: document.getElementById("mode-switcher"),
    tabSim: document.getElementById("tab-sim"),
    tabReal: document.getElementById("tab-real"),
    panelSim: document.getElementById("panel-sim"),
    panelReal: document.getElementById("panel-real"),

    // 模拟模式输入
    simAside: document.getElementById("sim-aside"),
    simControlsHeading: document.getElementById("sim-controls-heading"),
    simForm: document.getElementById("sim-form"),
    simResetBtn: document.getElementById("sim-reset-btn"),
    lblSimInitial: document.getElementById("lbl-sim-initial"),
    simInitialCapital: document.getElementById("sim-initial-capital"),
    lblSimWin: document.getElementById("lbl-sim-win"),
    simWinType: document.getElementById("sim-win-type"),
    simWinValue: document.getElementById("sim-win-value"),
    simWinSuffix: document.getElementById("sim-win-suffix"),
    lblSimLoss: document.getElementById("lbl-sim-loss"),
    simLossType: document.getElementById("sim-loss-type"),
    simLossValue: document.getElementById("sim-loss-value"),
    simLossSuffix: document.getElementById("sim-loss-suffix"),
    lblSimWinrate: document.getElementById("lbl-sim-winrate"),
    simWinRateRange: document.getElementById("sim-win-rate-range"),
    simWinRate: document.getElementById("sim-win-rate"),
    simWinRateDisplay: document.getElementById("sim-win-rate-display"),
    lblSimDuration: document.getElementById("lbl-sim-duration"),
    simDurationValue: document.getElementById("sim-duration-value"),
    simDurationUnit: document.getElementById("sim-duration-unit"),
    lblSimFreq: document.getElementById("lbl-sim-freq"),
    simFreqUnit: document.getElementById("sim-freq-unit"),
    simFreqValue: document.getElementById("sim-freq-value"),
    simFreqSuffix: document.getElementById("sim-freq-suffix"),
    simTotalTradesHint: document.getElementById("sim-total-trades-hint"),
    simRunBtnLabel: document.getElementById("sim-run-btn-label"),
    simErrorMsg: document.getElementById("sim-error-msg"),

    // 模拟模式输出
    simKpiGrid: document.getElementById("sim-kpi-grid"),
    lblSimKpiFinal: document.getElementById("lbl-sim-kpi-final"),
    simKpiFinal: document.getElementById("sim-kpi-final"),
    simKpiFinalSub: document.getElementById("sim-kpi-final-sub"),
    lblSimKpiReturn: document.getElementById("lbl-sim-kpi-return"),
    simKpiReturn: document.getElementById("sim-kpi-return"),
    simKpiReturnSub: document.getElementById("sim-kpi-return-sub"),
    lblSimKpiDd: document.getElementById("lbl-sim-kpi-dd"),
    simKpiDd: document.getElementById("sim-kpi-dd"),
    simKpiDdSub: document.getElementById("sim-kpi-dd-sub"),
    simChartHeading: document.getElementById("sim-chart-heading"),
    simStatusBadge: document.getElementById("sim-status-badge"),
    simXAxisGroup: document.getElementById("sim-xaxis-group"),
    simXAxisTrade: document.getElementById("sim-xaxis-trade"),
    simXAxisTime: document.getElementById("sim-xaxis-time"),
    simShowBaseline: document.getElementById("sim-show-baseline"),
    lblSimBaseline: document.getElementById("lbl-sim-baseline"),
    simChartCanvas: document.getElementById("sim-chart"),
    simChartFallback: document.getElementById("sim-chart-fallback"),
    simMetaStats: document.getElementById("sim-meta-stats"),
    dtSimTrades: document.getElementById("dt-sim-trades"),
    dtSimWl: document.getElementById("dt-sim-wl"),
    dtSimWr: document.getElementById("dt-sim-wr"),
    dtSimRr: document.getElementById("dt-sim-rr"),
    dtSimEv: document.getElementById("dt-sim-ev"),
    simStatTrades: document.getElementById("sim-stat-trades"),
    simStatWl: document.getElementById("sim-stat-wl"),
    simStatWr: document.getElementById("sim-stat-wr"),
    simStatRr: document.getElementById("sim-stat-rr"),
    simStatEv: document.getElementById("sim-stat-ev"),

    // 真实记录模式输入
    realAside: document.getElementById("real-aside"),
    realControlsHeading: document.getElementById("real-controls-heading"),
    realAutosaveCaption: document.getElementById("real-autosave-caption"),
    lblRealInitial: document.getElementById("lbl-real-initial"),
    realInitialCapital: document.getElementById("real-initial-capital"),
    realTradeForm: document.getElementById("real-trade-form"),
    lblRealDirection: document.getElementById("lbl-real-direction"),
    realDirGroup: document.getElementById("real-dir-group"),
    realDirWin: document.getElementById("real-dir-win"),
    realDirLoss: document.getElementById("real-dir-loss"),
    lblRealValue: document.getElementById("lbl-real-value"),
    realTradeType: document.getElementById("real-trade-type"),
    realTradeValue: document.getElementById("real-trade-value"),
    realTradeSuffix: document.getElementById("real-trade-suffix"),
    lblRealNote: document.getElementById("lbl-real-note"),
    realTradeNote: document.getElementById("real-trade-note"),
    realAddBtn: document.getElementById("real-add-btn"),
    realErrorMsg: document.getElementById("real-error-msg"),

    // 真实记录模式输出
    realKpiGrid: document.getElementById("real-kpi-grid"),
    lblRealKpiCurrent: document.getElementById("lbl-real-kpi-current"),
    realKpiCurrent: document.getElementById("real-kpi-current"),
    realKpiCurrentSub: document.getElementById("real-kpi-current-sub"),
    lblRealKpiPnl: document.getElementById("lbl-real-kpi-pnl"),
    realKpiPnl: document.getElementById("real-kpi-pnl"),
    realKpiPnlSub: document.getElementById("real-kpi-pnl-sub"),
    lblRealKpiDd: document.getElementById("lbl-real-kpi-dd"),
    realKpiDd: document.getElementById("real-kpi-dd"),
    realKpiDdSub: document.getElementById("real-kpi-dd-sub"),
    realChartHeading: document.getElementById("real-chart-heading"),
    realStatusBadge: document.getElementById("real-status-badge"),
    realShowBaseline: document.getElementById("real-show-baseline"),
    lblRealBaseline: document.getElementById("lbl-real-baseline"),
    realChartCanvas: document.getElementById("real-chart"),
    realChartFallback: document.getElementById("real-chart-fallback"),
    realLedgerHeading: document.getElementById("real-ledger-heading"),
    realCountLabel: document.getElementById("real-count-label"),
    realClearBtn: document.getElementById("real-clear-btn"),
    realEmptyState: document.getElementById("real-empty-state"),
    realEmptyText: document.getElementById("real-empty-text"),
    realTableWrap: document.getElementById("real-table-wrap"),
    thRealInput: document.getElementById("th-real-input"),
    thRealPnl: document.getElementById("th-real-pnl"),
    thRealBalance: document.getElementById("th-real-balance"),
    thRealNote: document.getElementById("th-real-note"),
    thRealAction: document.getElementById("th-real-action"),
    realTableBody: document.getElementById("real-table-body"),

    // 页脚说明
    methodologySection: document.getElementById("methodology-section"),
    method1Title: document.getElementById("method-1-title"),
    method1Body: document.getElementById("method-1-body"),
    method2Title: document.getElementById("method-2-title"),
    method2Body: document.getElementById("method-2-body"),
    method3Title: document.getElementById("method-3-title"),
    method3Body: document.getElementById("method-3-body"),
    footerNote: document.getElementById("footer-note"),
  };

  // =========================================================================
  // 国际化辅助与实时切换
  // =========================================================================

  function t() {
    return I18N[state.lang];
  }

  function updateMetaTag(selector, value) {
    const el = document.querySelector(selector);
    if (el) el.setAttribute("content", value);
  }

  function updateSelectOptions(selectEl, labelMap) {
    Array.from(selectEl.options).forEach((opt) => {
      if (labelMap[opt.value] !== undefined) {
        opt.textContent = labelMap[opt.value];
      }
    });
  }

  function applyStaticTranslations() {
    const dict = t();

    // 文档语言与 SEO 元标签
    document.documentElement.lang = dict.htmlLang;
    document.title = dict.meta.title;
    updateMetaTag('meta[name="description"]', dict.meta.description);
    updateMetaTag('meta[name="keywords"]', dict.meta.keywords);
    updateMetaTag('meta[property="og:locale"]', dict.meta.ogLocale);
    updateMetaTag('meta[property="og:site_name"]', dict.meta.ogSiteName);
    updateMetaTag('meta[property="og:title"]', dict.meta.ogTitle);
    updateMetaTag('meta[property="og:description"]', dict.meta.ogDescription);
    updateMetaTag('meta[name="twitter:title"]', dict.meta.twitterTitle);
    updateMetaTag('meta[name="twitter:description"]', dict.meta.twitterDescription);

    // 语言切换按钮状态
    const isEn = state.lang === "en";
    dom.langEnBtn.classList.toggle("is-active", isEn);
    dom.langEnBtn.setAttribute("aria-pressed", String(isEn));
    dom.langZhBtn.classList.toggle("is-active", !isEn);
    dom.langZhBtn.setAttribute("aria-pressed", String(!isEn));

    // 顶部区域
    dom.siteTitle.textContent = dict.header.title;
    dom.siteSubtitle.textContent = dict.header.subtitle;
    dom.langSwitcher.setAttribute("aria-label", dict.header.langAria);
    dom.modeSwitcher.setAttribute("aria-label", dict.header.modeAria);
    dom.tabSim.textContent = dict.header.tabSim;
    dom.tabReal.textContent = dict.header.tabReal;

    // 模拟模式
    dom.simAside.setAttribute("aria-label", dict.sim.asideAria);
    dom.simControlsHeading.textContent = dict.sim.heading;
    dom.simResetBtn.textContent = dict.sim.reset;
    dom.lblSimInitial.textContent = dict.sim.initialCapital;
    dom.lblSimWin.textContent = dict.sim.avgWin;
    dom.simWinType.setAttribute("aria-label", dict.sim.avgWinTypeAria);
    dom.lblSimLoss.textContent = dict.sim.avgLoss;
    dom.simLossType.setAttribute("aria-label", dict.sim.avgLossTypeAria);
    dom.lblSimWinrate.textContent = dict.sim.winRate;
    dom.simWinRateRange.setAttribute("aria-label", dict.sim.winRateSliderAria);
    dom.lblSimDuration.textContent = dict.sim.duration;
    dom.simDurationUnit.setAttribute("aria-label", dict.sim.durationUnitAria);
    dom.lblSimFreq.textContent = dict.sim.frequency;
    dom.simFreqUnit.setAttribute("aria-label", dict.sim.freqUnitAria);
    dom.simFreqSuffix.textContent = dict.units.freqSuffix;
    dom.simFreqSuffix.parentElement.classList.toggle("wide-suffix", isEn);
    dom.simRunBtnLabel.textContent = dict.sim.runBtn;

    const pnlUnitLabels = {
      pct_current: dict.units.pct_current,
      pct_initial: dict.units.pct_initial,
      fixed: dict.units.fixed,
    };
    updateSelectOptions(dom.simWinType, pnlUnitLabels);
    updateSelectOptions(dom.simLossType, pnlUnitLabels);
    updateSelectOptions(dom.simDurationUnit, {
      day: dict.units.day,
      week: dict.units.week,
      month: dict.units.month,
      year: dict.units.year,
    });
    updateSelectOptions(dom.simFreqUnit, {
      day: dict.units.per_day,
      week: dict.units.per_week,
      month: dict.units.per_month,
    });

    dom.simKpiGrid.setAttribute("aria-label", dict.sim.kpiAria);
    dom.lblSimKpiFinal.textContent = dict.sim.kpiFinal;
    dom.lblSimKpiReturn.textContent = dict.sim.kpiReturn;
    dom.lblSimKpiDd.textContent = dict.sim.kpiDd;
    dom.simChartHeading.textContent = dict.sim.chartHeading;
    dom.simChartCanvas.setAttribute("aria-label", dict.sim.chartAria);
    dom.simChartFallback.textContent = dict.sim.chartFallback;
    dom.simXAxisGroup.setAttribute("aria-label", dict.sim.xaxisAria);
    dom.simXAxisTrade.textContent = dict.sim.xaxisTrade;
    dom.simXAxisTime.textContent = dict.sim.xaxisTime;
    dom.lblSimBaseline.textContent = dict.sim.baseline;
    dom.simMetaStats.setAttribute("aria-label", dict.sim.metaAria);
    dom.dtSimTrades.textContent = dict.sim.statTrades;
    dom.dtSimWl.textContent = dict.sim.statWl;
    dom.dtSimWr.textContent = dict.sim.statWr;
    dom.dtSimRr.textContent = dict.sim.statRr;
    dom.dtSimEv.textContent = dict.sim.statEv;

    // 真实记录模式
    dom.realAside.setAttribute("aria-label", dict.real.asideAria);
    dom.realControlsHeading.textContent = dict.real.heading;
    dom.realAutosaveCaption.textContent = dict.real.autosave;
    dom.lblRealInitial.textContent = dict.real.initialCapital;
    dom.lblRealDirection.textContent = dict.real.direction;
    dom.realDirGroup.setAttribute("aria-label", dict.real.dirAria);
    dom.realDirWin.textContent = dict.real.winBtn;
    dom.realDirLoss.textContent = dict.real.lossBtn;
    dom.lblRealValue.textContent = dict.real.pnlLabel;
    dom.realTradeType.setAttribute("aria-label", dict.real.pnlTypeAria);
    updateSelectOptions(dom.realTradeType, pnlUnitLabels);
    dom.realTradeValue.placeholder = dict.real.pnlPlaceholder;
    dom.lblRealNote.textContent = dict.real.noteLabel;
    dom.realTradeNote.placeholder = dict.real.notePlaceholder;
    dom.realAddBtn.textContent = dict.real.addBtn;

    dom.realKpiGrid.setAttribute("aria-label", dict.real.kpiAria);
    dom.lblRealKpiCurrent.textContent = dict.real.kpiCurrent;
    dom.lblRealKpiPnl.textContent = dict.real.kpiPnl;
    dom.lblRealKpiDd.textContent = dict.real.kpiDd;
    dom.realChartHeading.textContent = dict.real.chartHeading;
    dom.realChartCanvas.setAttribute("aria-label", dict.real.chartAria);
    dom.realChartFallback.textContent = dict.real.chartFallback;
    dom.lblRealBaseline.textContent = dict.real.baseline;
    dom.realLedgerHeading.textContent = dict.real.ledgerHeading;
    dom.realEmptyText.textContent = dict.real.emptyText;
    dom.thRealInput.textContent = dict.real.thInput;
    dom.thRealPnl.textContent = dict.real.thPnl;
    dom.thRealBalance.textContent = dict.real.thBalance;
    dom.thRealNote.textContent = dict.real.thNote;
    dom.thRealAction.textContent = dict.real.thAction;
    document.getElementById("real-export-btn").textContent = dict.real.exportBtn;
    document.getElementById("real-import-btn").textContent = dict.real.importBtn;

    // 同步清空按钮文案（若正在二次确认则保持对应语言确认文案）
    dom.realClearBtn.textContent = dom.realClearBtn.dataset.confirming
      ? dict.real.clearConfirm
      : dict.real.clearAll;

    // 页脚说明
    dom.methodologySection.setAttribute("aria-label", dict.footer.sectionAria);
    dom.method1Title.textContent = dict.footer.m1Title;
    dom.method1Body.textContent = dict.footer.m1Body;
    dom.method2Title.textContent = dict.footer.m2Title;
    dom.method2Body.textContent = dict.footer.m2Body;
    dom.method3Title.textContent = dict.footer.m3Title;
    dom.method3Body.textContent = dict.footer.m3Body;
    dom.footerNote.textContent = dict.footer.note;
  }

  function setLanguage(lang) {
    if (lang !== "en" && lang !== "zh") return;
    if (state.lang === lang) return;

    state.lang = lang;
    applyStaticTranslations();
    updateTotalTradesHint();

    // 同步当前校验错误提示
    dom.simErrorMsg.textContent = state.simErrorKey ? t().sim.errors[state.simErrorKey] : "";
    dom.realErrorMsg.textContent = state.realErrorKey ? t().real.errors[state.realErrorKey] : "";

    // 无损重绘当前模拟曲线（不重新随机抽样，保留所有输入与结果）
    if (state.lastSimResult) {
      renderSimResults(state.lastSimResult);
    }

    // 无损重绘真实记录表格与图表
    if (state.realChart || state.activeMode === "real" || state.real.trades.length > 0) {
      renderRealMode();
    } else {
      updateRealSummaryTextOnly();
    }
  }

  // =========================================================================
  // 工具函数
  // =========================================================================

  function formatMoney(value, withSign = false) {
    if (!Number.isFinite(value)) return "0.00";
    const normalized = Math.abs(value) < SUB_CENT_THRESHOLD ? 0 : value;
    const abs = Math.abs(normalized);
    const formatted = `${CURRENCY_FMT.format(abs)}`;
    if (normalized < 0) return `-${formatted}`;
    if (withSign && normalized > 0) return `+${formatted}`;
    return formatted;
  }

  function formatAxisMoney(value) {
    if (!Number.isFinite(value)) return "0";
    const abs = Math.abs(value);
    if (abs >= 1e15) return `${(value / 1e15).toFixed(2)}P`;
    if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
    if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
    if (abs >= 100_000) return `${(value / 1_000).toFixed(1)}k`;
    if (abs >= 10_000) return `${INT_FMT.format(value)}`;
    return `${CURRENCY_FMT.format(value).replace(/\.00$/, "")}`;
  }

  function formatPercent(value, decimals = 2, withSign = false) {
    if (!Number.isFinite(value)) return `${(0).toFixed(decimals)}%`;
    const threshold = 0.5 * Math.pow(10, -decimals);
    const normalized = Math.abs(value) < threshold ? 0 : value;
    const fixed = Math.abs(normalized).toFixed(decimals);
    if (normalized < 0) return `-${fixed}%`;
    if (withSign && normalized > 0) return `+${fixed}%`;
    return `${fixed}%`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setAffixByType(el, type) {
    if (type === "cash") type = "fixed";
    el.textContent = type === "fixed" ? "" : "%";
  }

  function setValueClass(el, value) {
    el.classList.remove("is-positive", "is-negative");
    if (!Number.isFinite(value)) return;
    if (value > 0.0001) el.classList.add("is-positive");
    else if (value < -0.0001) el.classList.add("is-negative");
  }

  function formatDateLabel(date, totalDays, full = false) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "—";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    if (full) return `${y}-${m}-${d}`;
    if (totalDays >= 365) return `${y}/${m}`;
    return `${m}/${d}`;
  }

  function computeDurationDays(durationValue, durationUnit) {
    const raw = durationValue * (UNIT_TO_DAYS[durationUnit] || 30);
    return Number.isFinite(raw) ? Math.min(MAX_HORIZON_DAYS, Math.max(1, raw)) : 30;
  }

  function calculateTotalTrades(durationValue, durationUnit, freqValue, freqUnit) {
    let raw;
    if (durationUnit === freqUnit) {
      raw = durationValue * freqValue;
    } else if (durationUnit === "year" && freqUnit === "month") {
      raw = durationValue * 12 * freqValue;
    } else {
      const durationDays = durationValue * UNIT_TO_DAYS[durationUnit];
      const freqDays = UNIT_TO_DAYS[freqUnit];
      raw = (durationDays / freqDays) * freqValue;
    }
    if (!Number.isFinite(raw)) {
      return { planned: MAX_SIM_TRADES, capped: true, raw: MAX_SIM_TRADES };
    }
    const rounded = Math.max(1, Math.round(raw));
    return {
      planned: Math.min(rounded, MAX_SIM_TRADES),
      capped: rounded > MAX_SIM_TRADES,
      raw: rounded,
    };
  }

  function computeDelta(equity, initialCapital, type, magnitude) {
    if (type === "fixed") return magnitude;
    if (type === "pct_initial") return initialCapital * (magnitude / 100);
    return equity * (magnitude / 100);
  }

  function isEquityDepleted(nextEquity, initialCapital) {
    if (!Number.isFinite(nextEquity)) return false;
    if (nextEquity <= 0) return true;
    // 若初始本金 >= 1，低于半美分 (0.005) 时四舍五入即为 0.00，视为已爆仓/归零
    return initialCapital >= 1 && nextEquity < SUB_CENT_THRESHOLD;
  }

  function parseStrictNumber(raw) {
    const trimmed = String(raw ?? "").trim();
    if (trimmed === "") return NaN;
    return Number(trimmed);
  }

  function downsamplePoints(points, maxPoints = MAX_CHART_POINTS) {
    if (points.length <= maxPoints) return points;
    const result = [points[0]];
    const inner = points.slice(1, -1);
    const bucketCount = Math.max(1, Math.floor((maxPoints - 2) / 2));
    const bucketSize = inner.length / bucketCount;

    for (let i = 0; i < bucketCount; i++) {
      const start = Math.floor(i * bucketSize);
      const end = Math.min(inner.length, Math.floor((i + 1) * bucketSize));
      if (start >= end) continue;

      let minPt = inner[start];
      let maxPt = inner[start];
      for (let j = start + 1; j < end; j++) {
        if (inner[j].equity < minPt.equity) minPt = inner[j];
        if (inner[j].equity > maxPt.equity) maxPt = inner[j];
      }

      if (minPt === maxPt) {
        result.push(minPt);
      } else if (minPt.trade < maxPt.trade) {
        result.push(minPt, maxPt);
      } else {
        result.push(maxPt, minPt);
      }
    }

    result.push(points[points.length - 1]);
    return result;
  }

  // =========================================================================
  // 本地存储（真实记录模式）
  // =========================================================================

  // 记录时间；旧数据从备注开头的日期补出
  function tradeTime(item) {
    if (typeof item.time === "string" && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(item.time)) return item.time;
    const m = String(item.note || "").match(/^\d{4}-\d\d-\d\d/);
    return m ? `${m[0]} 00:00:00` : "";
  }

  // 按时间稳定排序；没有时间的旧记录跟在它前一条后面
  function sortByTime(trades) {
    let last = "";
    return trades
      .map((x) => ({ x, key: (last = tradeTime(x) || last) }))
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((e) => e.x);
  }

  function nowForInput() {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function loadRealState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REAL);
      if (!raw) return { initialCapital: 10000, trades: [] };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return { initialCapital: 10000, trades: [] };
      }
      const initialCapital =
        typeof parsed.initialCapital === "number" &&
        Number.isFinite(parsed.initialCapital) &&
        parsed.initialCapital >= 1 &&
        parsed.initialCapital <= MAX_INPUT_VALUE
          ? parsed.initialCapital
          : 10000;
      const trades = Array.isArray(parsed.trades)
        ? parsed.trades
            .filter(
              (item) =>
                item &&
                typeof item === "object" &&
                typeof item.value === "number" &&
                Number.isFinite(item.value) &&
                Math.abs(item.value) <= MAX_INPUT_VALUE &&
                ["fixed", "pct_current", "pct_initial", "cash"].includes(item.type)
            )
            .map((item, idx) => ({
              id:
                typeof item.id === "string" && item.id.trim()
                  ? item.id
                  : `legacy-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              type: item.type,
              value: item.value,
              note: typeof item.note === "string" ? item.note.slice(0, 40) : "",
              time: tradeTime(item),
            }))
        : [];
      return { initialCapital, trades: sortByTime(trades) };
    } catch {
      return { initialCapital: 10000, trades: [] };
    }
  }

  function saveRealState() {
    state.real.trades = sortByTime(state.real.trades);
    try {
      localStorage.setItem(STORAGE_KEY_REAL, JSON.stringify(state.real));
    } catch {
      state.realErrorKey = "save";
      dom.realErrorMsg.textContent = t().real.errors.save;
    }
  }

  // =========================================================================
  // 模式切换
  // =========================================================================

  function switchMode(mode) {
    state.activeMode = mode;
    const isSim = mode === "sim";

    dom.tabSim.classList.toggle("is-active", isSim);
    dom.tabSim.setAttribute("aria-selected", String(isSim));
    dom.tabReal.classList.toggle("is-active", !isSim);
    dom.tabReal.setAttribute("aria-selected", String(!isSim));

    dom.panelSim.hidden = !isSim;
    dom.panelSim.classList.toggle("is-active", isSim);
    dom.panelReal.hidden = isSim;
    dom.panelReal.classList.toggle("is-active", !isSim);

    requestAnimationFrame(() => {
      if (isSim && state.simChart) state.simChart.resize();
      if (!isSim) {
        if (!state.realChart) renderRealMode();
        else state.realChart.resize();
      }
    });
  }

  // =========================================================================
  // 模式一：参数模拟（蒙特卡洛）
  // =========================================================================

  function readSimParams() {
    const initialCapital = parseStrictNumber(dom.simInitialCapital.value);
    const winType = dom.simWinType.value;
    const winValue = parseStrictNumber(dom.simWinValue.value);
    const lossType = dom.simLossType.value;
    const lossValue = parseStrictNumber(dom.simLossValue.value);
    const winRate = parseStrictNumber(dom.simWinRate.value);
    const durationValue = parseStrictNumber(dom.simDurationValue.value);
    const durationUnit = dom.simDurationUnit.value;
    const freqValue = parseStrictNumber(dom.simFreqValue.value);
    const freqUnit = dom.simFreqUnit.value;

    if (!Number.isFinite(initialCapital) || initialCapital < 1) {
      return { errorKey: "initial" };
    }
    if (initialCapital > MAX_INPUT_VALUE) {
      return { errorKey: "initialMax" };
    }
    if (!Number.isFinite(winValue) || winValue < 0) {
      return { errorKey: "winVal" };
    }
    if (winValue > MAX_INPUT_VALUE) {
      return { errorKey: "winValMax" };
    }
    if (!Number.isFinite(lossValue) || lossValue < 0) {
      return { errorKey: "lossVal" };
    }
    if (lossValue > MAX_INPUT_VALUE) {
      return { errorKey: "lossValMax" };
    }
    if (!Number.isFinite(winRate) || winRate < 0 || winRate > 100) {
      return { errorKey: "winRate" };
    }
    if (!Number.isFinite(durationValue) || durationValue <= 0) {
      return { errorKey: "duration" };
    }
    if (durationValue > MAX_TIME_VALUE) {
      return { errorKey: "durationMax" };
    }
    if (!Number.isFinite(freqValue) || freqValue <= 0) {
      return { errorKey: "freq" };
    }
    if (freqValue > MAX_TIME_VALUE) {
      return { errorKey: "freqMax" };
    }

    return {
      params: {
        initialCapital,
        winType,
        winValue,
        lossType,
        lossValue,
        winRate,
        durationValue,
        durationUnit,
        freqValue,
        freqUnit,
      },
    };
  }

  function updateTotalTradesHint() {
    const dict = t().sim;
    const durationValue = parseStrictNumber(dom.simDurationValue.value);
    const freqValue = parseStrictNumber(dom.simFreqValue.value);
    if (
      !Number.isFinite(durationValue) ||
      durationValue <= 0 ||
      durationValue > MAX_TIME_VALUE ||
      !Number.isFinite(freqValue) ||
      freqValue <= 0 ||
      freqValue > MAX_TIME_VALUE
    ) {
      dom.simTotalTradesHint.textContent = dict.totalTradesEmpty;
      return;
    }
    const { planned, capped, raw } = calculateTotalTrades(
      durationValue,
      dom.simDurationUnit.value,
      freqValue,
      dom.simFreqUnit.value
    );
    dom.simTotalTradesHint.textContent = capped
      ? dict.totalTradesCapped(raw, planned)
      : dict.totalTrades(planned);
  }

  function runMonteCarloSimulation(params) {
    const { planned } = calculateTotalTrades(
      params.durationValue,
      params.durationUnit,
      params.freqValue,
      params.freqUnit
    );
    const totalDays = computeDurationDays(params.durationValue, params.durationUnit);
    const startMs = new Date().setHours(0, 0, 0, 0);
    const winProb = params.winRate / 100;

    let equity = params.initialCapital;
    let peak = equity;
    let maxDrawdownPct = 0;
    let maxDrawdownAmt = 0;
    let wins = 0;
    let losses = 0;
    let liquidated = false;
    let liquidatedAt = null;
    let overflowed = false;
    let overflowedAt = null;

    const points = [
      {
        trade: 0,
        equity,
        pnl: 0,
        isWin: null,
        drawdownPct: 0,
        date: new Date(startMs),
      },
    ];

    for (let i = 1; i <= planned; i++) {
      const isWin = winProb <= 0 ? false : winProb >= 1 ? true : Math.random() < winProb;
      const rawDelta = isWin
        ? computeDelta(equity, params.initialCapital, params.winType, params.winValue)
        : -computeDelta(equity, params.initialCapital, params.lossType, params.lossValue);

      let actualPnl = rawDelta;
      const nextEquity = equity + rawDelta;

      if (!Number.isFinite(nextEquity) || nextEquity >= MAX_EQUITY_CAP) {
        actualPnl = MAX_EQUITY_CAP - equity;
        equity = MAX_EQUITY_CAP;
        overflowed = true;
        overflowedAt = i;
      } else if (isEquityDepleted(nextEquity, params.initialCapital)) {
        actualPnl = -equity;
        equity = 0;
        liquidated = true;
        liquidatedAt = i;
      } else {
        equity = nextEquity;
      }

      if (isWin) wins += 1;
      else losses += 1;

      if (equity > peak) peak = equity;
      const ddAmt = Math.max(0, peak - equity);
      const ddPct = peak > 0 && Number.isFinite(ddAmt) ? Math.min(100, (ddAmt / peak) * 100) : 0;
      if (ddPct > maxDrawdownPct) {
        maxDrawdownPct = ddPct;
        maxDrawdownAmt = ddAmt;
      }

      const dayOffset = (i / planned) * totalDays;
      points.push({
        trade: i,
        equity,
        pnl: actualPnl,
        isWin,
        drawdownPct: ddPct,
        date: new Date(startMs + dayOffset * 86400000),
      });

      if (liquidated || overflowed) break;
    }

    const totalPnl = equity - params.initialCapital;
    const totalReturnPct = params.initialCapital > 0 ? (totalPnl / params.initialCapital) * 100 : 0;
    const executedTrades = wins + losses;
    const actualWinRate = executedTrades > 0 ? (wins / executedTrades) * 100 : 0;

    const winRef = computeDelta(params.initialCapital, params.initialCapital, params.winType, params.winValue);
    const lossRef = computeDelta(params.initialCapital, params.initialCapital, params.lossType, params.lossValue);
    const rrRatio =
      lossRef > 0
        ? winRef / lossRef
        : winRef > 0
          ? Infinity
          : null;
    const evAmount = winProb * winRef - (1 - winProb) * lossRef;
    const evPct = params.initialCapital > 0 ? (evAmount / params.initialCapital) * 100 : 0;

    return {
      params,
      planned,
      executedTrades,
      totalDays,
      points,
      finalEquity: equity,
      totalPnl,
      totalReturnPct,
      maxDrawdownPct,
      maxDrawdownAmt,
      wins,
      losses,
      actualWinRate,
      liquidated,
      liquidatedAt,
      overflowed,
      overflowedAt,
      rrRatio,
      evAmount,
      evPct,
    };
  }

  function renderSimResults(result) {
    const dict = t().sim;

    dom.simKpiFinal.textContent = formatMoney(result.finalEquity);
    setValueClass(dom.simKpiFinal, result.finalEquity - result.params.initialCapital);
    dom.simKpiFinalSub.textContent = dict.kpiFinalSub(formatMoney(result.params.initialCapital));

    dom.simKpiReturn.textContent = formatPercent(result.totalReturnPct, 2, true);
    setValueClass(dom.simKpiReturn, result.totalReturnPct);
    dom.simKpiReturnSub.textContent = dict.kpiReturnSub(formatMoney(result.totalPnl, true));

    dom.simKpiDd.textContent = result.maxDrawdownPct > 0.005 ? `-${result.maxDrawdownPct.toFixed(2)}%` : "0.00%";
    dom.simKpiDd.classList.toggle("is-negative", result.maxDrawdownPct > 0.005);
    dom.simKpiDdSub.textContent = dict.kpiDdSub(formatMoney(result.maxDrawdownAmt));

    dom.simStatusBadge.classList.remove("is-warning");
    if (result.liquidated) {
      dom.simStatusBadge.textContent = dict.liquidatedBadge(result.liquidatedAt);
      dom.simStatusBadge.classList.remove("is-hidden");
    } else if (result.overflowed) {
      dom.simStatusBadge.textContent = dict.overflowBadge(result.overflowedAt);
      dom.simStatusBadge.classList.add("is-warning");
      dom.simStatusBadge.classList.remove("is-hidden");
    } else {
      dom.simStatusBadge.classList.add("is-hidden");
      dom.simStatusBadge.textContent = "";
    }

    dom.simStatTrades.textContent = `${INT_FMT.format(result.executedTrades)} / ${INT_FMT.format(result.planned)}`;
    dom.simStatWl.textContent = dict.statWlVal(result.wins, result.losses);
    dom.simStatWr.textContent = `${result.actualWinRate.toFixed(1)}%`;
    dom.simStatRr.textContent =
      result.rrRatio === null
        ? "—"
        : result.rrRatio === Infinity
          ? "∞"
          : `${result.rrRatio.toFixed(2)} : 1`;

    const bothFixed = result.params.winType === "fixed" && result.params.lossType === "fixed";
    dom.simStatEv.textContent = bothFixed
      ? formatMoney(result.evAmount, true)
      : formatPercent(result.evPct, 2, true);
    setValueClass(dom.simStatEv, bothFixed ? result.evAmount : result.evPct);

    renderSimChart(result);
  }

  function renderSimChart(result) {
    if (typeof window.Chart === "undefined") {
      dom.simChartFallback.classList.remove("is-hidden");
      return;
    }
    dom.simChartFallback.classList.add("is-hidden");

    const dict = t().sim;
    const sampled = downsamplePoints(result.points);
    const useTimeAxis = state.simXAxis === "time";

    const labels = sampled.map((pt) => {
      if (pt.trade === 0) return useTimeAxis ? formatDateLabel(pt.date, result.totalDays) : "0";
      return useTimeAxis ? formatDateLabel(pt.date, result.totalDays) : String(pt.trade);
    });

    const equityData = sampled.map((pt) => (Number.isFinite(pt.equity) ? Number(pt.equity.toFixed(2)) : 0));
    const baselineData = sampled.map(() => result.params.initialCapital);

    const lastIdx = sampled.length - 1;
    const pointRadii = sampled.map((pt, idx) => (result.liquidated && idx === lastIdx ? 5 : 0));
    const pointColors = sampled.map((pt, idx) =>
      result.liquidated && idx === lastIdx ? "#dc2626" : "#2563eb"
    );

    const lineColor = result.liquidated ? "#dc2626" : "#2563eb";
    const fillTop = result.liquidated ? "rgba(220, 38, 38, 0.14)" : "rgba(37, 99, 235, 0.14)";
    const fillBottom = result.liquidated ? "rgba(220, 38, 38, 0.0)" : "rgba(37, 99, 235, 0.0)";

    const ctx = dom.simChartCanvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 340);
    gradient.addColorStop(0, fillTop);
    gradient.addColorStop(1, fillBottom);

    const datasets = [
      {
        label: dict.datasetEquity,
        data: equityData,
        borderColor: lineColor,
        backgroundColor: gradient,
        borderWidth: 2,
        fill: true,
        tension: 0.12,
        pointRadius: pointRadii,
        pointHoverRadius: 5,
        pointBackgroundColor: pointColors,
        pointBorderColor: "#ffffff",
        pointBorderWidth: 1.5,
      },
    ];

    if (state.simShowBaseline) {
      datasets.push({
        label: dict.datasetBaseline,
        data: baselineData,
        borderColor: "rgba(100, 116, 139, 0.55)",
        borderWidth: 1.25,
        borderDash: [5, 5],
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 0,
        tension: 0,
      });
    }

    const chartOptions = buildSharedChartOptions({
      xTitle: useTimeAxis ? dict.xTitleTime : dict.xTitleTrade,
      formatTooltipBalance: (val) => dict.tooltipBalance(val),
      getTooltipTitle: (items) => {
        const pt = sampled[items[0].dataIndex];
        if (!pt) return "";
        const dateStr = formatDateLabel(pt.date, result.totalDays, true);
        if (pt.trade === 0) return dict.tooltipStart(dateStr);
        return dict.tooltipTrade(pt.trade, dateStr);
      },
      getTooltipAfterBody: (items) => {
        const pt = sampled[items[0].dataIndex];
        if (!pt || pt.trade === 0) return [];
        const ddStr = pt.drawdownPct > 0.005 ? `-${pt.drawdownPct.toFixed(2)}%` : "0.00%";
        const lines = [dict.tooltipPnl(formatMoney(pt.pnl, true)), dict.tooltipDd(ddStr)];
        if (result.liquidated && pt.trade === result.liquidatedAt) {
          lines.push(dict.tooltipLiquidated);
        } else if (result.overflowed && pt.trade === result.overflowedAt) {
          lines.push(dict.tooltipOverflow);
        }
        return lines;
      },
    });

    if (state.simChart) {
      state.simChart.data.labels = labels;
      state.simChart.data.datasets = datasets;
      state.simChart.options = chartOptions;
      state.simChart.update("none");
    } else {
      state.simChart = new window.Chart(ctx, {
        type: "line",
        data: { labels, datasets },
        options: chartOptions,
      });
    }
  }

  function triggerSimulation() {
    updateTotalTradesHint();
    const { params, errorKey } = readSimParams();
    if (errorKey) {
      state.simErrorKey = errorKey;
      dom.simErrorMsg.textContent = t().sim.errors[errorKey];
      return;
    }
    state.simErrorKey = null;
    dom.simErrorMsg.textContent = "";
    const result = runMonteCarloSimulation(params);
    state.lastSimResult = result;
    renderSimResults(result);
  }

  function scheduleSimulation() {
    updateTotalTradesHint();
    clearTimeout(state.simInputDebounce);
    state.simInputDebounce = setTimeout(triggerSimulation, 180);
  }

  function resetSimDefaults() {
    dom.simInitialCapital.value = DEFAULT_SIM_PARAMS.initialCapital;
    dom.simWinType.value = DEFAULT_SIM_PARAMS.winType;
    dom.simWinValue.value = DEFAULT_SIM_PARAMS.winValue;
    dom.simLossType.value = DEFAULT_SIM_PARAMS.lossType;
    dom.simLossValue.value = DEFAULT_SIM_PARAMS.lossValue;
    dom.simWinRate.value = DEFAULT_SIM_PARAMS.winRate;
    dom.simWinRateRange.value = DEFAULT_SIM_PARAMS.winRate;
    dom.simWinRateDisplay.textContent = `${DEFAULT_SIM_PARAMS.winRate}%`;
    dom.simDurationValue.value = DEFAULT_SIM_PARAMS.durationValue;
    dom.simDurationUnit.value = DEFAULT_SIM_PARAMS.durationUnit;
    dom.simFreqValue.value = DEFAULT_SIM_PARAMS.freqValue;
    dom.simFreqUnit.value = DEFAULT_SIM_PARAMS.freqUnit;
    setAffixByType(dom.simWinSuffix, DEFAULT_SIM_PARAMS.winType);
    setAffixByType(dom.simLossSuffix, DEFAULT_SIM_PARAMS.lossType);
    triggerSimulation();
  }

  // =========================================================================
  // 模式二：真实记录模式
  // =========================================================================

  function computeRealSeries() {
    const initialCapital = state.real.initialCapital;
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDrawdownPct = 0;
    let maxDrawdownAmt = 0;
    let wins = 0;
    let losses = 0;
    let liquidated = false;
    let liquidatedAt = null;
    let nav = 1; // 剔除出入金后的净值
    let navPeak = 1;
    let cumPnl = 0;
    let pnlPeak = 0;
    let tradeCount = 0;
    let hasCash = false;
    const ledger = state.real.trades.some((x) => x.type === "cash");

    const points = [
      {
        trade: 0,
        equity,
        pnl: 0,
        drawdownPct: 0,
        note: "",
      },
    ];

    const rows = state.real.trades.map((item, idx) => {
      const tradeNo = idx + 1;
      const baseEquity = equity;
      let rawDelta = 0;
      const isCash = item.type === "cash";
      if (item.type === "fixed" || isCash) {
        rawDelta = item.value;
      } else if (item.type === "pct_initial") {
        rawDelta = initialCapital * (item.value / 100);
      } else {
        rawDelta = baseEquity * (item.value / 100);
      }

      let actualPnl = rawDelta;
      let hitZero = false;
      if (!ledger && !isCash && equity <= 0 && liquidated) rawDelta = 0; // 归零后的记录不再影响资金
      const nextEquity = equity + rawDelta;

      if (isCash) {
        hasCash = true;
        // 出金不能超过余额
        const floor = Math.min(0, baseEquity);
        equity = Math.min(MAX_EQUITY_CAP, Math.max(rawDelta < 0 ? floor : nextEquity, Math.round(nextEquity * 100) / 100));
        actualPnl = equity - baseEquity;
        if (equity > 0) liquidated = false;
      } else if (!Number.isFinite(nextEquity) || nextEquity >= MAX_EQUITY_CAP) {
        actualPnl = MAX_EQUITY_CAP - equity;
        equity = MAX_EQUITY_CAP;
      } else if (ledger) {
        equity = Math.round(nextEquity * 100) / 100;
        hitZero = baseEquity > 0 && equity <= 0;
        if (equity <= 0 && !liquidated) {
          liquidated = true;
          liquidatedAt = tradeNo;
        } else if (equity > 0) liquidated = false;
      } else if (isEquityDepleted(nextEquity, initialCapital)) {
        actualPnl = -equity;
        equity = 0;
        hitZero = baseEquity > 0;
        if (!liquidated) {
          liquidated = true;
          liquidatedAt = tradeNo;
        }
      } else {
        equity = nextEquity;
      }

      if (!isCash) {
        if (liquidated && baseEquity <= 0) actualPnl = 0;
        tradeCount += 1;
        if (actualPnl > 0) wins += 1;
        else if (actualPnl < 0) losses += 1;
        cumPnl += actualPnl;
        if (baseEquity > 0) nav *= Math.max(0, 1 + actualPnl / baseEquity);
      }
      if (nav > navPeak) navPeak = nav;
      if (cumPnl > pnlPeak) pnlPeak = cumPnl;
      const ddPct = Math.min(100, Math.max(0, (1 - nav / navPeak) * 100));
      if (ddPct > maxDrawdownPct + 1e-9) {
        maxDrawdownPct = ddPct;
        maxDrawdownAmt = pnlPeak - cumPnl;
      }

      points.push({
        trade: tradeNo,
        equity,
        pnl: actualPnl,
        drawdownPct: ddPct,
        note: item.note || "",
        hitZero,
        isCash,
      });

      return {
        id: item.id,
        tradeNo,
        type: item.type,
        value: item.value,
        note: item.note || "",
        time: item.time || "",
        actualPnl,
        equityAfter: equity,
        hitZero,
      };
    });

    const totalPnl = cumPnl;
    const totalReturnPct = (nav - 1) * 100;
    const totalCount = tradeCount;
    const winRate = totalCount > 0 ? (wins / totalCount) * 100 : null;

    return {
      initialCapital,
      currentEquity: equity,
      totalPnl,
      totalReturnPct,
      maxDrawdownPct,
      maxDrawdownAmt,
      wins,
      losses,
      totalCount,
      winRate,
      liquidated,
      liquidatedAt,
      hasCash,
      points,
      rows,
    };
  }

  function formatInputBadge(item) {
    const units = t().units;
    if (item.type === "cash") {
      const zh = state.lang === "zh";
      return `${item.value >= 0 ? (zh ? "入金" : "Deposit") : zh ? "出金" : "Withdrawal"} ${formatMoney(item.value, true)}`;
    }
    if (item.type === "fixed") {
      return formatMoney(item.value, true);
    }
    const suffix = item.type === "pct_initial" ? units.pct_initial_short : units.pct_current_short;
    return `${formatPercent(item.value, 2, true)}${suffix}`;
  }

  function updateRealSummaryTextOnly() {
    const series = computeRealSeries();
    const dict = t().real;

    dom.realKpiCurrent.textContent = formatMoney(series.currentEquity);
    setValueClass(dom.realKpiCurrent, series.currentEquity - series.initialCapital);
    dom.realKpiCurrentSub.textContent = dict.kpiCurrentSub(formatMoney(series.initialCapital));

    dom.realKpiPnl.textContent = formatMoney(series.totalPnl, true);
    setValueClass(dom.realKpiPnl, series.totalPnl);
    const pct = formatPercent(series.totalReturnPct, 2, true);
    dom.realKpiPnlSub.textContent = series.hasCash
      ? (state.lang === "zh" ? `时间加权收益率 ${pct}` : `Time-weighted return ${pct}`)
      : dict.kpiPnlSub(pct);

    dom.realKpiDd.textContent = series.maxDrawdownPct > 0.005 ? `-${series.maxDrawdownPct.toFixed(2)}%` : "0.00%";
    dom.realKpiDd.classList.toggle("is-negative", series.maxDrawdownPct > 0.005);
    dom.realKpiDdSub.textContent =
      series.winRate === null
        ? dict.kpiDdEmpty
        : dict.kpiDdSub(series.totalCount, `${series.winRate.toFixed(1)}%`);

    dom.realCountLabel.textContent = dict.countLabel(series.totalCount);
  }

  function resetClearConfirmState() {
    clearTimeout(state.clearConfirmTimer);
    delete dom.realClearBtn.dataset.confirming;
    dom.realClearBtn.textContent = t().real.clearAll;
  }

  function renderRealMode() {
    const series = computeRealSeries();
    const dict = t().real;

    updateRealSummaryTextOnly();

    if (series.liquidated) {
      dom.realStatusBadge.textContent = dict.depletedBadge(series.liquidatedAt);
      dom.realStatusBadge.classList.remove("is-hidden");
    } else {
      dom.realStatusBadge.classList.add("is-hidden");
      dom.realStatusBadge.textContent = "";
    }

    if (series.rows.length === 0) {
      resetClearConfirmState();
    }
    dom.realClearBtn.disabled = series.rows.length === 0;
    syncCashLabels();

    if (series.rows.length === 0) {
      dom.realEmptyState.classList.remove("is-hidden");
      dom.realTableWrap.classList.add("is-hidden");
      dom.realTableBody.innerHTML = "";
    } else {
      dom.realEmptyState.classList.add("is-hidden");
      dom.realTableWrap.classList.remove("is-hidden");
      dom.realTableBody.innerHTML = series.rows
        .slice()
        .reverse()
        .map((row) => {
          const pnlClass =
            row.type === "cash" ? "cell-neutral" : row.actualPnl > 0 ? "cell-positive" : row.actualPnl < 0 ? "cell-negative" : "cell-neutral";
          const stamp = row.time && !/^\d{4}-/.test(row.note) ? row.time.slice(0, 16) : "";
          const shown = [stamp, row.note].filter(Boolean).join(" ");
          const noteText = shown ? escapeHtml(shown) : '<span class="cell-neutral">—</span>';
          return `
            <tr class="${row.hitZero ? "is-liquidated" : ""}">
              <td class="tabular">${row.tradeNo}</td>
              <td class="tabular">${formatInputBadge(row)}</td>
              <td class="tabular ${pnlClass}">${row.type === "cash" ? "—" : formatMoney(row.actualPnl, true)}</td>
              <td class="tabular">${formatMoney(row.equityAfter)}</td>
              <td class="cell-note" title="${escapeHtml(shown)}">${noteText}</td>
              <td class="col-action">
                <button class="row-delete-btn" type="button" data-delete-id="${escapeHtml(row.id)}" aria-label="${escapeHtml(dict.deleteAria(row.tradeNo))}">${escapeHtml(dict.deleteBtn)}</button>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    renderRealChart(series);
  }

  function renderRealChart(series) {
    if (typeof window.Chart === "undefined") {
      dom.realChartFallback.classList.remove("is-hidden");
      return;
    }
    dom.realChartFallback.classList.add("is-hidden");

    const dict = t().real;
    const points = series.points;
    const labels = points.map((pt) => String(pt.trade));
    const equityData = points.map((pt) => (Number.isFinite(pt.equity) ? Number(pt.equity.toFixed(2)) : 0));
    const baselineData = points.map(() => series.initialCapital);

    const pointColors = points.map((pt) => {
      if (pt.trade === 0) return "#64748b";
      if (pt.hitZero) return "#dc2626";
      if (pt.isCash) return "#d97706";
      if (pt.pnl > 0) return "#059669";
      if (pt.pnl < 0) return "#dc2626";
      return "#64748b";
    });

    const lineColor = series.liquidated ? "#dc2626" : "#2563eb";
    const fillTop = series.liquidated ? "rgba(220, 38, 38, 0.14)" : "rgba(37, 99, 235, 0.14)";
    const fillBottom = series.liquidated ? "rgba(220, 38, 38, 0.0)" : "rgba(37, 99, 235, 0.0)";

    const ctx = dom.realChartCanvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 340);
    gradient.addColorStop(0, fillTop);
    gradient.addColorStop(1, fillBottom);

    const datasets = [
      {
        label: dict.datasetEquity,
        data: equityData,
        borderColor: lineColor,
        backgroundColor: gradient,
        borderWidth: 2,
        fill: true,
        tension: 0.08,
        pointRadius: points.length > 60 ? 2 : 3.5,
        pointHoverRadius: 5.5,
        pointBackgroundColor: pointColors,
        pointBorderColor: "#ffffff",
        pointBorderWidth: 1.5,
      },
    ];

    if (state.realShowBaseline) {
      datasets.push({
        label: dict.datasetBaseline,
        data: baselineData,
        borderColor: "rgba(100, 116, 139, 0.55)",
        borderWidth: 1.25,
        borderDash: [5, 5],
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 0,
        tension: 0,
      });
    }

    const chartOptions = buildSharedChartOptions({
      xTitle: dict.xTitleTrade,
      formatTooltipBalance: (val) => dict.tooltipBalance(val),
      getTooltipTitle: (items) => {
        const pt = points[items[0].dataIndex];
        if (!pt) return "";
        if (pt.trade === 0) return dict.tooltipStart;
        return dict.tooltipTrade(pt.trade, pt.note);
      },
      getTooltipAfterBody: (items) => {
        const pt = points[items[0].dataIndex];
        if (!pt || pt.trade === 0) return [];
        const cumPnl = pt.equity - series.initialCapital;
        const ddStr = pt.drawdownPct > 0.005 ? `-${pt.drawdownPct.toFixed(2)}%` : "0.00%";
        const lines = [
          dict.tooltipPnl(formatMoney(pt.pnl, true)),
          dict.tooltipCumPnl(formatMoney(cumPnl, true)),
          dict.tooltipDd(ddStr),
        ];
        if (pt.hitZero) lines.push(dict.tooltipDepleted);
        return lines;
      },
    });

    if (state.realChart) {
      state.realChart.data.labels = labels;
      state.realChart.data.datasets = datasets;
      state.realChart.options = chartOptions;
      state.realChart.update("none");
    } else {
      state.realChart = new window.Chart(ctx, {
        type: "line",
        data: { labels, datasets },
        options: chartOptions,
      });
    }
  }

  function setRealDirection(dir) {
    state.realDirection = dir;
    dom.realDirWin.classList.toggle("is-active", dir === "win");
    dom.realDirLoss.classList.toggle("is-active", dir === "loss");
  }

  function syncCashLabels() {
    const zh = state.lang === "zh";
    document.getElementById("lbl-real-time").textContent = zh ? "日期时间" : "Date & time";
    const cash = dom.realTradeType.value === "cash";
    const option = dom.realTradeType.querySelector('option[value="cash"]');
    if (option) option.hidden = option.disabled = !cash; // 只由上方切换按钮进入
    dom.realTradeType.style.visibility = cash ? "hidden" : "";
    if (option) option.textContent = zh ? "出入金" : "Deposit / Withdraw";
    const kinds = [["real-kind-trade", !cash, zh ? "交易" : "Trade"], ["real-kind-cash", cash, zh ? "出入金" : "Deposit / Withdraw"]];
    for (const [id, on, text] of kinds) {
      const b = document.getElementById(id);
      b.textContent = text;
      b.setAttribute("aria-pressed", String(on));
    }
    document.getElementById("lbl-real-direction").textContent = cash ? (zh ? "资金方向" : "Direction") : t().real.direction;
    document.querySelector('label[for="real-trade-value"]').textContent = cash ? (zh ? "金额" : "Amount") : t().real.valueLabel || (zh ? "本笔盈亏数值" : "Trade PnL");
    dom.realTradeValue.placeholder = cash ? (zh ? "例如：500" : "e.g. 500") : zh ? "例如：350 或 -180" : "e.g. 350 or -180";
    dom.realDirWin.textContent = cash ? (zh ? "入金 (+)" : "Deposit (+)") : t().real.winBtn;
    dom.realDirLoss.textContent = cash ? (zh ? "出金 (−)" : "Withdraw (−)") : t().real.lossBtn;
  }

  function handleAddRealTrade(event) {
    event.preventDefault();
    const rawInitial = parseStrictNumber(dom.realInitialCapital.value);
    if (!Number.isFinite(rawInitial) || rawInitial < 1) {
      state.realErrorKey = "initial";
      dom.realErrorMsg.textContent = t().real.errors.initial;
      return;
    }
    if (rawInitial > MAX_INPUT_VALUE) {
      state.realErrorKey = "initialMax";
      dom.realErrorMsg.textContent = t().real.errors.initialMax;
      return;
    }

    const timeInput = document.getElementById("real-trade-time");
    const rawVal = parseStrictNumber(dom.realTradeValue.value);
    if (!Number.isFinite(rawVal)) {
      state.realErrorKey = "value";
      dom.realErrorMsg.textContent = t().real.errors.value;
      return;
    }
    if (Math.abs(rawVal) > MAX_INPUT_VALUE) {
      state.realErrorKey = "valueMax";
      dom.realErrorMsg.textContent = t().real.errors.valueMax;
      return;
    }

    if (dom.realTradeType.value !== "cash" && computeRealSeries().liquidated) {
      state.realErrorKey = "depleted";
      dom.realErrorMsg.textContent = t().real.errors.depleted;
      return;
    }

    state.realErrorKey = null;
    dom.realErrorMsg.textContent = "";
    resetClearConfirmState();
    state.real.initialCapital = rawInitial;

    // 若用户直接输入负号则强制视为亏损；否则遵循方向按钮选择
    const signedValue = rawVal < 0 ? rawVal : state.realDirection === "loss" ? -Math.abs(rawVal) : Math.abs(rawVal);

    state.real.trades.push({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      type: dom.realTradeType.value,
      value: signedValue,
      note: dom.realTradeNote.value.trim().slice(0, 40),
      time: `${(timeInput.dataset.edited && timeInput.value) || nowForInput()}`.replace("T", " ").slice(0, 16) + ":00",
    });

    saveRealState();
    dom.realTradeValue.value = "";
    dom.realTradeNote.value = "";
    dom.realTradeValue.focus();
    renderRealMode();
  }

  function handleClearRealTrades() {
    if (state.real.trades.length === 0) return;

    if (!dom.realClearBtn.dataset.confirming) {
      dom.realClearBtn.dataset.confirming = "true";
      dom.realClearBtn.textContent = t().real.clearConfirm;
      clearTimeout(state.clearConfirmTimer);
      state.clearConfirmTimer = setTimeout(resetClearConfirmState, 3500);
      return;
    }

    resetClearConfirmState();
    state.realErrorKey = null;
    dom.realErrorMsg.textContent = "";
    state.real.trades = [];
    saveRealState();
    renderRealMode();
  }

  // =========================================================================
  // Chart.js 公共配置
  // =========================================================================

  function buildSharedChartOptions({ xTitle, formatTooltipBalance, getTooltipTitle, getTooltipAfterBody }) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 240,
      },
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          display: true,
          position: "top",
          align: "end",
          labels: {
            color: "#64748b",
            font: {
              family: "'Inter', system-ui, sans-serif",
              size: 11,
              weight: "500",
            },
            boxWidth: 16,
            boxHeight: 2,
            padding: 12,
            usePointStyle: false,
          },
        },
        tooltip: {
          backgroundColor: "rgba(15, 23, 42, 0.94)",
          titleColor: "#f8fafc",
          bodyColor: "#e2e8f0",
          borderColor: "rgba(148, 163, 184, 0.25)",
          borderWidth: 1,
          padding: 12,
          cornerRadius: 8,
          displayColors: false,
          titleFont: {
            family: "'Inter', system-ui, sans-serif",
            size: 12,
            weight: "600",
          },
          bodyFont: {
            family: "'Inter', system-ui, sans-serif",
            size: 12,
          },
          callbacks: {
            title: getTooltipTitle,
            label: (ctx) => {
              if (ctx.datasetIndex !== 0) return null;
              return formatTooltipBalance(formatMoney(ctx.parsed.y));
            },
            afterBody: getTooltipAfterBody,
          },
        },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: xTitle,
            color: "#64748b",
            font: { size: 11, weight: "500" },
            padding: { top: 6 },
          },
          grid: {
            display: false,
          },
          border: {
            color: "#e2e8f0",
          },
          ticks: {
            color: "#64748b",
            font: { size: 11 },
            maxTicksLimit: 8,
            maxRotation: 0,
            autoSkip: true,
          },
        },
        y: {
          grace: "6%",
          grid: {
            color: "rgba(226, 232, 240, 0.75)",
          },
          border: {
            display: false,
          },
          ticks: {
            color: "#64748b",
            font: { size: 11 },
            maxTicksLimit: 6,
            callback: (value) => formatAxisMoney(Number(value)),
          },
        },
      },
    };
  }

  // =========================================================================
  // 事件绑定与初始化
  // =========================================================================

  function bindEvents() {
    // 右上角语言切换
    dom.langEnBtn.addEventListener("click", () => setLanguage("en"));
    dom.langZhBtn.addEventListener("click", () => setLanguage("zh"));

    // 模式切换
    dom.tabSim.addEventListener("click", () => switchMode("sim"));
    dom.tabReal.addEventListener("click", () => switchMode("real"));

    // 模拟模式表单
    dom.simForm.addEventListener("submit", (event) => {
      event.preventDefault();
      triggerSimulation();
    });
    dom.simResetBtn.addEventListener("click", resetSimDefaults);

    [
      dom.simInitialCapital,
      dom.simWinValue,
      dom.simLossValue,
      dom.simDurationValue,
      dom.simDurationUnit,
      dom.simFreqValue,
      dom.simFreqUnit,
    ].forEach((el) => {
      el.addEventListener("input", scheduleSimulation);
      el.addEventListener("change", scheduleSimulation);
    });

    dom.simWinType.addEventListener("change", () => {
      setAffixByType(dom.simWinSuffix, dom.simWinType.value);
      triggerSimulation();
    });

    dom.simLossType.addEventListener("change", () => {
      setAffixByType(dom.simLossSuffix, dom.simLossType.value);
      triggerSimulation();
    });

    // 胜率滑块与数字输入框双向同步
    dom.simWinRateRange.addEventListener("input", () => {
      const val = dom.simWinRateRange.value;
      dom.simWinRate.value = val;
      dom.simWinRateDisplay.textContent = `${val}%`;
      scheduleSimulation();
    });

    dom.simWinRate.addEventListener("input", () => {
      const num = parseStrictNumber(dom.simWinRate.value);
      if (Number.isFinite(num)) {
        const clamped = Math.max(0, Math.min(100, num));
        dom.simWinRateRange.value = String(clamped);
        dom.simWinRateDisplay.textContent = `${num}%`;
      } else {
        dom.simWinRateDisplay.textContent = "—";
      }
      scheduleSimulation();
    });

    // 图表横轴切换 & 本金线
    dom.simXAxisTrade.addEventListener("click", () => {
      if (state.simXAxis === "trade") return;
      state.simXAxis = "trade";
      dom.simXAxisTrade.classList.add("is-active");
      dom.simXAxisTime.classList.remove("is-active");
      if (state.lastSimResult) renderSimChart(state.lastSimResult);
    });

    dom.simXAxisTime.addEventListener("click", () => {
      if (state.simXAxis === "time") return;
      state.simXAxis = "time";
      dom.simXAxisTime.classList.add("is-active");
      dom.simXAxisTrade.classList.remove("is-active");
      if (state.lastSimResult) renderSimChart(state.lastSimResult);
    });

    dom.simShowBaseline.addEventListener("change", () => {
      state.simShowBaseline = dom.simShowBaseline.checked;
      if (state.lastSimResult) renderSimChart(state.lastSimResult);
    });

    // 真实记录模式
    dom.realInitialCapital.addEventListener("input", () => {
      const val = parseStrictNumber(dom.realInitialCapital.value);
      if (!Number.isFinite(val) || val < 1) {
        state.realErrorKey = "initial";
        dom.realErrorMsg.textContent = t().real.errors.initial;
        return;
      }
      if (val > MAX_INPUT_VALUE) {
        state.realErrorKey = "initialMax";
        dom.realErrorMsg.textContent = t().real.errors.initialMax;
        return;
      }
      if (state.realErrorKey === "initial" || state.realErrorKey === "initialMax") {
        state.realErrorKey = null;
        dom.realErrorMsg.textContent = "";
      }
      state.real.initialCapital = val;
      saveRealState();
      renderRealMode();
    });

    const timeInput = document.getElementById("real-trade-time");
    timeInput.value = nowForInput();
    timeInput.addEventListener("input", () => { timeInput.dataset.edited = timeInput.value ? "1" : ""; });
    timeInput.addEventListener("focus", () => { if (!timeInput.dataset.edited) timeInput.value = nowForInput(); });
    dom.realTradeType.addEventListener("change", syncCashLabels);
    let lastTradeType = "fixed";
    const setKind = (cash) => {
      if (dom.realTradeType.value !== "cash") lastTradeType = dom.realTradeType.value;
      dom.realTradeType.value = cash ? "cash" : lastTradeType;
      dom.realTradeType.dispatchEvent(new Event("change", { bubbles: true }));
    };
    document.getElementById("real-kind-trade").addEventListener("click", () => setKind(false));
    document.getElementById("real-kind-cash").addEventListener("click", () => setKind(true));
    dom.realDirWin.addEventListener("click", () => setRealDirection("win"));
    dom.realDirLoss.addEventListener("click", () => setRealDirection("loss"));

    dom.realTradeType.addEventListener("change", () => {
      setAffixByType(dom.realTradeSuffix, dom.realTradeType.value);
    });

    dom.realTradeForm.addEventListener("submit", handleAddRealTrade);
    dom.realClearBtn.addEventListener("click", handleClearRealTrades);
    const importFile = document.getElementById("real-import-file");
    document.getElementById("real-export-btn").addEventListener("click", exportBackup);
    document.getElementById("real-import-btn").addEventListener("click", () => importFile.click());
    importFile.addEventListener("change", importBackup);

    dom.realShowBaseline.addEventListener("change", () => {
      state.realShowBaseline = dom.realShowBaseline.checked;
      renderRealMode();
    });

    // 删除单笔记录（事件委托）
    dom.realTableBody.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-delete-id]");
      if (!btn) return;
      if (!btn.dataset.confirming) {
        btn.dataset.confirming = "true";
        btn.textContent = t().real.deleteConfirm;
        setTimeout(() => {
          delete btn.dataset.confirming;
          btn.textContent = t().real.deleteBtn;
        }, 3500);
        return;
      }
      const id = btn.getAttribute("data-delete-id");
      resetClearConfirmState();
      state.realErrorKey = null;
      dom.realErrorMsg.textContent = "";
      state.real.trades = state.real.trades.filter((item) => item.id !== id);
      saveRealState();
      renderRealMode();
    });
  }

  // 另一个标签页改了记录时同步，避免互相覆盖
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY_REAL && event.key !== null) return;
    state.real = loadRealState();
    dom.realInitialCapital.value = state.real.initialCapital;
    renderRealMode();
  });

  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state.real, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `trade-log-${new Date().toLocaleDateString("en-CA")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function isValidBackup(data) {
    return (
      !!data &&
      typeof data.initialCapital === "number" &&
      data.initialCapital >= 1 &&
      data.initialCapital <= MAX_INPUT_VALUE &&
      Array.isArray(data.trades) &&
      data.trades.every(
        (x) =>
          x &&
          Number.isFinite(x.value) &&
          Math.abs(x.value) <= MAX_INPUT_VALUE &&
          ["fixed", "pct_current", "pct_initial", "cash"].includes(x.type)
      )
    );
  }

  async function importBackup(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    let data = null;
    try {
      data = JSON.parse(await file.text());
    } catch {
      data = null;
    }
    input.value = "";
    if (!isValidBackup(data)) {
      state.realErrorKey = "import";
      dom.realErrorMsg.textContent = t().real.errors.import;
      dom.realErrorMsg.scrollIntoView({ block: "center" });
      return;
    }
    if (state.real.trades.length && !window.confirm(t().real.importConfirm(data.trades.length))) return;
    state.realErrorKey = null;
    dom.realErrorMsg.textContent = "";
    state.real = {
      initialCapital: data.initialCapital,
      trades: data.trades.map((x, i) => ({
        id: `import-${Date.now().toString(36)}-${i}`,
        type: x.type,
        value: x.value,
        note: typeof x.note === "string" ? x.note.slice(0, 40) : "",
      })),
    };
    saveRealState();
    dom.realInitialCapital.value = state.real.initialCapital;
    resetClearConfirmState();
    renderRealMode();
  }

  // 供 import.js 读写实盘记录
  window.RealLog = {
    get: () => ({ lang: state.lang, capital: state.real.initialCapital, trades: state.real.trades }),
    set(capital, trades) {
      state.real = { initialCapital: capital, trades };
      state.realErrorKey = null;
      dom.realErrorMsg.textContent = "";
      dom.realInitialCapital.value = capital;
      saveRealState();
      renderRealMode();
      return !state.realErrorKey;
    },
  };

  function init() {
    dom.realInitialCapital.value = state.real.initialCapital;
    setAffixByType(dom.simWinSuffix, dom.simWinType.value);
    setAffixByType(dom.simLossSuffix, dom.simLossType.value);
    setAffixByType(dom.realTradeSuffix, dom.realTradeType.value);
    applyStaticTranslations();
    updateRealSummaryTextOnly();
    bindEvents();
    triggerSimulation();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

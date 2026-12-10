'use strict';

const {
  ItemView,
  MarkdownView,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  getLanguage,
  normalizePath,
  setIcon,
} = require('obsidian');

const VIEW_TYPE_ZONE_OVERLAP = 'zone-overlap-view';
const DATE_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const SUPPORTED_LOCALES = ['en', 'zh', 'de', 'ru', 'ja'];
const TIME_FORMATS = ['24h', '12h'];
const COPY_STYLES = ['bullet', 'compact'];
const DURATIONS = [30, 45, 60, 90, 120];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
};

const FRIENDLY_OFFSET_ABBR = {
  'Europe/London': { 0: 'GMT', 60: 'BST' },
  'Europe/Dublin': { 0: 'GMT', 60: 'IST' },
  'Europe/Lisbon': { 0: 'WET', 60: 'WEST' },
  'Europe/Berlin': { 60: 'CET', 120: 'CEST' },
  'Europe/Paris': { 60: 'CET', 120: 'CEST' },
  'Europe/Amsterdam': { 60: 'CET', 120: 'CEST' },
  'Europe/Madrid': { 60: 'CET', 120: 'CEST' },
  'Europe/Zurich': { 60: 'CET', 120: 'CEST' },
  'Europe/Rome': { 60: 'CET', 120: 'CEST' },
  'Europe/Stockholm': { 60: 'CET', 120: 'CEST' },
  'Europe/Warsaw': { 60: 'CET', 120: 'CEST' },
  'Europe/Athens': { 120: 'EET', 180: 'EEST' },
  'Europe/Helsinki': { 120: 'EET', 180: 'EEST' },
  'Australia/Adelaide': { 570: 'ACST', 630: 'ACDT' },
  'Australia/Sydney': { 600: 'AEST', 660: 'AEDT' },
  'Australia/Melbourne': { 600: 'AEST', 660: 'AEDT' },
  'Pacific/Auckland': { 720: 'NZST', 780: 'NZDT' },
};

// Friendly standard abbreviations for non-DST zones where ICU commonly outputs GMT+N
const FRIENDLY_ABBR = {
  UTC: 'UTC',
  'Etc/UTC': 'UTC',
  'Asia/Tokyo': 'JST',
  'Asia/Seoul': 'KST',
  'Asia/Shanghai': 'CST',
  'Asia/Hong_Kong': 'HKT',
  'Asia/Taipei': 'CST',
  'Asia/Singapore': 'SGT',
  'Asia/Bangkok': 'ICT',
  'Asia/Jakarta': 'WIB',
  'Asia/Manila': 'PHT',
  'Asia/Kolkata': 'IST',
  'Asia/Kathmandu': 'NPT',
  'Asia/Dubai': 'GST',
  'Asia/Riyadh': 'AST',
  'Europe/Moscow': 'MSK',
  'Europe/Istanbul': 'TRT',
  'America/Sao_Paulo': 'BRT',
  'America/Argentina/Buenos_Aires': 'ART',
  'Pacific/Honolulu': 'HST',
  'America/Phoenix': 'MST',
};

const CITY_PRESETS = [
  ['UTC', 'UTC'],
  ['Honolulu', 'Pacific/Honolulu'],
  ['Anchorage', 'America/Anchorage'],
  ['San Francisco', 'America/Los_Angeles'],
  ['Vancouver', 'America/Vancouver'],
  ['Denver', 'America/Denver'],
  ['Phoenix', 'America/Phoenix'],
  ['Chicago', 'America/Chicago'],
  ['Mexico City', 'America/Mexico_City'],
  ['New York', 'America/New_York'],
  ['Toronto', 'America/Toronto'],
  ['Bogota', 'America/Bogota'],
  ['Santiago', 'America/Santiago'],
  ['Sao Paulo', 'America/Sao_Paulo'],
  ['Buenos Aires', 'America/Argentina/Buenos_Aires'],
  ['Reykjavik', 'Atlantic/Reykjavik'],
  ['London', 'Europe/London'],
  ['Dublin', 'Europe/Dublin'],
  ['Lisbon', 'Europe/Lisbon'],
  ['Paris', 'Europe/Paris'],
  ['Berlin', 'Europe/Berlin'],
  ['Amsterdam', 'Europe/Amsterdam'],
  ['Madrid', 'Europe/Madrid'],
  ['Zurich', 'Europe/Zurich'],
  ['Rome', 'Europe/Rome'],
  ['Stockholm', 'Europe/Stockholm'],
  ['Warsaw', 'Europe/Warsaw'],
  ['Athens', 'Europe/Athens'],
  ['Helsinki', 'Europe/Helsinki'],
  ['Cairo', 'Africa/Cairo'],
  ['Johannesburg', 'Africa/Johannesburg'],
  ['Lagos', 'Africa/Lagos'],
  ['Nairobi', 'Africa/Nairobi'],
  ['Istanbul', 'Europe/Istanbul'],
  ['Moscow', 'Europe/Moscow'],
  ['Riyadh', 'Asia/Riyadh'],
  ['Dubai', 'Asia/Dubai'],
  ['Karachi', 'Asia/Karachi'],
  ['Bengaluru', 'Asia/Kolkata'],
  ['Kathmandu', 'Asia/Kathmandu'],
  ['Dhaka', 'Asia/Dhaka'],
  ['Bangkok', 'Asia/Bangkok'],
  ['Jakarta', 'Asia/Jakarta'],
  ['Singapore', 'Asia/Singapore'],
  ['Hong Kong', 'Asia/Hong_Kong'],
  ['Shanghai', 'Asia/Shanghai'],
  ['Taipei', 'Asia/Taipei'],
  ['Manila', 'Asia/Manila'],
  ['Seoul', 'Asia/Seoul'],
  ['Tokyo', 'Asia/Tokyo'],
  ['Adelaide', 'Australia/Adelaide'],
  ['Sydney', 'Australia/Sydney'],
  ['Melbourne', 'Australia/Melbourne'],
  ['Auckland', 'Pacific/Auckland'],
];

const DEFAULT_SETTINGS = {
  language: 'auto',
  notePath: 'Zone Overlap.md',
  timeFormat: '24h', // '24h' | '12h'
  copyStyle: 'bullet', // 'bullet' | 'compact'
  defaultWorkStart: 9,
  defaultWorkEnd: 18,
  defaultDuration: 60,
  activeGroup: '',
};

const MESSAGES = {
  en: {
    pluginTitle: 'Zone Overlap',
    ribbonTitle: 'Open Zone Overlap',
    cmdOpenTab: 'Open overlap planner tab',
    cmdOpenModal: 'Open overlap planner popup',
    cmdCopyBest: 'Copy best overlap slot for today',
    defaultGroupName: 'Team',
    homeBadge: 'Base',
    btnToday: 'Today',
    btnBestSlot: 'Best overlap',
    btnAddZone: 'Add zone',
    btnAddGroup: '+ Group',
    btnOpenNoteTitle: 'Open Zone Overlap note',
    btnSettingsTitle: 'Plugin settings',
    btnUndo: 'Undo',
    btnSetBaseTitle: 'Set as base time zone',
    btnRemoveZoneTitle: 'Remove time zone',
    btnDeleteGroupTitle: 'Delete current group',
    legendGolden: 'All in working hours',
    legendStretch: 'All in flexible hours',
    legendWork: 'Working hours',
    legendEdge: 'Flexible',
    legendNight: 'Off hours',
    overlapGoldenCount: n => `${n}h golden overlap`,
    overlapStretchCount: n => `${n}h flexible overlap`,
    overlapNone: 'No full overlap',
    slotQualityAllWork: (w, total) => `${w}/${total} in working hours`,
    slotQualityMixed: (w, e, n) => `${w} work · ${e} flex · ${n} off`,
    proposalHeading: 'Meeting time proposal',
    meetingTitlePlaceholder: 'Optional label (e.g. Design sync)',
    styleBullet: 'List',
    styleCompact: 'One-line',
    btnCopy: 'Copy',
    btnInsert: 'Insert',
    durationLabel: m => (m === 120 ? '2h' : `${m}m`),
    durationText: m => `${m} min`,
    minuteLabel: m => (m === 0 ? ':00' : ':30'),
    formAddZoneTitle: 'Add time zone',
    labelCityPreset: 'City or search zone',
    labelZoneId: 'IANA time zone',
    placeholderZoneId: 'e.g. America/New_York',
    labelDisplayName: 'Display label',
    placeholderDisplayName: 'e.g. Alex · New York',
    labelWorkHours: 'Working hours',
    btnSubmitAdd: 'Add',
    btnCancel: 'Cancel',
    formAddGroupTitle: 'New team group',
    placeholderGroupName: 'e.g. APAC Sync, Client Calls',
    btnCreateGroup: 'Create',
    errInvalidZone: 'Please choose or enter a valid IANA time zone (e.g. Europe/Berlin).',
    errGroupExists: 'A group with that name already exists.',
    errGroupEmpty: 'Please enter a group name.',
    errWorkRange: 'End hour must be after start hour.',
    errLastZone: 'Keep at least one time zone in the group.',
    errLastGroup: 'Keep at least one group.',
    noticeCopied: 'Copied multi-timezone proposal to clipboard.',
    noticeCopiedBest: 'Copied today’s best overlap slot to clipboard.',
    noticeInserted: 'Inserted proposal into active note.',
    noticeInsertedFallback: 'No active Markdown editor — copied proposal to clipboard.',
    noticeClipboardFail: 'Could not access clipboard.',
    noticeZoneAdded: label => `Added ${label}.`,
    noticeZoneRemoved: label => `Removed ${label}.`,
    noticeBaseChanged: label => `Base time zone set to ${label}.`,
    noticeGroupCreated: name => `Created group “${name}”.`,
    noticeGroupDeleted: name => `Deleted group “${name}”.`,
    noticeUndoOk: 'Undid last change.',
    noticeUndoFail: 'Could not undo because the note changed externally.',
    noticeConflict: 'The note changed externally — reloaded latest zones.',
    noticeBestJumped: time => `Selected best slot starting at ${time}.`,
    embedEmpty: 'Zone Overlap: add at least one valid line (Label | Area/City | 09:00-18:00).',
    // Settings (Sentence case)
    settingsStorageHeading: 'Language and storage',
    settingsLanguageName: 'Display language',
    settingsLanguageDesc: 'Choose the interface and copied-proposal language, or follow the app language.',
    settingsLanguageAuto: 'Auto (follow app language)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文 (Simplified Chinese)',
    settingsLanguageDe: 'Deutsch (German)',
    settingsLanguageRu: 'Русский (Russian)',
    settingsLanguageJa: '日本語 (Japanese)',
    settingsNotePathName: 'Zone Overlap note path',
    settingsNotePathDesc: 'Plain Markdown note where your saved team groups and time zones are stored.',
    settingsTimeFormatName: 'Default time format',
    settingsTimeFormatDesc: 'Display hours in 24-hour or 12-hour format.',
    settingsFormat24: '24-hour (14:00)',
    settingsFormat12: '12-hour (2:00 PM)',
    settingsCopyStyleName: 'Default copy layout',
    settingsCopyStyleDesc: 'Format used when copying or inserting meeting proposals.',
    settingsStyleBullet: 'Multi-line bullet list',
    settingsStyleCompact: 'Compact single line',
    settingsWorkHeading: 'Working-hour defaults',
    settingsWorkStartName: 'Default work start hour',
    settingsWorkStartDesc: 'Start hour for newly added time zones (0–22).',
    settingsWorkEndName: 'Default work end hour',
    settingsWorkEndDesc: 'End hour for newly added time zones (1–24).',
    settingsDurationName: 'Default meeting duration',
    settingsDurationDesc: 'Duration pre-selected when opening the overlap planner.',
    settingsSupportHeading: 'Support development',
    settingsSupportName: 'Enjoying this plugin?',
    settingsSupportDesc: 'This plugin is free and open source. You can support ongoing maintenance via the funding link.',
    settingsSupportBtn: 'Support developer',
  },
  zh: {
    pluginTitle: 'Zone Overlap',
    ribbonTitle: '打开时区重叠规划 (Zone Overlap)',
    cmdOpenTab: '在新标签页打开时区对比',
    cmdOpenModal: '以弹窗打开时区对比',
    cmdCopyBest: '复制今日最佳重叠时段',
    defaultGroupName: '团队',
    homeBadge: '基准',
    btnToday: '今天',
    btnBestSlot: '最佳时段',
    btnAddZone: '添加时区',
    btnAddGroup: '+ 分组',
    btnOpenNoteTitle: '打开 Zone Overlap 笔记',
    btnSettingsTitle: '插件设置',
    btnUndo: '撤回',
    btnSetBaseTitle: '设为基准时区',
    btnRemoveZoneTitle: '移除时区',
    btnDeleteGroupTitle: '删除当前分组',
    legendGolden: '全员工作时段',
    legendStretch: '全员可协调时段',
    legendWork: '工作时段',
    legendEdge: '弹性时段',
    legendNight: '非工作时段',
    overlapGoldenCount: n => `${n} 小时黄金重叠`,
    overlapStretchCount: n => `${n} 小时弹性重叠`,
    overlapNone: '无全员重叠',
    slotQualityAllWork: (w, total) => `${w}/${total} 处于工作时段`,
    slotQualityMixed: (w, e, n) => `工作 ${w} · 弹性 ${e} · 休息 ${n}`,
    proposalHeading: '多时区会议时间建议',
    meetingTitlePlaceholder: '可选标题（例如：设计同步）',
    styleBullet: '列表',
    styleCompact: '单行',
    btnCopy: '复制',
    btnInsert: '插入',
    durationLabel: m => (m === 120 ? '2小时' : `${m}分`),
    durationText: m => `${m} 分钟`,
    minuteLabel: m => (m === 0 ? ':00' : ':30'),
    formAddZoneTitle: '添加时区',
    labelCityPreset: '选择常用城市',
    labelZoneId: 'IANA 时区标识',
    placeholderZoneId: '例如：America/New_York',
    labelDisplayName: '显示名称',
    placeholderDisplayName: '例如：Alex · 纽约',
    labelWorkHours: '工作时间',
    btnSubmitAdd: '添加',
    btnCancel: '取消',
    formAddGroupTitle: '新建分组',
    placeholderGroupName: '例如：亚太同步、客户沟通',
    btnCreateGroup: '创建',
    errInvalidZone: '请选择或输入有效的 IANA 时区（如 Europe/Berlin）。',
    errGroupExists: '已存在同名分组。',
    errGroupEmpty: '请输入分组名称。',
    errWorkRange: '结束时间必须晚于开始时间。',
    errLastZone: '每个分组至少保留一个时区。',
    errLastGroup: '至少保留一个分组。',
    noticeCopied: '已复制多时区会议时间建议。',
    noticeCopiedBest: '已复制今日最佳重叠时段。',
    noticeInserted: '已插入到当前笔记。',
    noticeInsertedFallback: '未打开 Markdown 编辑器，已复制到剪贴板。',
    noticeClipboardFail: '无法访问剪贴板。',
    noticeZoneAdded: label => `已添加 ${label}。`,
    noticeZoneRemoved: label => `已移除 ${label}。`,
    noticeBaseChanged: label => `已将基准时区切换为 ${label}。`,
    noticeGroupCreated: name => `已创建分组“${name}”。`,
    noticeGroupDeleted: name => `已删除分组“${name}”。`,
    noticeUndoOk: '已撤回上一步操作。',
    noticeUndoFail: '笔记已被外部修改，无法撤回。',
    noticeConflict: '笔记已被外部修改，已重新加载最新配置。',
    noticeBestJumped: time => `已定位到最佳时段（${time} 开始）。`,
    embedEmpty: 'Zone Overlap：请至少添加一行有效时区（名称 | 区域/城市 | 09:00-18:00）。',
    settingsStorageHeading: '语言与存储',
    settingsLanguageName: '显示语言',
    settingsLanguageDesc: '选择界面和复制文案语言，或跟随应用语言。',
    settingsLanguageAuto: '自动（跟随应用语言）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Zone Overlap 笔记路径',
    settingsNotePathDesc: '用于保存分组与时区列表的纯 Markdown 笔记。',
    settingsTimeFormatName: '默认时间制式',
    settingsTimeFormatDesc: '选择 24 小时制或 12 小时制显示。',
    settingsFormat24: '24 小时制 (14:00)',
    settingsFormat12: '12 小时制 (2:00 PM)',
    settingsCopyStyleName: '默认复制格式',
    settingsCopyStyleDesc: '复制或插入会议时间建议时的默认样式。',
    settingsStyleBullet: '多行项目列表',
    settingsStyleCompact: '紧凑单行',
    settingsWorkHeading: '默认工作时间',
    settingsWorkStartName: '默认上班时间（小时）',
    settingsWorkStartDesc: '新增时区的默认开始小时（0–22）。',
    settingsWorkEndName: '默认下班时间（小时）',
    settingsWorkEndDesc: '新增时区的默认结束小时（1–24）。',
    settingsDurationName: '默认会议时长',
    settingsDurationDesc: '打开面板时默认选中的时长。',
    settingsSupportHeading: '支持开发',
    settingsSupportName: '喜欢这个插件吗？',
    settingsSupportDesc: '本插件免费且开源，您可以通过赞助链接支持后续维护。',
    settingsSupportBtn: '支持开发者',
  },
  de: {
    pluginTitle: 'Zone Overlap',
    ribbonTitle: 'Zone Overlap öffnen',
    cmdOpenTab: 'Zeitzonen-Planer als Tab öffnen',
    cmdOpenModal: 'Zeitzonen-Planer als Popup öffnen',
    cmdCopyBest: 'Beste Überschneidung für heute kopieren',
    defaultGroupName: 'Team',
    homeBadge: 'Basis',
    btnToday: 'Heute',
    btnBestSlot: 'Bester Slot',
    btnAddZone: 'Zeitzone',
    btnAddGroup: '+ Gruppe',
    btnOpenNoteTitle: 'Zone Overlap-Notiz öffnen',
    btnSettingsTitle: 'Plugin-Einstellungen',
    btnUndo: 'Rückgängig',
    btnSetBaseTitle: 'Als Basiszeitzone festlegen',
    btnRemoveZoneTitle: 'Zeitzone entfernen',
    btnDeleteGroupTitle: 'Aktuelle Gruppe löschen',
    legendGolden: 'Alle in Arbeitszeit',
    legendStretch: 'Alle flexibel erreichbar',
    legendWork: 'Arbeitszeit',
    legendEdge: 'Flexibel',
    legendNight: 'Außerhalb',
    overlapGoldenCount: n => `${n} Std. Kernzeit`,
    overlapStretchCount: n => `${n} Std. flexibel`,
    overlapNone: 'Keine Überschneidung',
    slotQualityAllWork: (w, total) => `${w}/${total} in Arbeitszeit`,
    slotQualityMixed: (w, e, n) => `${w} Arbeit · ${e} flex · ${n} frei`,
    proposalHeading: 'Terminvorschlag',
    meetingTitlePlaceholder: 'Optionaler Titel (z. B. Design-Sync)',
    styleBullet: 'Liste',
    styleCompact: 'Einzeilig',
    btnCopy: 'Kopieren',
    btnInsert: 'Einfügen',
    durationLabel: m => (m === 120 ? '2h' : `${m}m`),
    durationText: m => `${m} Min.`,
    minuteLabel: m => (m === 0 ? ':00' : ':30'),
    formAddZoneTitle: 'Zeitzone hinzufügen',
    labelCityPreset: 'Stadt auswählen',
    labelZoneId: 'IANA-Zeitzone',
    placeholderZoneId: 'z. B. America/New_York',
    labelDisplayName: 'Anzeigename',
    placeholderDisplayName: 'z. B. Alex · New York',
    labelWorkHours: 'Arbeitszeit',
    btnSubmitAdd: 'Hinzufügen',
    btnCancel: 'Abbrechen',
    formAddGroupTitle: 'Neue Gruppe',
    placeholderGroupName: 'z. B. APAC-Sync, Kunden',
    btnCreateGroup: 'Erstellen',
    errInvalidZone: 'Bitte eine gültige IANA-Zeitzone wählen (z. B. Europe/Berlin).',
    errGroupExists: 'Eine Gruppe mit diesem Namen existiert bereits.',
    errGroupEmpty: 'Bitte einen Gruppennamen eingeben.',
    errWorkRange: 'Endstunde muss nach Startstunde liegen.',
    errLastZone: 'Mindestens eine Zeitzone behalten.',
    errLastGroup: 'Mindestens eine Gruppe behalten.',
    noticeCopied: 'Terminvorschlag in die Zwischenablage kopiert.',
    noticeCopiedBest: 'Besten Slot für heute kopiert.',
    noticeInserted: 'Vorschlag in aktive Notiz eingefügt.',
    noticeInsertedFallback: 'Kein aktiver Editor — Vorschlag kopiert.',
    noticeClipboardFail: 'Kein Zugriff auf die Zwischenablage.',
    noticeZoneAdded: label => `${label} hinzugefügt.`,
    noticeZoneRemoved: label => `${label} entfernt.`,
    noticeBaseChanged: label => `Basiszeitzone ist jetzt ${label}.`,
    noticeGroupCreated: name => `Gruppe „${name}“ erstellt.`,
    noticeGroupDeleted: name => `Gruppe „${name}“ gelöscht.`,
    noticeUndoOk: 'Letzte Änderung rückgängig gemacht.',
    noticeUndoFail: 'Rückgängig fehlgeschlagen — Notiz extern geändert.',
    noticeConflict: 'Notiz extern geändert — neu geladen.',
    noticeBestJumped: time => `Bester Slot ab ${time} ausgewählt.`,
    embedEmpty: 'Zone Overlap: mindestens eine gültige Zeile angeben (Name | Region/Stadt | 09:00-18:00).',
    settingsStorageHeading: 'Sprache und Speicherort',
    settingsLanguageName: 'Anzeigesprache',
    settingsLanguageDesc: 'Sprache für Oberfläche und Vorschläge wählen oder App-Sprache nutzen.',
    settingsLanguageAuto: 'Automatisch (App-Sprache)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Pfad zur Zone Overlap-Notiz',
    settingsNotePathDesc: 'Markdown-Notiz für gespeicherte Gruppen und Zeitzonen.',
    settingsTimeFormatName: 'Standard-Zeitformat',
    settingsTimeFormatDesc: 'Uhrzeiten im 24- oder 12-Stunden-Format anzeigen.',
    settingsFormat24: '24-Stunden (14:00)',
    settingsFormat12: '12-Stunden (2:00 PM)',
    settingsCopyStyleName: 'Standard-Kopierformat',
    settingsCopyStyleDesc: 'Darstellung beim Kopieren oder Einfügen von Terminvorschlägen.',
    settingsStyleBullet: 'Mehrzeilige Liste',
    settingsStyleCompact: 'Kompakte Einzelzeile',
    settingsWorkHeading: 'Standard-Arbeitszeiten',
    settingsWorkStartName: 'Beginn der Arbeitszeit (Stunde)',
    settingsWorkStartDesc: 'Startstunde für neue Zeitzonen (0–22).',
    settingsWorkEndName: 'Ende der Arbeitszeit (Stunde)',
    settingsWorkEndDesc: 'Endstunde für neue Zeitzonen (1–24).',
    settingsDurationName: 'Standard-Dauer',
    settingsDurationDesc: 'Vorausgewählte Besprechungsdauer beim Öffnen.',
    settingsSupportHeading: 'Entwicklung unterstützen',
    settingsSupportName: 'Gefällt dir dieses Plugin?',
    settingsSupportDesc: 'Dieses Plugin ist kostenlos und Open Source. Du kannst die Weiterentwicklung unterstützen.',
    settingsSupportBtn: 'Entwicklung unterstützen',
  },
  ru: {
    pluginTitle: 'Zone Overlap',
    ribbonTitle: 'Открыть Zone Overlap',
    cmdOpenTab: 'Открыть сравнение часовых поясов во вкладке',
    cmdOpenModal: 'Открыть сравнение во всплывающем окне',
    cmdCopyBest: 'Скопировать лучший общий слот на сегодня',
    defaultGroupName: 'Команда',
    homeBadge: 'База',
    btnToday: 'Сегодня',
    btnBestSlot: 'Лучший слот',
    btnAddZone: 'Добавить',
    btnAddGroup: '+ Группа',
    btnOpenNoteTitle: 'Открыть заметку Zone Overlap',
    btnSettingsTitle: 'Настройки плагина',
    btnUndo: 'Отменить',
    btnSetBaseTitle: 'Сделать базовым поясом',
    btnRemoveZoneTitle: 'Удалить часовой пояс',
    btnDeleteGroupTitle: 'Удалить текущую группу',
    legendGolden: 'Все в рабочие часы',
    legendStretch: 'Гибкое совпадение',
    legendWork: 'Рабочие',
    legendEdge: 'Гибкие',
    legendNight: 'Нерабочие',
    overlapGoldenCount: n => `совпадает ${n} ч`,
    overlapStretchCount: n => `гибко ${n} ч`,
    overlapNone: 'Нет совпадений',
    slotQualityAllWork: (w, total) => `${w}/${total} в рабочее время`,
    slotQualityMixed: (w, e, n) => `раб. ${w} · гибк. ${e} · ночь ${n}`,
    proposalHeading: 'Предложение времени встречи',
    meetingTitlePlaceholder: 'Название (необяз., напр. Синк)',
    styleBullet: 'Список',
    styleCompact: 'В строку',
    btnCopy: 'Копировать',
    btnInsert: 'Вставить',
    durationLabel: m => (m === 120 ? '2ч' : `${m}м`),
    durationText: m => `${m} мин`,
    minuteLabel: m => (m === 0 ? ':00' : ':30'),
    formAddZoneTitle: 'Добавить часовой пояс',
    labelCityPreset: 'Выбрать город',
    labelZoneId: 'Часовой пояс IANA',
    placeholderZoneId: 'напр. America/New_York',
    labelDisplayName: 'Подпись',
    placeholderDisplayName: 'напр. Алекс · Нью-Йорк',
    labelWorkHours: 'Рабочие часы',
    btnSubmitAdd: 'Добавить',
    btnCancel: 'Отмена',
    formAddGroupTitle: 'Новая группа',
    placeholderGroupName: 'напр. Дизайн, Клиенты',
    btnCreateGroup: 'Создать',
    errInvalidZone: 'Укажите корректный пояс IANA (напр. Europe/Berlin).',
    errGroupExists: 'Группа с таким названием уже существует.',
    errGroupEmpty: 'Введите название группы.',
    errWorkRange: 'Час окончания должен быть позже начала.',
    errLastZone: 'В группе должен остаться хотя бы один пояс.',
    errLastGroup: 'Должна остаться хотя бы одна группа.',
    noticeCopied: 'Предложение скопировано в буфер обмена.',
    noticeCopiedBest: 'Лучший общий слот на сегодня скопирован.',
    noticeInserted: 'Предложение вставлено в заметку.',
    noticeInsertedFallback: 'Нет активного редактора — текст скопирован.',
    noticeClipboardFail: 'Не удалось получить доступ к буферу обмена.',
    noticeZoneAdded: label => `Добавлен пояс: ${label}.`,
    noticeZoneRemoved: label => `Удалён пояс: ${label}.`,
    noticeBaseChanged: label => `Базовый пояс: ${label}.`,
    noticeGroupCreated: name => `Создана группа «${name}».`,
    noticeGroupDeleted: name => `Удалена группа «${name}».`,
    noticeUndoOk: 'Последнее действие отменено.',
    noticeUndoFail: 'Не удалось отменить — заметка изменена извне.',
    noticeConflict: 'Заметка изменена извне — данные обновлены.',
    noticeBestJumped: time => `Выбран лучший слот с ${time}.`,
    embedEmpty: 'Zone Overlap: добавьте хотя бы одну строку (Имя | Region/City | 09:00-18:00).',
    settingsStorageHeading: 'Язык и хранение',
    settingsLanguageName: 'Язык интерфейса',
    settingsLanguageDesc: 'Язык интерфейса и предложений или язык приложения.',
    settingsLanguageAuto: 'Авто (как в приложении)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Путь к заметке Zone Overlap',
    settingsNotePathDesc: 'Markdown-заметка со списком групп и часовых поясов.',
    settingsTimeFormatName: 'Формат времени по умолчанию',
    settingsTimeFormatDesc: '24-часовой или 12-часовой формат.',
    settingsFormat24: '24 часа (14:00)',
    settingsFormat12: '12 часов (2:00 PM)',
    settingsCopyStyleName: 'Стиль копирования по умолчанию',
    settingsCopyStyleDesc: 'Формат при копировании и вставке предложения.',
    settingsStyleBullet: 'Многострочный список',
    settingsStyleCompact: 'Компактная строка',
    settingsWorkHeading: 'Рабочие часы по умолчанию',
    settingsWorkStartName: 'Начало рабочего дня (час)',
    settingsWorkStartDesc: 'Для новых часовых поясов (0–22).',
    settingsWorkEndName: 'Конец рабочего дня (час)',
    settingsWorkEndDesc: 'Для новых часовых поясов (1–24).',
    settingsDurationName: 'Длительность встречи по умолчанию',
    settingsDurationDesc: 'Длительность, выбираемая при открытии.',
    settingsSupportHeading: 'Поддержать разработку',
    settingsSupportName: 'Нравится плагин?',
    settingsSupportDesc: 'Плагин бесплатный и с открытым исходным кодом. Вы можете поддержать его развитие.',
    settingsSupportBtn: 'Поддержать разработчика',
  },
  ja: {
    pluginTitle: 'Zone Overlap',
    ribbonTitle: '時差・重複時間帯プランナー (Zone Overlap) を開く',
    cmdOpenTab: '時差比較プランナーをタブで開く',
    cmdOpenModal: '時差比較プランナーをポップアップで開く',
    cmdCopyBest: '今日の最適重複スロットをコピーする',
    defaultGroupName: 'チーム',
    homeBadge: '基準',
    btnToday: '今日',
    btnBestSlot: '最適枠へ',
    btnAddZone: '都市を追加',
    btnAddGroup: '+ グループ',
    btnOpenNoteTitle: 'Zone Overlap ノートを開く',
    btnSettingsTitle: 'プラグイン設定',
    btnUndo: '元に戻す',
    btnSetBaseTitle: '基準タイムゾーンにする',
    btnRemoveZoneTitle: 'このタイムゾーンを削除',
    btnDeleteGroupTitle: '現在のグループを削除',
    legendGolden: '全員の稼働時間内',
    legendStretch: '全員が調整可能',
    legendWork: '稼働時間',
    legendEdge: '前後枠',
    legendNight: '時間外',
    overlapGoldenCount: n => `全員稼働 ${n}時間`,
    overlapStretchCount: n => `調整可能 ${n}時間`,
    overlapNone: '全員重複なし',
    slotQualityAllWork: (w, total) => `${w}/${total} 稼働時間内`,
    slotQualityMixed: (w, e, n) => `稼働 ${w} · 前後 ${e} · 時間外 ${n}`,
    proposalHeading: '複数タイムゾーン候補文',
    meetingTitlePlaceholder: '任意タイトル（例：定例MTG）',
    styleBullet: '箇条書き',
    styleCompact: '1行',
    btnCopy: 'コピー',
    btnInsert: 'ノートに挿入',
    durationLabel: m => (m === 120 ? '2時間' : `${m}分`),
    durationText: m => `${m}分`,
    minuteLabel: m => (m === 0 ? ':00' : ':30'),
    formAddZoneTitle: 'タイムゾーンを追加',
    labelCityPreset: '主要都市から選ぶ',
    labelZoneId: 'IANA タイムゾーン',
    placeholderZoneId: '例：America/New_York',
    labelDisplayName: '表示ラベル',
    placeholderDisplayName: '例：Alex · New York',
    labelWorkHours: '稼働時間帯',
    btnSubmitAdd: '追加する',
    btnCancel: 'キャンセル',
    formAddGroupTitle: '新しいグループ',
    placeholderGroupName: '例：北米連携、欧州チーム',
    btnCreateGroup: '作成',
    errInvalidZone: '有効な IANA タイムゾーンを選択または入力してください（例：Europe/Berlin）。',
    errGroupExists: '同じ名前のグループがすでにあります。',
    errGroupEmpty: 'グループ名を入力してください。',
    errWorkRange: '終了時刻は開始時刻より後にしてください。',
    errLastZone: 'グループには最低 1 つのタイムゾーンが必要です。',
    errLastGroup: '最低 1 つのグループが必要です。',
    noticeCopied: '候補文をクリップボードにコピーしました。',
    noticeCopiedBest: '今日の最適重複スロットをコピーしました。',
    noticeInserted: '候補文を現在のノートに挿入しました。',
    noticeInsertedFallback: 'Markdownエディタが未選択のため、候補文をコピーしました。',
    noticeClipboardFail: 'クリップボードにコピーできませんでした。',
    noticeZoneAdded: label => `${label} を追加しました。`,
    noticeZoneRemoved: label => `${label} を削除しました。`,
    noticeBaseChanged: label => `基準タイムゾーンを ${label} に変更しました。`,
    noticeGroupCreated: name => `グループ「${name}」を作成しました。`,
    noticeGroupDeleted: name => `グループ「${name}」を削除しました。`,
    noticeUndoOk: '直前の操作を元に戻しました。',
    noticeUndoFail: 'ノートが外部で変更されたため元に戻せませんでした。',
    noticeConflict: 'ノートが外部で変更されたため最新を読み込みました。',
    noticeBestJumped: time => `最適な開始時刻（${time}）を選択しました。`,
    embedEmpty: 'Zone Overlap：有効な行を 1 行以上入力してください（名前 | Area/City | 09:00-18:00）。',
    settingsStorageHeading: '言語と保存先',
    settingsLanguageName: '表示言語',
    settingsLanguageDesc: '画面とコピー候補文の言語を選択するか、アプリの言語設定に合わせます。',
    settingsLanguageAuto: '自動（アプリの言語に合わせる）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Zone Overlap ノートパス',
    settingsNotePathDesc: '保存したグループとタイムゾーンを管理する標準Markdownノートです。',
    settingsTimeFormatName: '既定の時刻表記',
    settingsTimeFormatDesc: '24時間表記または12時間表記を選びます。',
    settingsFormat24: '24時間表記 (14:00)',
    settingsFormat12: '12時間表記 (2:00 PM)',
    settingsCopyStyleName: '既定のコピー形式',
    settingsCopyStyleDesc: '候補文コピー／挿入時のレイアウトです。',
    settingsStyleBullet: '箇条書き（複数行）',
    settingsStyleCompact: 'コンパクト（1行）',
    settingsWorkHeading: '稼働時間の既定値',
    settingsWorkStartName: '既定の開始時刻（時）',
    settingsWorkStartDesc: '新規追加時の稼働開始時刻（0〜22）。',
    settingsWorkEndName: '既定の終了時刻（時）',
    settingsWorkEndDesc: '新規追加時の稼働終了時刻（1〜24）。',
    settingsDurationName: '既定の会議時間',
    settingsDurationDesc: 'プランナーを開いたときの初期選択時間です。',
    settingsSupportHeading: '開発を支援',
    settingsSupportName: 'このプラグインが役立ちましたか？',
    settingsSupportDesc: '本プラグインは無料で公開しています。開発・保守の支援リンクから応援いただけます。',
    settingsSupportBtn: '開発者を支援する',
  },
};

const partsFormatterCache = new Map();
const abbrFormatterCache = new Map();

function renderIcon(el, name) {
  if (typeof setIcon === 'function') setIcon(el, name);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function clampInt(val, min, max, fallback) {
  const n = Number.parseInt(String(val), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeLinePart(text) {
  return String(text || '').replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeNotePath(rawPath, fallback) {
  const cleaned = String(rawPath || '').trim() || fallback;
  const withExt = cleaned.toLowerCase().endsWith('.md') ? cleaned : `${cleaned}.md`;
  return normalizePath(withExt);
}

function detectObsidianLocale() {
  try {
    if (typeof getLanguage === 'function') {
      const lang = String(getLanguage() || '').trim().toLowerCase();
      if (lang) {
        const prefix = lang.split(/[-_]/)[0];
        if (SUPPORTED_LOCALES.includes(prefix)) return prefix;
      }
    }
  } catch {
    // fallback
  }
  return 'en';
}

function resolveLocale(settingLang) {
  if (settingLang && settingLang !== 'auto' && SUPPORTED_LOCALES.includes(settingLang)) {
    return settingLang;
  }
  return detectObsidianLocale();
}

function validateTimeZone(tz) {
  const cleaned = String(tz || '').trim();
  if (!cleaned || cleaned.length > 80) return null;
  try {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: cleaned });
    return fmt.resolvedOptions().timeZone || cleaned;
  } catch {
    return null;
  }
}

function detectLocalTimeZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && validateTimeZone(tz)) return tz;
  } catch {
    // fallback
  }
  return 'UTC';
}

function formatOffsetLabel(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMinutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${pad2(m)}`;
}

function getZonedParts(utcMs, timeZone) {
  const safeMs = Math.floor(utcMs / MINUTE_MS) * MINUTE_MS;
  let fmt = partsFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
    partsFormatterCache.set(timeZone, fmt);
  }
  const tokens = {};
  for (const part of fmt.formatToParts(new Date(safeMs))) {
    if (part.type !== 'literal') tokens[part.type] = part.value;
  }
  const year = Number(tokens.year);
  const month = Number(tokens.month);
  const day = Number(tokens.day);
  const hour = Number(tokens.hour) === 24 ? 0 : Number(tokens.hour);
  const minute = Number(tokens.minute);
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = dowMap[tokens.weekday] ?? 0;
  const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offsetMinutes = Math.round((asUtc - safeMs) / MINUTE_MS);

  let aFmt = abbrFormatterCache.get(timeZone);
  if (!aFmt) {
    aFmt = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' });
    abbrFormatterCache.set(timeZone, aFmt);
  }
  const tzPart = aFmt.formatToParts(new Date(safeMs)).find(p => p.type === 'timeZoneName');
  let tzAbbr = tzPart ? tzPart.value : formatOffsetLabel(offsetMinutes);
  if (/^GMT[+-]?\d/.test(tzAbbr)) {
    const byOffset = FRIENDLY_OFFSET_ABBR[timeZone] && FRIENDLY_OFFSET_ABBR[timeZone][offsetMinutes];
    if (byOffset) tzAbbr = byOffset;
    else if (FRIENDLY_ABBR[timeZone]) tzAbbr = FRIENDLY_ABBR[timeZone];
  } else if (tzAbbr === 'GMT' && (timeZone === 'UTC' || timeZone === 'Etc/UTC')) {
    tzAbbr = 'UTC';
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    dateStr,
    offsetMinutes,
    offsetLabel: formatOffsetLabel(offsetMinutes),
    tzAbbr,
  };
}

function parseDateParts(dayStr) {
  if (!DATE_RE.test(String(dayStr || ''))) return null;
  const [y, m, d] = dayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return { y, m, d, utcMs: dt.getTime() };
}

function diffDays(fromDay, toDay) {
  const a = parseDateParts(fromDay);
  const b = parseDateParts(toDay);
  if (!a || !b) return 0;
  return Math.round((b.utcMs - a.utcMs) / DATE_MS);
}

function getTodayInZone(timeZone, nowMs = Date.now()) {
  return getZonedParts(nowMs, timeZone).dateStr;
}

function localDateTimeToUtcMs(dateStr, hour, minute, timeZone) {
  const p = parseDateParts(dateStr);
  if (!p) return Date.now();
  const target = Date.UTC(p.y, p.m - 1, p.d, hour, minute, 0, 0);
  let guess = target;
  for (let i = 0; i < 3; i += 1) {
    const off = getZonedParts(guess, timeZone).offsetMinutes;
    const next = target - off * MINUTE_MS;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

function formatClock(hour, minute, timeFormat) {
  if (timeFormat === '12h') {
    const suffix = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:${pad2(minute)} ${suffix}`;
  }
  return `${pad2(hour)}:${pad2(minute)}`;
}

function formatCellHour(hour, minute, timeFormat) {
  if (timeFormat === '12h') {
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    const ampm = hour >= 12 ? 'p' : 'a';
    return minute === 0 ? `${h12}${ampm}` : `${h12}:${pad2(minute)}`;
  }
  return minute === 0 ? pad2(hour) : `${pad2(hour)}:${pad2(minute)}`;
}

function classifyMinute(minuteOfDay, workStart, workEnd) {
  const startM = workStart * 60;
  const endM = workEnd * 60;
  const edgeStartM = Math.max(0, (workStart - 2) * 60);
  const edgeEndM = Math.min(24 * 60, (workEnd + 3) * 60);
  if (minuteOfDay >= startM && minuteOfDay < endM) return 'work';
  if (minuteOfDay >= edgeStartM && minuteOfDay < edgeEndM) return 'edge';
  return 'night';
}

function classifyRowSlot(startUtcMs, durationMin, row) {
  const pStart = getZonedParts(startUtcMs, row.tz);
  const pEnd = getZonedParts(startUtcMs + Math.max(1, durationMin - 1) * MINUTE_MS, row.tz);
  const c1 = classifyMinute(pStart.hour * 60 + pStart.minute, row.workStart, row.workEnd);
  const c2 = classifyMinute(pEnd.hour * 60 + pEnd.minute, row.workStart, row.workEnd);
  const rank = { work: 2, edge: 1, night: 0 };
  return rank[c1] <= rank[c2] ? c1 : c2;
}

function evaluateSlot(startUtcMs, durationMin, rows) {
  let work = 0;
  let edge = 0;
  let night = 0;
  let middayDist = 0;
  const perRow = [];

  for (const row of rows) {
    const status = classifyRowSlot(startUtcMs, durationMin, row);
    perRow.push(status);
    if (status === 'work') work += 1;
    else if (status === 'edge') edge += 1;
    else night += 1;

    const mid = getZonedParts(startUtcMs + (durationMin / 2) * MINUTE_MS, row.tz);
    const ideal = ((row.workStart + row.workEnd) / 2) * 60;
    middayDist += Math.abs(mid.hour * 60 + mid.minute - ideal);
  }

  let quality = 'off';
  if (rows.length > 0 && work === rows.length) quality = 'golden';
  else if (rows.length > 0 && night === 0) quality = 'stretch';

  const score = work * 1000 + edge * 250 - night * 500 - middayDist * 0.1;
  return { work, edge, night, quality, score, perRow };
}

function findBestStartHour(dateStr, startMinute, durationMin, rows) {
  if (!rows.length) return 9;
  const baseTz = rows[0].tz;
  let bestHour = 9;
  let bestScore = -Infinity;
  for (let h = 0; h < 24; h += 1) {
    const utcMs = localDateTimeToUtcMs(dateStr, h, startMinute, baseTz);
    const ev = evaluateSlot(utcMs, durationMin, rows);
    if (ev.score > bestScore) {
      bestScore = ev.score;
      bestHour = h;
    }
  }
  return bestHour;
}

function buildDefaultGroups(localTz, workStart, workEnd, defaultName) {
  const candidates = [
    [localTz.split('/').pop().replace(/_/g, ' '), localTz],
    ['London', 'Europe/London'],
    ['Berlin', 'Europe/Berlin'],
    ['New York', 'America/New_York'],
    ['Tokyo', 'Asia/Tokyo'],
  ];
  const seen = new Set();
  const zones = [];
  for (const [label, tz] of candidates) {
    const canonical = validateTimeZone(tz);
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    zones.push({ label, tz: canonical, workStart, workEnd });
    if (zones.length >= 4) break;
  }
  return [{ name: defaultName || 'Team', zones }];
}

function parseZoneLine(rawLine, defaultWorkStart, defaultWorkEnd) {
  const m = rawLine.match(/^\s*[-*+]\s+(.+)$/);
  if (!m) return null;
  const body = m[1].trim();
  const cols = body.split('|').map(s => s.trim());
  let label = '';
  let tzRaw = '';
  let hoursRaw = '';

  if (cols.length >= 2) {
    label = cols[0];
    tzRaw = cols[1];
    hoursRaw = cols[2] || '';
  } else {
    tzRaw = cols[0];
    label = tzRaw.split('/').pop().replace(/_/g, ' ');
  }

  const canonical = validateTimeZone(tzRaw);
  if (!canonical) return null;

  let workStart = defaultWorkStart;
  let workEnd = defaultWorkEnd;
  const hm = hoursRaw.match(/^(\d{1,2})(?::\d{2})?\s*[-–—]\s*(\d{1,2})(?::\d{2})?$/);
  if (hm) {
    const s = clampInt(hm[1], 0, 23, defaultWorkStart);
    const e = clampInt(hm[2], 1, 24, defaultWorkEnd);
    if (e > s) {
      workStart = s;
      workEnd = e;
    }
  }

  return {
    label: sanitizeLinePart(label) || canonical.split('/').pop().replace(/_/g, ' '),
    tz: canonical,
    workStart,
    workEnd,
  };
}

function parseGroupsMarkdown(content, defaultWorkStart, defaultWorkEnd, fallbackGroupName) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const groups = [];
  let current = null;
  let inFrontmatter = false;
  let inFence = false;
  let fenceChar = '';

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && line.trim() === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (line.trim() === '---' || line.trim() === '...') inFrontmatter = false;
      continue;
    }
    const fm = line.match(/^\s*(`{3,}|~{3,})/);
    if (fm) {
      const ch = fm[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inFence) continue;

    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      current = { name: sanitizeLinePart(h[1]), zones: [] };
      groups.push(current);
      continue;
    }

    const zone = parseZoneLine(line, defaultWorkStart, defaultWorkEnd);
    if (zone) {
      if (!current) {
        current = { name: fallbackGroupName || 'Team', zones: [] };
        groups.push(current);
      }
      current.zones.push(zone);
    }
  }

  return groups.filter(g => g.zones.length > 0);
}

function serializeGroupsMarkdown(groups) {
  const lines = ['# Zone Overlap', ''];
  for (const group of groups) {
    if (!group.zones.length) continue;
    lines.push(`## ${sanitizeLinePart(group.name)}`);
    for (const z of group.zones) {
      lines.push(`- ${sanitizeLinePart(z.label)} | ${z.tz} | ${pad2(z.workStart)}:00-${pad2(z.workEnd)}:00`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function buildProposalText(options) {
  const { startUtcMs, durationMin, rows, timeFormat, copyStyle, title, locale, t } = options;
  if (!rows.length) return '';
  const endUtcMs = startUtcMs + durationMin * MINUTE_MS;
  const baseStart = getZonedParts(startUtcMs, rows[0].tz);
  const wd = (WEEKDAYS[locale] || WEEKDAYS.en)[baseStart.weekday];
  const cleanTitle = String(title || '').replace(/[\r\n]+/g, ' ').trim();

  if (copyStyle === 'compact') {
    const pieces = rows.map(row => {
      const s = getZonedParts(startUtcMs, row.tz);
      const shift = diffDays(baseStart.dateStr, s.dateStr);
      const shiftTag = shift > 0 ? ` (+${shift}d)` : (shift < 0 ? ` (${shift}d)` : '');
      return `${formatClock(s.hour, s.minute, timeFormat)} ${s.tzAbbr}${shiftTag}`;
    });
    const prefix = cleanTitle
      ? `${cleanTitle} — ${baseStart.dateStr} (${wd}, ${t.durationText(durationMin)}): `
      : `${baseStart.dateStr} (${wd}, ${t.durationText(durationMin)}): `;
    return `${prefix}${pieces.join(' / ')}`;
  }

  const header = cleanTitle
    ? `**${cleanTitle}** — ${baseStart.dateStr} (${wd}, ${t.durationText(durationMin)})`
    : `${baseStart.dateStr} (${wd}, ${t.durationText(durationMin)})`;
  const lines = [header];
  for (const row of rows) {
    const s = getZonedParts(startUtcMs, row.tz);
    const e = getZonedParts(endUtcMs, row.tz);
    const shift = diffDays(baseStart.dateStr, s.dateStr);
    const shiftTag = shift > 0 ? ` (+${shift}d)` : (shift < 0 ? ` (${shift}d)` : '');
    const endShift = diffDays(s.dateStr, e.dateStr);
    const endTag = endShift > 0 ? ' +1d' : '';
    lines.push(`- ${row.label}: ${formatClock(s.hour, s.minute, timeFormat)}–${formatClock(e.hour, e.minute, timeFormat)}${endTag} ${s.tzAbbr} (${s.offsetLabel})${shiftTag}`);
  }
  return lines.join('\n');
}

function parseEmbedBlock(source, defaultWorkStart, defaultWorkEnd) {
  const cfg = {
    date: '',
    hour: null,
    minute: 0,
    duration: 60,
    format: null,
    title: '',
    zones: [],
  };
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (/^[-*+]\s+/.test(trimmed)) {
      const z = parseZoneLine(trimmed, defaultWorkStart, defaultWorkEnd);
      if (z) cfg.zones.push(z);
      continue;
    }
    const sep = trimmed.indexOf(':');
    if (sep < 0) continue;
    const key = trimmed.slice(0, sep).trim().toLowerCase();
    const val = trimmed.slice(sep + 1).trim();
    if (key === 'date' && parseDateParts(val)) cfg.date = val;
    else if (key === 'time') {
      const tm = val.match(/^(\d{1,2})(?::(\d{2}))?$/);
      if (tm) {
        cfg.hour = clampInt(tm[1], 0, 23, 9);
        cfg.minute = Number(tm[2]) >= 30 ? 30 : 0;
      }
    } else if (key === 'duration') {
      cfg.duration = clampInt(val, 15, 240, 60);
    } else if (key === 'format' && TIME_FORMATS.includes(val.toLowerCase())) {
      cfg.format = val.toLowerCase();
    } else if (key === 'title') {
      cfg.title = val;
    }
  }
  return cfg;
}

class ZoneOverlapBoard {
  constructor(containerEl, plugin, options = {}) {
    this.containerEl = containerEl;
    this.plugin = plugin;
    this.compact = Boolean(options.compact);
    this.onCloseRequest = options.onCloseRequest || null;
    this.fixedGroups = options.fixedGroups || null;
    this.groups = [];
    this.undoStack = [];
    this.addZoneOpen = false;
    this.addGroupOpen = false;
    this.state = {
      groupIndex: 0,
      dateStr: options.dateStr || '',
      startHour: options.startHour != null ? options.startHour : null,
      startMinute: options.startMinute === 30 ? 30 : 0,
      durationMin: options.durationMin || plugin.settings.defaultDuration || 60,
      timeFormat: options.timeFormat || plugin.settings.timeFormat || '24h',
      copyStyle: options.copyStyle || plugin.settings.copyStyle || 'bullet',
      meetingTitle: options.meetingTitle || '',
    };
  }

  async init() {
    await this.loadGroups();
    const active = this.getActiveGroup();
    if (!this.state.dateStr) {
      this.state.dateStr = getTodayInZone(active.zones[0].tz);
    }
    if (this.state.startHour == null) {
      this.state.startHour = findBestStartHour(
        this.state.dateStr,
        this.state.startMinute,
        this.state.durationMin,
        active.zones
      );
    }
    this.render();
  }

  async loadGroups() {
    if (this.fixedGroups) {
      this.groups = this.fixedGroups;
      this.state.groupIndex = 0;
      return;
    }
    const { groups } = await this.plugin.loadGroups();
    this.groups = groups;
    const savedName = this.plugin.settings.activeGroup;
    const idx = savedName ? this.groups.findIndex(g => g.name === savedName) : -1;
    this.state.groupIndex = idx >= 0 ? idx : Math.min(this.state.groupIndex, Math.max(0, this.groups.length - 1));
  }

  getActiveGroup() {
    return this.groups[this.state.groupIndex] || this.groups[0];
  }

  async commitGroups(nextGroups, nextGroupName, noticeMsg) {
    const { t } = this.plugin.getLocaleBundle();
    const res = await this.plugin.saveGroups(nextGroups);
    if (!res.ok) {
      new Notice(t.noticeConflict);
      await this.loadGroups();
      this.render();
      return false;
    }
    this.undoStack.push({
      previousContent: res.previousContent,
      expectedContent: res.nextContent,
    });
    if (this.undoStack.length > 20) this.undoStack.shift();
    this.groups = nextGroups;
    if (nextGroupName) {
      const idx = this.groups.findIndex(g => g.name === nextGroupName);
      if (idx >= 0) this.state.groupIndex = idx;
      this.plugin.settings.activeGroup = nextGroupName;
      await this.plugin.saveSettings();
    } else if (this.state.groupIndex >= this.groups.length) {
      this.state.groupIndex = Math.max(0, this.groups.length - 1);
    }
    if (noticeMsg) new Notice(noticeMsg);
    this.render();
    return true;
  }

  async performUndo() {
    const { t } = this.plugin.getLocaleBundle();
    const entry = this.undoStack.pop();
    if (!entry) return;
    const ok = await this.plugin.restoreSnapshot(entry);
    new Notice(ok ? t.noticeUndoOk : t.noticeUndoFail);
    await this.loadGroups();
    this.render();
  }

  render() {
    const { locale, t } = this.plugin.getLocaleBundle();
    const group = this.getActiveGroup();
    if (!group || !group.zones.length) {
      this.containerEl.empty();
      this.containerEl.createDiv({ cls: 'zo-empty', text: t.embedEmpty });
      return;
    }

    const rows = group.zones;
    const baseTz = rows[0].tz;
    const baseDate = this.state.dateStr || getTodayInZone(baseTz);
    const colUtc = [];
    const colEval = [];
    let goldenCount = 0;
    let stretchCount = 0;

    for (let h = 0; h < 24; h += 1) {
      const utcMs = localDateTimeToUtcMs(baseDate, h, this.state.startMinute, baseTz);
      const ev = evaluateSlot(utcMs, this.state.durationMin, rows);
      colUtc.push(utcMs);
      colEval.push(ev);
      if (ev.quality === 'golden') goldenCount += 1;
      else if (ev.quality === 'stretch') stretchCount += 1;
    }

    this.containerEl.empty();
    const root = this.containerEl.createDiv({ cls: `zo-root ${this.compact ? 'is-compact' : ''}` });

    // ── Toolbar ──
    if (!this.compact) {
      const topbar = root.createDiv({ cls: 'zo-topbar' });
      const left = topbar.createDiv({ cls: 'zo-top-left' });

      const dateInput = left.createEl('input', {
        type: 'date',
        cls: 'zo-date-input',
        value: baseDate,
      });
      dateInput.addEventListener('change', () => {
        if (parseDateParts(dateInput.value)) {
          this.state.dateStr = dateInput.value;
          this.render();
        }
      });

      const todayBtn = left.createEl('button', {
        type: 'button',
        cls: 'zo-btn',
        text: t.btnToday,
      });
      todayBtn.addEventListener('click', () => {
        this.state.dateStr = getTodayInZone(baseTz);
        this.render();
      });

      const bestBtn = left.createEl('button', {
        type: 'button',
        cls: 'zo-btn is-golden',
      });
      const bIcon = bestBtn.createSpan({ cls: 'zo-btn-icon' });
      renderIcon(bIcon, 'sparkles');
      bestBtn.createSpan({ text: t.btnBestSlot });
      bestBtn.addEventListener('click', () => {
        const bestH = findBestStartHour(baseDate, this.state.startMinute, this.state.durationMin, rows);
        this.state.startHour = bestH;
        const label = formatClock(bestH, this.state.startMinute, this.state.timeFormat);
        new Notice(t.noticeBestJumped(label));
        this.render();
      });

      const statusText = goldenCount > 0
        ? t.overlapGoldenCount(goldenCount)
        : (stretchCount > 0 ? t.overlapStretchCount(stretchCount) : t.overlapNone);
      left.createSpan({
        cls: `zo-overlap-pill ${goldenCount > 0 ? 'is-golden' : (stretchCount > 0 ? 'is-stretch' : '')}`,
        text: statusText,
      });

      const right = topbar.createDiv({ cls: 'zo-top-right' });

      // 24h / 12h toggle
      const fmtSeg = right.createDiv({ cls: 'zo-segment' });
      for (const fmt of TIME_FORMATS) {
        const btn = fmtSeg.createEl('button', {
          type: 'button',
          cls: `zo-seg-btn ${this.state.timeFormat === fmt ? 'is-active' : ''}`,
          text: fmt.toUpperCase(),
        });
        btn.addEventListener('click', async () => {
          this.state.timeFormat = fmt;
          this.plugin.settings.timeFormat = fmt;
          await this.plugin.saveSettings();
          this.render();
        });
      }

      const addZoneBtn = right.createEl('button', {
        type: 'button',
        cls: `zo-btn is-primary ${this.addZoneOpen ? 'is-open' : ''}`,
      });
      const azIcon = addZoneBtn.createSpan({ cls: 'zo-btn-icon' });
      renderIcon(azIcon, this.addZoneOpen ? 'minus' : 'plus');
      addZoneBtn.createSpan({ text: t.btnAddZone });
      addZoneBtn.addEventListener('click', () => {
        this.addZoneOpen = !this.addZoneOpen;
        if (this.addZoneOpen) this.addGroupOpen = false;
        this.render();
      });

      const openNoteBtn = right.createEl('button', {
        type: 'button',
        cls: 'zo-icon-btn',
        attr: { 'aria-label': t.btnOpenNoteTitle, title: t.btnOpenNoteTitle },
      });
      renderIcon(openNoteBtn, 'file-text');
      openNoteBtn.addEventListener('click', async () => {
        await this.plugin.openZonesNote();
        if (this.onCloseRequest) this.onCloseRequest();
      });

      const settingsBtn = right.createEl('button', {
        type: 'button',
        cls: 'zo-icon-btn',
        attr: { 'aria-label': t.btnSettingsTitle, title: t.btnSettingsTitle },
      });
      renderIcon(settingsBtn, 'settings');
      settingsBtn.addEventListener('click', () => {
        if (this.onCloseRequest) this.onCloseRequest();
        if (this.plugin.app.setting && typeof this.plugin.app.setting.open === 'function') {
          this.plugin.app.setting.open();
          this.plugin.app.setting.openTabById(this.plugin.manifest.id);
        }
      });

      // ── Groups & Slot Controls Row ──
      const subRow = root.createDiv({ cls: 'zo-subrow' });
      const groupWrap = subRow.createDiv({ cls: 'zo-groups' });
      this.groups.forEach((g, idx) => {
        const chip = groupWrap.createEl('button', {
          type: 'button',
          cls: `zo-group-chip ${idx === this.state.groupIndex ? 'is-active' : ''}`,
          text: `${g.name} (${g.zones.length})`,
        });
        chip.addEventListener('click', async () => {
          this.state.groupIndex = idx;
          this.plugin.settings.activeGroup = g.name;
          await this.plugin.saveSettings();
          this.state.startHour = findBestStartHour(
            this.state.dateStr,
            this.state.startMinute,
            this.state.durationMin,
            g.zones
          );
          this.render();
        });
      });

      const newGroupChip = groupWrap.createEl('button', {
        type: 'button',
        cls: 'zo-group-chip is-add',
        text: t.btnAddGroup,
      });
      newGroupChip.addEventListener('click', () => {
        this.addGroupOpen = !this.addGroupOpen;
        if (this.addGroupOpen) this.addZoneOpen = false;
        this.render();
      });

      if (this.groups.length > 1) {
        const delGroupBtn = groupWrap.createEl('button', {
          type: 'button',
          cls: 'zo-mini-icon-btn is-danger',
          attr: { 'aria-label': t.btnDeleteGroupTitle, title: t.btnDeleteGroupTitle },
        });
        renderIcon(delGroupBtn, 'trash-2');
        delGroupBtn.addEventListener('click', async () => {
          const removedName = group.name;
          const next = this.groups.filter((_, i) => i !== this.state.groupIndex);
          await this.commitGroups(next, next[0].name, t.noticeGroupDeleted(removedName));
        });
      }

      const slotCtrls = subRow.createDiv({ cls: 'zo-slot-ctrls' });

      // Start minute (:00 / :30)
      const minSeg = slotCtrls.createDiv({ cls: 'zo-segment' });
      for (const m of [0, 30]) {
        const btn = minSeg.createEl('button', {
          type: 'button',
          cls: `zo-seg-btn ${this.state.startMinute === m ? 'is-active' : ''}`,
          text: t.minuteLabel(m),
        });
        btn.addEventListener('click', () => {
          this.state.startMinute = m;
          this.render();
        });
      }

      // Duration selector
      const durSeg = slotCtrls.createDiv({ cls: 'zo-segment' });
      for (const dur of DURATIONS) {
        const btn = durSeg.createEl('button', {
          type: 'button',
          cls: `zo-seg-btn ${this.state.durationMin === dur ? 'is-active' : ''}`,
          text: t.durationLabel(dur),
        });
        btn.addEventListener('click', () => {
          this.state.durationMin = dur;
          this.render();
        });
      }

      if (this.undoStack.length > 0) {
        const undoBtn = slotCtrls.createEl('button', {
          type: 'button',
          cls: 'zo-btn',
        });
        const uIcon = undoBtn.createSpan({ cls: 'zo-btn-icon' });
        renderIcon(uIcon, 'undo-2');
        undoBtn.createSpan({ text: t.btnUndo });
        undoBtn.addEventListener('click', () => this.performUndo());
      }

      if (this.addZoneOpen) this.renderAddZoneForm(root, group, t);
      if (this.addGroupOpen) this.renderAddGroupForm(root, t);
    }

    // ── Legend ──
    const legend = root.createDiv({ cls: 'zo-legend' });
    const legendItems = [
      ['is-golden', t.legendGolden],
      ['is-stretch', t.legendStretch],
      ['is-work', t.legendWork],
      ['is-edge', t.legendEdge],
      ['is-night', t.legendNight],
    ];
    for (const [cls, text] of legendItems) {
      const item = legend.createSpan({ cls: 'zo-legend-item' });
      item.createSpan({ cls: `zo-legend-swatch ${cls}` });
      item.createSpan({ text });
    }

    // ── 24-Hour Timeline Grid ──
    const scroller = root.createDiv({ cls: 'zo-grid-scroll' });
    const grid = scroller.createDiv({ cls: 'zo-grid' });

    const selHour = this.state.startHour;
    const spanCols = Math.max(1, Math.ceil(this.state.durationMin / 60));
    const isColSelected = h => h >= selHour && h < selHour + spanCols;

    // Header row (overlap indicator dots + base hour numbers)
    grid.createDiv({ cls: 'zo-corner' });
    for (let h = 0; h < 24; h += 1) {
      const ev = colEval[h];
      const hdr = grid.createEl('button', {
        type: 'button',
        cls: `zo-col-head is-${ev.quality} ${h === selHour ? 'is-sel-start' : ''} ${isColSelected(h) ? 'is-selected' : ''}`,
        attr: { 'data-hour': String(h), title: t.slotQualityAllWork(ev.work, rows.length) },
      });
      hdr.createSpan({ cls: `zo-col-dot is-${ev.quality}` });
      hdr.createSpan({ cls: 'zo-col-label', text: pad2(h) });
      hdr.addEventListener('click', () => {
        this.state.startHour = h;
        this.render();
      });
    }

    const selStartUtc = colUtc[selHour];
    const selEndUtc = selStartUtc + this.state.durationMin * MINUTE_MS;

    // Zone rows
    rows.forEach((row, rIdx) => {
      const meta = grid.createDiv({ cls: `zo-row-meta ${rIdx === 0 ? 'is-base' : ''}` });
      const titleLine = meta.createDiv({ cls: 'zo-row-title-line' });
      const nameWrap = titleLine.createDiv({ cls: 'zo-row-name-wrap' });
      nameWrap.createSpan({ cls: 'zo-row-name', text: row.label });
      if (rIdx === 0) {
        nameWrap.createSpan({ cls: 'zo-base-badge', text: t.homeBadge });
      }

      if (!this.compact) {
        const tools = titleLine.createDiv({ cls: 'zo-row-tools' });
        if (rIdx > 0) {
          const baseBtn = tools.createEl('button', {
            type: 'button',
            cls: 'zo-mini-icon-btn',
            attr: { 'aria-label': t.btnSetBaseTitle, title: t.btnSetBaseTitle },
          });
          renderIcon(baseBtn, 'arrow-up-to-line');
          baseBtn.addEventListener('click', async () => {
            const reordered = [row, ...rows.filter((_, i) => i !== rIdx)];
            const nextGroups = this.groups.map((g, gi) => (gi === this.state.groupIndex ? { ...g, zones: reordered } : g));
            this.state.startHour = getZonedParts(selStartUtc, row.tz).hour;
            this.state.dateStr = getZonedParts(selStartUtc, row.tz).dateStr;
            await this.commitGroups(nextGroups, group.name, t.noticeBaseChanged(row.label));
          });
        }
        if (rows.length > 1) {
          const rmBtn = tools.createEl('button', {
            type: 'button',
            cls: 'zo-mini-icon-btn is-danger',
            attr: { 'aria-label': t.btnRemoveZoneTitle, title: t.btnRemoveZoneTitle },
          });
          renderIcon(rmBtn, 'x');
          rmBtn.addEventListener('click', async () => {
            const remaining = rows.filter((_, i) => i !== rIdx);
            const nextGroups = this.groups.map((g, gi) => (gi === this.state.groupIndex ? { ...g, zones: remaining } : g));
            await this.commitGroups(nextGroups, group.name, t.noticeZoneRemoved(row.label));
          });
        }
      }

      const selStartParts = getZonedParts(selStartUtc, row.tz);
      const selEndParts = getZonedParts(selEndUtc, row.tz);
      const dayShift = diffDays(baseDate, selStartParts.dateStr);
      const shiftStr = dayShift > 0 ? ` +${dayShift}d` : (dayShift < 0 ? ` ${dayShift}d` : '');

      const subLine = meta.createDiv({ cls: 'zo-row-sub' });
      subLine.createSpan({
        cls: 'zo-row-tz',
        text: `${selStartParts.tzAbbr} · ${selStartParts.offsetLabel}`,
      });
      subLine.createSpan({
        cls: `zo-row-selected-time is-${colEval[selHour].perRow[rIdx]}`,
        text: `${formatClock(selStartParts.hour, selStartParts.minute, this.state.timeFormat)}–${formatClock(selEndParts.hour, selEndParts.minute, this.state.timeFormat)}${shiftStr}`,
      });

      // 24 hour cells
      for (let h = 0; h < 24; h += 1) {
        const zp = getZonedParts(colUtc[h], row.tz);
        const rowState = classifyMinute(zp.hour * 60 + zp.minute, row.workStart, row.workEnd);
        const colQuality = colEval[h].quality;
        const shift = diffDays(baseDate, zp.dateStr);
        const isMidnight = zp.hour === 0 && zp.minute === 0;

        const cls = [
          'zo-cell',
          `is-${rowState}`,
          colQuality === 'golden' ? 'is-col-golden' : '',
          isColSelected(h) ? 'is-selected' : '',
          h === selHour ? 'is-sel-start' : '',
          h === Math.min(23, selHour + spanCols - 1) ? 'is-sel-end' : '',
          isMidnight ? 'is-midnight' : '',
        ].filter(Boolean).join(' ');

        const cell = grid.createEl('button', {
          type: 'button',
          cls,
          attr: {
            'data-row': String(rIdx),
            'data-hour': String(h),
            title: `${row.label}: ${zp.dateStr} ${formatClock(zp.hour, zp.minute, this.state.timeFormat)} ${zp.tzAbbr}`,
          },
        });
        cell.createSpan({
          cls: 'zo-cell-hr',
          text: formatCellHour(zp.hour, zp.minute, this.state.timeFormat),
        });
        if (shift !== 0 && (h === 0 || isMidnight)) {
          cell.createSpan({
            cls: 'zo-cell-shift',
            text: shift > 0 ? `+${shift}` : String(shift),
          });
        }
        cell.addEventListener('click', () => {
          this.state.startHour = h;
          this.render();
        });
      }
    });

    // ── Proposal Copy Card ──
    const selEval = colEval[selHour];
    const proposal = root.createDiv({ cls: 'zo-proposal' });
    const propHead = proposal.createDiv({ cls: 'zo-proposal-head' });
    const propLeft = propHead.createDiv({ cls: 'zo-proposal-left' });
    propLeft.createSpan({ cls: 'zo-proposal-title', text: t.proposalHeading });
    propLeft.createSpan({
      cls: `zo-quality-badge is-${selEval.quality}`,
      text: selEval.quality === 'golden'
        ? t.slotQualityAllWork(selEval.work, rows.length)
        : t.slotQualityMixed(selEval.work, selEval.edge, selEval.night),
    });

    const propRight = propHead.createDiv({ cls: 'zo-proposal-right' });

    const preEl = proposal.createEl('pre', { cls: 'zo-proposal-pre' });
    const refreshPreview = () => {
      const txt = buildProposalText({
        startUtcMs: selStartUtc,
        durationMin: this.state.durationMin,
        rows,
        timeFormat: this.state.timeFormat,
        copyStyle: this.state.copyStyle,
        title: this.state.meetingTitle,
        locale,
        t,
      });
      preEl.textContent = txt;
      return txt;
    };

    if (!this.compact) {
      const titleInput = propRight.createEl('input', {
        type: 'text',
        cls: 'zo-title-input',
        value: this.state.meetingTitle,
        attr: { placeholder: t.meetingTitlePlaceholder },
      });
      titleInput.addEventListener('input', () => {
        this.state.meetingTitle = titleInput.value;
        refreshPreview();
      });
    }

    const styleSeg = propRight.createDiv({ cls: 'zo-segment' });
    const styleLabels = { bullet: t.styleBullet, compact: t.styleCompact };
    for (const st of COPY_STYLES) {
      const btn = styleSeg.createEl('button', {
        type: 'button',
        cls: `zo-seg-btn ${this.state.copyStyle === st ? 'is-active' : ''}`,
        text: styleLabels[st],
      });
      btn.addEventListener('click', async () => {
        this.state.copyStyle = st;
        if (!this.compact) {
          this.plugin.settings.copyStyle = st;
          await this.plugin.saveSettings();
        }
        this.render();
      });
    }

    const copyBtn = propRight.createEl('button', { type: 'button', cls: 'zo-btn is-accent' });
    const cIcon = copyBtn.createSpan({ cls: 'zo-btn-icon' });
    renderIcon(cIcon, 'copy');
    copyBtn.createSpan({ text: t.btnCopy });
    copyBtn.addEventListener('click', async () => {
      const ok = await this.plugin.copyText(refreshPreview());
      if (ok) new Notice(t.noticeCopied);
    });

    if (!this.compact) {
      const insBtn = propRight.createEl('button', { type: 'button', cls: 'zo-btn' });
      const iIcon = insBtn.createSpan({ cls: 'zo-btn-icon' });
      renderIcon(iIcon, 'corner-down-left');
      insBtn.createSpan({ text: t.btnInsert });
      insBtn.addEventListener('click', async () => {
        const txt = `${refreshPreview()}\n`;
        if (this.plugin.insertIntoLastEditor(txt)) {
          new Notice(t.noticeInserted);
          if (this.onCloseRequest) this.onCloseRequest();
        } else {
          const ok = await this.plugin.copyText(refreshPreview());
          if (ok) new Notice(t.noticeInsertedFallback);
        }
      });
    }

    refreshPreview();
  }

  renderAddZoneForm(root, group, t) {
    const form = root.createEl('form', { cls: 'zo-form' });
    form.createDiv({ cls: 'zo-form-title', text: t.formAddZoneTitle });
    const grid = form.createDiv({ cls: 'zo-form-grid' });

    const presetField = grid.createDiv({ cls: 'zo-field' });
    presetField.createEl('label', { text: t.labelCityPreset });
    const select = presetField.createEl('select');
    for (const [city, tz] of CITY_PRESETS) {
      select.createEl('option', { value: tz, text: `${city} (${tz})` });
    }
    select.value = 'America/Los_Angeles';

    const tzField = grid.createDiv({ cls: 'zo-field' });
    tzField.createEl('label', { text: t.labelZoneId });
    const tzInput = tzField.createEl('input', {
      type: 'text',
      value: 'America/Los_Angeles',
      attr: { placeholder: t.placeholderZoneId },
    });

    const labelField = grid.createDiv({ cls: 'zo-field' });
    labelField.createEl('label', { text: t.labelDisplayName });
    const labelInput = labelField.createEl('input', {
      type: 'text',
      value: 'San Francisco',
      attr: { placeholder: t.placeholderDisplayName },
    });

    select.addEventListener('change', () => {
      tzInput.value = select.value;
      const hit = CITY_PRESETS.find(([, z]) => z === select.value);
      if (hit) labelInput.value = hit[0];
    });

    const hoursField = grid.createDiv({ cls: 'zo-field' });
    hoursField.createEl('label', { text: t.labelWorkHours });
    const hoursRow = hoursField.createDiv({ cls: 'zo-hours-row' });
    const startSel = hoursRow.createEl('select');
    const endSel = hoursRow.createEl('select');
    for (let h = 0; h <= 23; h += 1) {
      startSel.createEl('option', { value: String(h), text: `${pad2(h)}:00` });
    }
    for (let h = 1; h <= 24; h += 1) {
      endSel.createEl('option', { value: String(h), text: `${pad2(h)}:00` });
    }
    startSel.value = String(this.plugin.settings.defaultWorkStart);
    endSel.value = String(this.plugin.settings.defaultWorkEnd);

    const actions = form.createDiv({ cls: 'zo-form-actions' });
    const cancel = actions.createEl('button', { type: 'button', cls: 'zo-btn', text: t.btnCancel });
    cancel.addEventListener('click', () => {
      this.addZoneOpen = false;
      this.render();
    });
    actions.createEl('button', { type: 'submit', cls: 'zo-btn is-primary', text: t.btnSubmitAdd });

    form.addEventListener('submit', async evt => {
      evt.preventDefault();
      const canonical = validateTimeZone(tzInput.value);
      if (!canonical) {
        new Notice(t.errInvalidZone);
        return;
      }
      const ws = clampInt(startSel.value, 0, 23, 9);
      const we = clampInt(endSel.value, 1, 24, 18);
      if (we <= ws) {
        new Notice(t.errWorkRange);
        return;
      }
      const label = sanitizeLinePart(labelInput.value) || canonical.split('/').pop().replace(/_/g, ' ');
      const nextZones = [...group.zones, { label, tz: canonical, workStart: ws, workEnd: we }];
      const nextGroups = this.groups.map((g, i) => (i === this.state.groupIndex ? { ...g, zones: nextZones } : g));
      this.addZoneOpen = false;
      await this.commitGroups(nextGroups, group.name, t.noticeZoneAdded(label));
    });
  }

  renderAddGroupForm(root, t) {
    const form = root.createEl('form', { cls: 'zo-form zo-form-inline' });
    const input = form.createEl('input', {
      type: 'text',
      cls: 'zo-group-input',
      attr: { placeholder: t.placeholderGroupName },
    });
    const cancel = form.createEl('button', { type: 'button', cls: 'zo-btn', text: t.btnCancel });
    cancel.addEventListener('click', () => {
      this.addGroupOpen = false;
      this.render();
    });
    form.createEl('button', { type: 'submit', cls: 'zo-btn is-primary', text: t.btnCreateGroup });

    form.addEventListener('submit', async evt => {
      evt.preventDefault();
      const name = sanitizeLinePart(input.value);
      if (!name) {
        new Notice(t.errGroupEmpty);
        return;
      }
      if (this.groups.some(g => g.name.toLowerCase() === name.toLowerCase())) {
        new Notice(t.errGroupExists);
        return;
      }
      const seed = this.getActiveGroup().zones.slice(0, 2).map(z => ({ ...z }));
      const nextGroups = [...this.groups, { name, zones: seed }];
      this.addGroupOpen = false;
      await this.commitGroups(nextGroups, name, t.noticeGroupCreated(name));
    });
    window.setTimeout(() => input.focus(), 0);
  }
}

class ZoneOverlapView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.board = null;
    this.keyHandler = null;
  }

  getViewType() {
    return VIEW_TYPE_ZONE_OVERLAP;
  }

  getDisplayText() {
    return this.plugin.getLocaleBundle().t.pluginTitle;
  }

  getIcon() {
    return 'globe';
  }

  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass('zo-view-content');
    this.board = new ZoneOverlapBoard(this.contentEl, this.plugin);
    this.keyHandler = evt => {
      const tag = evt.target && evt.target.tagName ? evt.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
      if (evt.key.toLowerCase() === 'z' && this.board && this.board.undoStack.length > 0) {
        evt.preventDefault();
        this.board.performUndo();
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    await this.board.init();
  }

  async onClose() {
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    this.board = null;
    this.contentEl.empty();
  }
}

class ZoneOverlapModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.board = null;
    this.keyHandler = null;
  }

  async onOpen() {
    this.modalEl.addClass('zo-modal');
    this.setTitle(this.plugin.getLocaleBundle().t.pluginTitle);
    this.board = new ZoneOverlapBoard(this.contentEl, this.plugin, {
      onCloseRequest: () => this.close(),
    });
    this.keyHandler = evt => {
      const tag = evt.target && evt.target.tagName ? evt.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
      if (evt.key.toLowerCase() === 'z' && this.board && this.board.undoStack.length > 0) {
        evt.preventDefault();
        this.board.performUndo();
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    await this.board.init();
  }

  onClose() {
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    this.board = null;
    this.contentEl.empty();
  }
}

class ZoneOverlapSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const { t } = this.plugin.getLocaleBundle();
    containerEl.empty();

    new Setting(containerEl).setName(t.settingsStorageHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsLanguageName)
      .setDesc(t.settingsLanguageDesc)
      .addDropdown(dd => dd
        .addOption('auto', t.settingsLanguageAuto)
        .addOption('en', t.settingsLanguageEn)
        .addOption('zh', t.settingsLanguageZh)
        .addOption('de', t.settingsLanguageDe)
        .addOption('ru', t.settingsLanguageRu)
        .addOption('ja', t.settingsLanguageJa)
        .setValue(this.plugin.settings.language)
        .onChange(async value => {
          this.plugin.settings.language = value;
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
          this.display();
        }));

    new Setting(containerEl)
      .setName(t.settingsNotePathName)
      .setDesc(t.settingsNotePathDesc)
      .addText(text => text
        .setPlaceholder(DEFAULT_SETTINGS.notePath)
        .setValue(this.plugin.settings.notePath)
        .onChange(async value => {
          this.plugin.settings.notePath = value.trim() || DEFAULT_SETTINGS.notePath;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsTimeFormatName)
      .setDesc(t.settingsTimeFormatDesc)
      .addDropdown(dd => dd
        .addOption('24h', t.settingsFormat24)
        .addOption('12h', t.settingsFormat12)
        .setValue(this.plugin.settings.timeFormat)
        .onChange(async value => {
          this.plugin.settings.timeFormat = TIME_FORMATS.includes(value) ? value : '24h';
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
        }));

    new Setting(containerEl)
      .setName(t.settingsCopyStyleName)
      .setDesc(t.settingsCopyStyleDesc)
      .addDropdown(dd => dd
        .addOption('bullet', t.settingsStyleBullet)
        .addOption('compact', t.settingsStyleCompact)
        .setValue(this.plugin.settings.copyStyle)
        .onChange(async value => {
          this.plugin.settings.copyStyle = COPY_STYLES.includes(value) ? value : 'bullet';
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
        }));

    new Setting(containerEl).setName(t.settingsWorkHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsWorkStartName)
      .setDesc(t.settingsWorkStartDesc)
      .addText(text => text
        .setPlaceholder('9')
        .setValue(String(this.plugin.settings.defaultWorkStart))
        .onChange(async value => {
          const next = clampInt(value, 0, 22, DEFAULT_SETTINGS.defaultWorkStart);
          if (next < this.plugin.settings.defaultWorkEnd) {
            this.plugin.settings.defaultWorkStart = next;
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName(t.settingsWorkEndName)
      .setDesc(t.settingsWorkEndDesc)
      .addText(text => text
        .setPlaceholder('18')
        .setValue(String(this.plugin.settings.defaultWorkEnd))
        .onChange(async value => {
          const next = clampInt(value, 1, 24, DEFAULT_SETTINGS.defaultWorkEnd);
          if (next > this.plugin.settings.defaultWorkStart) {
            this.plugin.settings.defaultWorkEnd = next;
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName(t.settingsDurationName)
      .setDesc(t.settingsDurationDesc)
      .addDropdown(dd => {
        for (const d of DURATIONS) dd.addOption(String(d), t.durationText(d));
        dd.setValue(String(this.plugin.settings.defaultDuration)).onChange(async value => {
          this.plugin.settings.defaultDuration = clampInt(value, 15, 240, 60);
          await this.plugin.saveSettings();
        });
      });

    const fundingUrl = this.plugin.getPrimaryFundingUrl();
    if (fundingUrl) {
      new Setting(containerEl).setName(t.settingsSupportHeading).setHeading();
      new Setting(containerEl)
        .setName(t.settingsSupportName)
        .setDesc(t.settingsSupportDesc)
        .addButton(btn => btn
          .setButtonText(t.settingsSupportBtn)
          .onClick(() => {
            window.open(fundingUrl, '_blank', 'noopener,noreferrer');
          }));
    }
  }
}

class ZoneOverlapPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    const { t } = this.getLocaleBundle();
    this.lastMarkdownEditor = null;

    this.registerView(VIEW_TYPE_ZONE_OVERLAP, leaf => new ZoneOverlapView(leaf, this));

    this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view && view.editor) this.lastMarkdownEditor = view.editor;
    }));

    this.addRibbonIcon('globe', t.ribbonTitle, () => {
      this.captureActiveEditor();
      this.activateView();
    });

    this.addCommand({
      id: 'open-planner',
      name: t.cmdOpenTab,
      callback: () => {
        this.captureActiveEditor();
        this.activateView();
      },
    });

    this.addCommand({
      id: 'open-modal',
      name: t.cmdOpenModal,
      callback: () => {
        this.captureActiveEditor();
        this.openModal();
      },
    });

    this.addCommand({
      id: 'copy-best-slot',
      name: t.cmdCopyBest,
      callback: () => this.copyBestSlotCommand(),
    });

    this.registerMarkdownCodeBlockProcessor('zone-overlap', async (source, el) => {
      const cfg = parseEmbedBlock(source, this.settings.defaultWorkStart, this.settings.defaultWorkEnd);
      const board = new ZoneOverlapBoard(el, this, {
        compact: true,
        fixedGroups: cfg.zones.length ? [{ name: cfg.title || 'Zones', zones: cfg.zones }] : [],
        dateStr: cfg.date,
        startHour: cfg.hour,
        startMinute: cfg.minute,
        durationMin: cfg.duration,
        timeFormat: cfg.format || this.settings.timeFormat,
        meetingTitle: cfg.title,
      });
      await board.init();
    });

    this.addSettingTab(new ZoneOverlapSettingTab(this.app, this));
  }

  captureActiveEditor() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view && view.editor) this.lastMarkdownEditor = view.editor;
  }

  insertIntoLastEditor(markdownText) {
    const active = this.app.workspace.getActiveViewOfType(MarkdownView);
    const editor = active && active.editor ? active.editor : this.lastMarkdownEditor;
    if (!editor || typeof editor.replaceSelection !== 'function') return false;
    editor.replaceSelection(markdownText);
    return true;
  }

  async activateView() {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_ZONE_OVERLAP);
    const leaf = existing.length ? existing[0] : workspace.getLeaf('tab');
    await leaf.setViewState({ type: VIEW_TYPE_ZONE_OVERLAP, active: true });
    workspace.revealLeaf(leaf);
  }

  openModal() {
    new ZoneOverlapModal(this.app, this).open();
  }

  refreshOpenViews() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZONE_OVERLAP);
    for (const leaf of leaves) {
      if (leaf.view instanceof ZoneOverlapView && leaf.view.board) {
        leaf.view.board.state.timeFormat = this.settings.timeFormat;
        leaf.view.board.state.copyStyle = this.settings.copyStyle;
        leaf.view.board.render();
      }
    }
  }

  getLocaleBundle() {
    const locale = resolveLocale(this.settings && this.settings.language);
    return { locale, t: MESSAGES[locale] || MESSAGES.en };
  }

  getNotePath() {
    return normalizeNotePath(this.settings.notePath, DEFAULT_SETTINGS.notePath);
  }

  getNoteFile() {
    const filePath = this.getNotePath();
    const abstract = this.app.vault.getFileByPath
      ? this.app.vault.getFileByPath(filePath)
      : this.app.vault.getAbstractFileByPath(filePath);
    return abstract instanceof TFile ? abstract : null;
  }

  getPrimaryFundingUrl() {
    const raw = this.manifest && this.manifest.fundingUrl;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (raw && typeof raw === 'object') {
      const first = Object.values(raw).find(v => typeof v === 'string' && v.trim());
      if (first) return first.trim();
    }
    return '';
  }

  async loadSettings() {
    const loaded = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded || {});
    this.settings.defaultWorkStart = clampInt(this.settings.defaultWorkStart, 0, 22, 9);
    this.settings.defaultWorkEnd = clampInt(
      this.settings.defaultWorkEnd,
      this.settings.defaultWorkStart + 1,
      24,
      18
    );
    this.settings.defaultDuration = clampInt(this.settings.defaultDuration, 15, 240, 60);
    if (!TIME_FORMATS.includes(this.settings.timeFormat)) this.settings.timeFormat = '24h';
    if (!COPY_STYLES.includes(this.settings.copyStyle)) this.settings.copyStyle = 'bullet';
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  async loadGroups() {
    const { t } = this.getLocaleBundle();
    const file = this.getNoteFile();
    if (file) {
      const content = await this.app.vault.read(file);
      const parsed = parseGroupsMarkdown(
        content,
        this.settings.defaultWorkStart,
        this.settings.defaultWorkEnd,
        t.defaultGroupName
      );
      if (parsed.length) return { content, groups: parsed, fromFile: true };
    }
    const defaults = buildDefaultGroups(
      detectLocalTimeZone(),
      this.settings.defaultWorkStart,
      this.settings.defaultWorkEnd,
      t.defaultGroupName
    );
    return { content: '', groups: defaults, fromFile: false };
  }

  async ensureParentFolders(filePath) {
    const { vault } = this.app;
    const segments = normalizePath(filePath).split('/').slice(0, -1);
    let current = '';
    for (const seg of segments) {
      current = current ? `${current}/${seg}` : seg;
      const exists = vault.getFolderByPath
        ? vault.getFolderByPath(current)
        : vault.getAbstractFileByPath(current);
      if (exists) continue;
      try {
        await vault.createFolder(current);
      } catch (error) {
        const recheck = vault.getFolderByPath
          ? vault.getFolderByPath(current)
          : vault.getAbstractFileByPath(current);
        if (!recheck) throw error;
      }
    }
  }

  async saveGroups(groups) {
    const filePath = this.getNotePath();
    const nextContent = serializeGroupsMarkdown(groups);
    const file = this.getNoteFile();
    if (!file) {
      await this.ensureParentFolders(filePath);
      await this.app.vault.create(filePath, nextContent);
      return { ok: true, previousContent: '', nextContent };
    }
    let previousContent = '';
    await this.app.vault.process(file, content => {
      previousContent = content;
      return nextContent;
    });
    return { ok: true, previousContent, nextContent };
  }

  async restoreSnapshot(entry) {
    const file = this.getNoteFile();
    if (!file) return false;
    let ok = false;
    await this.app.vault.process(file, content => {
      if (content !== entry.expectedContent) return content;
      ok = true;
      return entry.previousContent;
    });
    return ok;
  }

  async openZonesNote() {
    const filePath = this.getNotePath();
    let file = this.getNoteFile();
    if (!file) {
      const { groups } = await this.loadGroups();
      await this.ensureParentFolders(filePath);
      file = await this.app.vault.create(filePath, serializeGroupsMarkdown(groups));
    }
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.openFile(file);
  }

  async copyText(text) {
    const { t } = this.getLocaleBundle();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through
    }
    new Notice(t.noticeClipboardFail);
    return false;
  }

  async copyBestSlotCommand() {
    const { locale, t } = this.getLocaleBundle();
    const { groups } = await this.loadGroups();
    const active = groups.find(g => g.name === this.settings.activeGroup) || groups[0];
    if (!active || !active.zones.length) return;
    const baseTz = active.zones[0].tz;
    const today = getTodayInZone(baseTz);
    const bestH = findBestStartHour(today, 0, this.settings.defaultDuration, active.zones);
    const startUtcMs = localDateTimeToUtcMs(today, bestH, 0, baseTz);
    const text = buildProposalText({
      startUtcMs,
      durationMin: this.settings.defaultDuration,
      rows: active.zones,
      timeFormat: this.settings.timeFormat,
      copyStyle: this.settings.copyStyle,
      title: '',
      locale,
      t,
    });
    const ok = await this.copyText(text);
    if (ok) new Notice(t.noticeCopiedBest);
  }
}

ZoneOverlapPlugin._internal = {
  VIEW_TYPE_ZONE_OVERLAP,
  DEFAULT_SETTINGS,
  MESSAGES,
  SUPPORTED_LOCALES,
  CITY_PRESETS,
  validateTimeZone,
  getZonedParts,
  localDateTimeToUtcMs,
  formatClock,
  classifyMinute,
  evaluateSlot,
  findBestStartHour,
  parseZoneLine,
  parseGroupsMarkdown,
  serializeGroupsMarkdown,
  buildProposalText,
  parseEmbedBlock,
  buildDefaultGroups,
  ZoneOverlapBoard,
};

module.exports = ZoneOverlapPlugin;

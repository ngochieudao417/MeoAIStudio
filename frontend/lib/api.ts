/**
 * Client gọi server local của Mèo AI Studio (local_server.py, cổng 8770).
 * Chỉ dùng các API đã có sẵn ở backend — frontend không sửa backend.
 * Trình duyệt gọi qua /backend/* (xem rewrites trong next.config.mjs).
 */
const BASE = '/backend';

export class ApiError extends Error {}

async function req<T>(path: string, init?: RequestInit, timeout = 15000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(BASE + path, { cache: 'no-store', ...init, signal: ctl.signal });
    if (!r.ok) throw new ApiError(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}
const get = <T,>(p: string) => req<T>(p);
const post = <T,>(p: string, body: unknown = {}, timeout?: number) =>
  req<T>(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, timeout);

/* ---------- kiểu dữ liệu (đọc từ giao diện gốc src/web/index.html) ---------- */
export type Stats = { hom_nay?: number; delta_hom_nay?: number; dang_tai?: number; da_render?: number; loi?: number; uptime?: string };
export type Ok = { ok?: boolean; msg?: string; busy?: boolean };
export type Plat = { ma: string; ten: string; logo?: string; login_tuychon?: boolean };
export type LoginState = 'in' | 'out' | 'na' | 'unknown';
export type LoginInfo = { plats?: Plat[]; trang_thai?: Record<string, LoginState> };
export type CrawlKq = { seq?: number; trang_thai?: 'dang' | 'xong' | 'loi' | string; msg?: string };
export type FileItem = { p: string; name: string; mb?: number; nen_tang?: string; nen_tang_ma?: string; nhom?: string[] };
export type QueueItem = Record<string, unknown> & { id?: string | number; trang_thai?: string };
export type GiongItem = { ten: string; path: string };

export const VOICES = [
  { id: 'vi-VN-NamMinhNeural', label: 'Nam · Nam Minh' },
  { id: 'vi-VN-HoaiMyNeural', label: 'Nữ · Hoài My' },
];

/** Cách lấy phụ đề: 'ocr' = nghe tiếng nói (ASR); 'doc' = đọc chữ trên video (video không có tiếng). Nhớ lựa chọn trên máy. */
export const LOI_THOAI = [
  { id: 'ocr', label: 'Nghe tiếng nói' },
  { id: 'doc', label: 'Đọc chữ trên video' },
] as const;
const LT_KEY = 'clipsyncai_loithoai';
export function getLoiThoai(): string {
  try { const v = localStorage.getItem(LT_KEY); return v === 'doc' ? 'doc' : 'ocr'; } catch { return 'ocr'; }
}
export function setLoiThoai(v: string) { try { localStorage.setItem(LT_KEY, v); } catch { /* bỏ qua */ } }

/** Video không lời (không tiếng, không chữ): không có gì để dịch/lồng tiếng → chỉ làm sạch & xuất. Nhớ trên máy. */
const SILENT_KEY = 'clipsyncai_silent';
export function getSilent(): boolean { try { return localStorage.getItem(SILENT_KEY) === '1'; } catch { return false; } }
export function setSilent(v: boolean) { try { localStorage.setItem(SILENT_KEY, v ? '1' : '0'); } catch { /* bỏ qua */ } }
/** Tuỳ chọn dịch/lồng tiếng theo lựa chọn đã nhớ — dùng chung cho Render ở Thư viện và Chạy lại. */
export function speechOpts(): Record<string, unknown> {
  if (getSilent()) return { phude: false, long_tieng: false, engine: '' };
  return { phude: true, long_tieng: true, engine: 'gemini', loi_thoai: getLoiThoai() };
}

export const NEN_TANG: { ma: string; ten: string }[] = [
  { ma: 'dy', ten: 'Douyin' },
  { ma: 'bili', ten: 'Bilibili' },
  { ma: 'tt', ten: 'TikTok' },
  { ma: 'yt', ten: 'YouTube' },
];

/** Nhận diện nền tảng từ link — giống nenTangTuLink() của giao diện gốc. */
export function nenTangTuLink(link: string): string {
  const l = (link || '').toLowerCase();
  if (l.includes('douyin.com') || l.includes('iesdouyin')) return 'dy';
  if (l.includes('bilibili.com') || l.includes('b23.tv')) return 'bili';
  if (l.includes('youtube.com') || l.includes('youtu.be')) return 'yt';
  if (l.includes('tiktok.com')) return 'tt';
  return '';
}

/* ---------- API ---------- */
export const api = {
  stats: () => get<Stats>('/api/stats'),
  health: () => get<Record<string, unknown>>('/api/suc_khoe'),
  machine: () => get<Record<string, unknown>>('/api/may_goi_y'),
  login: () => get<LoginInfo>('/api/login_trangthai'),
  openLogin: (platforms: string[]) => post<Ok>('/api/open_login', { platforms }),
  openBrowse: (platforms: string[]) => post<Ok>('/api/open_browse', { platforms }),

  crawl: (body: Record<string, unknown>) => post<Ok>('/api/crawl', body),
  crawlKq: () => get<CrawlKq>('/api/crawl_kq'),
  log: () => get<{ lines: string[]; running?: boolean }>('/api/log?lang=vi'),

  files: () => get<{ files?: FileItem[] }>('/api/files?wf=1'),
  addLocal: () => post<{ ok?: boolean; videos?: { p: string; name: string; size_mb: number }[]; msg?: string }>('/api/them_video', {}, 120000),
  scanFolder: (path: string) => post<{ ok?: boolean; videos?: { p: string; name: string; size_mb: number }[] }>('/api/quet_thu_muc', { path }),
  fileDel: (p: string) => post<Ok>('/api/file_del', { p }),
  /** Mở Explorer và chọn đúng file (như nút 📂 của giao diện gốc). */
  revealFile: (p: string) => post<Ok>('/api/reveal_file', { p }),
  openFolder: (path: string) => post<Ok>('/api/open_folder', { path }),

  queue: () => get<{ items?: QueueItem[] }>('/api/queue_get'),
  /** Xếp video vào hàng đợi như nút Render của giao diện gốc: /api/xu_ly kèm ngôn ngữ + giọng đọc (edge-tts). */
  queueAdd: (paths: string[], opts: Record<string, unknown>, voice: string = VOICES[0].id) =>
    post<Ok & { so?: number; langs?: number }>('/api/xu_ly', {
      paths, opts, langs: ['vi'], lang_voices: { vi: { tts: 'edge', voice } },
    }),
  queueCancel: (id: string | number) => post<Ok>('/api/queue_cancel', { id }),
  renderProgress: () => get<Record<string, unknown>>('/api/render_progress'),

  adsDetect: (body: Record<string, unknown>) => post<Record<string, unknown>>('/api/ads/detect', body, 120000),
  adsCut: (body: Record<string, unknown>) => post<Record<string, unknown>>('/api/ads/cut', body, 300000),

  giongList: () => get<{ items?: GiongItem[] }>('/api/giong_list'),
  dataDir: () => get<{ root?: string; data_dir?: string; free_gb?: number }>('/api/data_dir'),

  honggoList: (url: string) =>
    post<{ ok?: boolean; msg?: string; title?: string; tong?: number; items?: { id: string; title: string; thumb?: string; url: string }[] }>('/api/honggo/list', { url }, 60000),
  honggoDownload: (b: { url: string; mode: 'all' | 'count' | 'range'; count?: number; tap?: string; delay?: number }) =>
    post<Ok>('/api/honggo/download', b),
};

/** Cào theo yêu cầu rồi chờ kết quả thật (poll /api/crawl_kq như giao diện gốc, tối đa ~3 phút). */
export async function crawlAndWait(
  body: Record<string, unknown>,
  onTick?: (s: string) => void,
): Promise<{ ok: boolean; msg?: string }> {
  let seq0 = 0;
  try { seq0 = (await api.crawlKq()).seq || 0; } catch { /* bỏ qua */ }
  const r = await api.crawl(body);
  if (r.busy) return { ok: false, msg: r.msg || 'Đang có tác vụ chạy — thử lại sau.' };
  if (!r.ok) return { ok: false, msg: r.msg || 'Không bắt đầu được.' };
  for (let i = 0; i < 90; i++) {
    await new Promise((s) => setTimeout(s, 2000));
    try {
      const lg = await api.log();
      const last = lg.lines?.[lg.lines.length - 1];
      if (last && onTick) onTick(last);
    } catch { /* bỏ qua */ }
    let k: CrawlKq;
    try { k = await api.crawlKq(); } catch { continue; }
    if (!k || k.seq === seq0 || k.trang_thai === 'dang') continue;
    return k.trang_thai === 'xong' ? { ok: true } : { ok: false, msg: k.msg || 'Không tải được video này.' };
  }
  return { ok: false, msg: 'Vẫn đang tải — xem tab Thư viện sau ít phút.' };
}

/* ---------- tiện ích hiển thị hàng đợi ---------- */
export type JobView = { id: string; name: string; path: string; status: 'done' | 'running' | 'failed' | 'pending'; pct: number; raw: QueueItem };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
export function toJobView(it: QueueItem, idx: number): JobView {
  const path = str(it.p) || str(it.path) || str(it.file) || '';
  const base = path.split(/[\\/]/).pop() || '';
  const t = str(it.trang_thai);
  const status: JobView['status'] = t === 'xong' ? 'done' : t === 'loi' ? 'failed' : t === 'cho' || t === '' ? 'pending' : 'running';
  const pctRaw = Number(it.pct ?? it.tien_do ?? it.progress ?? 0);
  return {
    id: String(it.id ?? idx),
    name: str(it.name) || str(it.ten) || base || `Job ${it.id ?? idx + 1}`,
    path,
    status,
    pct: Number.isFinite(pctRaw) ? Math.max(0, Math.min(100, pctRaw <= 1 && pctRaw > 0 ? pctRaw * 100 : pctRaw)) : 0,
    raw: it,
  };
}

/* ---------- Gom các lần chạy của cùng một video thành MỘT job ---------- */
/* Backend mỗi lần queue_add lại sinh id mới (#1, #2, #3…). Ở giao diện, mọi lần chạy cùng một
   file được coi là một job với số cố định (lưu localStorage), hiện lần chạy mới nhất. */
export type JobGroup = JobView & { no: number; tries: number };
const NO_KEY = 'clipsyncai_jobno';

function loadNos(): { map: Record<string, number>; next: number } {
  try {
    const o = JSON.parse(localStorage.getItem(NO_KEY) || '{}');
    return { map: o.map || {}, next: o.next || 1 };
  } catch { return { map: {}, next: 1 }; }
}

export function groupJobs(items: QueueItem[]): JobGroup[] {
  const views = items.map(toJobView).sort((a, b) => Number(a.id) - Number(b.id));
  const nos = loadNos();
  const byKey = new Map<string, JobView[]>();
  for (const v of views) {
    const key = v.path || `id:${v.id}`;
    byKey.set(key, [...(byKey.get(key) || []), v]);
    if (nos.map[key] == null) nos.map[key] = nos.next++;
  }
  try { localStorage.setItem(NO_KEY, JSON.stringify(nos)); } catch { /* bỏ qua */ }
  const out: JobGroup[] = [];
  byKey.forEach((list, key) => {
    const latest = list[list.length - 1];
    out.push({ ...latest, no: nos.map[key], tries: list.length });
  });
  return out.sort((a, b) => b.no - a.no);
}

/** Chạy lại đúng job đó: xếp lại cùng file rồi gỡ lần chạy lỗi cũ để danh sách không dồn thêm dòng. */
export async function retryJob(job: JobView, opts?: Record<string, unknown>): Promise<Ok & { so?: number }> {
  const o = opts ?? speechOpts();
  const r = await api.queueAdd([job.path], o);
  if (r.ok && job.status === 'failed' && job.raw.id != null) {
    try { await api.queueCancel(job.raw.id as string | number); } catch { /* bỏ qua */ }
  }
  return r;
}

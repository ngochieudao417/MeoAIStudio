/** Client của luồng chính (src/luong_chinh.py): link → tải về → dịch → phụ đề → đăng. */
import { nenTangTuLink } from './api';

export type Buoc = 'tai' | 'dich' | 'phude' | 'dang';
/** cho: tới lượt thì chạy · chay: đang chạy · cho_ban: chờ người dùng · loi · xong */
export type TrangThai = 'cho' | 'chay' | 'cho_ban' | 'loi' | 'xong';
export type Nen = 'yt' | 'fb' | 'tt';

export type TuyChon = {
  phu_de: boolean; duyet: boolean; long_tieng: boolean; giong: string; che_chu: boolean; cat_qc: boolean;
  loi_thoai: 'ocr' | 'doc'; phong_cach: string[]; tao_thumb: boolean;
};
export type LanDang = { tt: 'chay' | 'xong' | 'loi'; cach?: 'api' | 'tay'; pct?: number; msg?: string; url?: string };
export type Job = {
  id: number; tao_luc: number; link: string; nen: string; ten: string; nguon: string; tuy_chon: TuyChon;
  dich_den: Nen[]; buoc: Buoc; tt: TrangThai; pct: number; msg: string; can_dang_nhap: string;
  queue_id: number | null; out: string; canh_bao: string; tieu_de: string; mo_ta: string;
  dang: Partial<Record<Nen, LanDang>>;
};
export type Phim = { ten: string; tap: { so: number; link: string }[] };
export type Cau = { st: string; en: string; goc: string; dich: string; tam: boolean };
export type TaiKhoan = {
  ten: string; co_cau_hinh: boolean; ket_noi: boolean; tai_khoan: string; redirect_uri: string; dang_thang?: boolean;
};

export const NEN_DANG: { ma: Nen; ten: string; trang: string }[] = [
  { ma: 'yt', ten: 'YouTube', trang: 'https://www.youtube.com/upload' },
  { ma: 'fb', ten: 'Facebook Page', trang: 'https://www.facebook.com/reels/create' },
  { ma: 'tt', ten: 'TikTok', trang: 'https://www.tiktok.com/tiktokstudio/upload' },
];

export const PHONG_CACH = [
  ['hai_huoc', 'Hài hước'], ['viral', 'Viral'], ['kich_tinh', 'Kịch tính'], ['cam_xuc', 'Cảm xúc'],
  ['doi_thuong', 'Đời thường'], ['van_hoc', 'Văn học'], ['ngan_gon', 'Ngắn gọn'],
] as const;

export const TUY_CHON_GOC: TuyChon = {
  phu_de: true, duyet: true, long_tieng: false, giong: 'vi-VN-HoaiMyNeural', che_chu: true, cat_qc: false,
  loi_thoai: 'ocr', phong_cach: [], tao_thumb: false,
};

const MAT_KET_NOI = 'Không kết nối được server. Hãy chạy CHAY-APP.bat rồi thử lại.';

/** Gọi API và ném Error với thông báo tiếng Việt lấy từ server. */
async function goi<T = object>(duong: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/backend' + duong, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      headers: { 'X-ClipSync': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(MAT_KET_NOI);
  }
  const d = await r.json().catch(() => null);
  if (!d) throw new Error(r.status === 404 ? 'Server đang chạy bản cũ. Hãy tắt và mở lại ứng dụng.' : MAT_KET_NOI);
  if (!d.ok) throw new Error(d.msg || 'Có lỗi xảy ra.');
  return d as T;
}

export const luong = {
  ds: () => goi<{ jobs: Job[] }>('/api/luong/ds').then((d) => d.jobs),
  tao: (b: { links: string; paths: string[]; tuy_chon: Partial<TuyChon>; dich_den: Nen[] }) =>
    goi<{ ids: number[] }>('/api/luong/tao', b).then((d) => d.ids),
  phim: (link: string) => goi<Phim>(`/api/luong/phim?link=${encodeURIComponent(link)}`),
  phuDe: (id: number) => goi<{ cau: Cau[] }>(`/api/luong/phu_de?id=${id}`).then((d) => d.cau),
  luuPhuDe: (id: number, dich: string[], chay_tiep: boolean) => goi('/api/luong/phu_de', { id, dich, chay_tiep }),
  sua: (id: number, b: { tieu_de?: string; mo_ta?: string; dich_den?: Nen[] }) => goi('/api/luong/sua', { id, ...b }),
  chayLai: (id: number) => goi('/api/luong/chay_lai', { id }),
  xoa: (id: number) => goi('/api/luong/xoa', { id }),
  dang: (id: number, nen: Nen, tuy_chon: Record<string, unknown>) => goi('/api/luong/dang', { id, nen, tuy_chon }),
  daDang: (id: number, nen: Nen, url: string) => goi('/api/luong/da_dang', { id, nen, url }),

  taiKhoan: () => goi<{ nen: Record<Nen, TaiKhoan> }>('/api/dang/tai_khoan').then((d) => d.nen),
  ketNoi: (nen: Nen) => goi<{ url: string }>(`/api/dang/ket_noi?nen=${nen}`).then((d) => d.url),
  cauHinh: (nen: Nen, b: Record<string, unknown>) => goi('/api/dang/cau_hinh', { nen, ...b }),
  ngat: (nen: Nen) => goi('/api/dang/ngat', { nen }),
};

/** Link Hồng Quả trỏ tới cả bộ phim, phải chọn tập trước khi chạy. */
export const laBoPhim = (link: string) => nenTangTuLink(link) === 'hg' && !/\/vodplay\/\d+-\d+-\d+/.test(link);

export const loiCua = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra.');
export const videoSrc = (p: string) => `/backend/video?p=${encodeURIComponent(p)}`;

/* ---------- hiển thị ---------- */
export const CAC_BUOC = [
  { ma: 'link', ten: 'Dán link', icon: 'link' }, { ma: 'tai', ten: 'Tải về', icon: 'download' },
  { ma: 'dich', ten: 'Dịch', icon: 'languages' }, { ma: 'phude', ten: 'Phụ đề', icon: 'filetext' },
  { ma: 'dang', ten: 'Đăng', icon: 'send' },
] as const;

export type TrangThaiBuoc = 'xong' | 'chay' | 'cho_ban' | 'loi' | 'chua';
/** Trạng thái từng bước trên thanh 5 bước. */
export function trangThaiBuoc(j: Job): TrangThaiBuoc[] {
  const o = CAC_BUOC.findIndex((b) => b.ma === j.buoc);
  return CAC_BUOC.map((_, i) => {
    if (i < o || j.tt === 'xong') return 'xong';
    if (i > o) return 'chua';
    return j.tt === 'cho' ? 'chay' : j.tt;
  });
}
export const NHAN: Record<TrangThai, { chu: string; lop: string }> = {
  cho: { chu: 'Đang chờ', lop: 'pending' }, chay: { chu: 'Đang chạy', lop: 'running' },
  cho_ban: { chu: 'Cần bạn', lop: 'you' }, loi: { chu: 'Lỗi', lop: 'failed' }, xong: { chu: 'Hoàn tất', lop: 'done' },
};

/* ---------- phụ đề .srt ---------- */
export const giay = (t: string) => {
  const [h, m, s] = t.replace(',', '.').split(':').map(Number);
  return h * 3600 + m * 60 + s;
};
export const xuatSrt = (cau: Cau[], cot: 'goc' | 'dich') =>
  cau.map((c, i) => `${i + 1}\n${c.st} --> ${c.en}\n${c[cot]}\n`).join('\n');
/** Lấy phần chữ của từng câu trong file .srt, theo đúng thứ tự (giữ cả câu trống). */
export function docSrt(srt: string): string[] {
  const dong = srt.replace(/\r/g, '').split('\n');
  const moc = dong.flatMap((d, i) => (/\d+:\d+:\d+[,.]\d+\s*-->/.test(d) ? [i] : []));
  return moc.map((k, n) => {
    const het = n + 1 < moc.length ? moc[n + 1] - 1 : dong.length;
    return dong.slice(k + 1, het).map((d) => d.trim()).filter(Boolean).join('\n');
  });
}

/* ---------- chuyển video từ Thư viện sang luồng ---------- */
const CHO_XU_LY = 'clipsyncai_pending_render';
export function guiSangLuong(paths: string[]) {
  try { sessionStorage.setItem(CHO_XU_LY, JSON.stringify(paths)); } catch { /* bỏ qua */ }
}
export function nhanTuThuVien(): string[] {
  try {
    const p = JSON.parse(sessionStorage.getItem(CHO_XU_LY) || '[]');
    sessionStorage.removeItem(CHO_XU_LY);
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}

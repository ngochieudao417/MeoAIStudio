'use client';

import { useState } from 'react';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { usePoll } from '@/lib/hooks';
import { loiCua, luong, NEN_DANG, type Nen, type TaiKhoan } from '@/lib/luong';

type O = { k: string; nhan: string; mat?: boolean };
const O_NHAP: Record<Nen, O[]> = {
  yt: [{ k: 'client_id', nhan: 'Client ID' }, { k: 'client_secret', nhan: 'Client secret', mat: true }],
  tt: [{ k: 'client_id', nhan: 'Client key' }, { k: 'client_secret', nhan: 'Client secret', mat: true }],
  fb: [{ k: 'app_id', nhan: 'App ID' }, { k: 'app_secret', nhan: 'App secret', mat: true },
    { k: 'page_id', nhan: 'Page ID' }, { k: 'user_token', nhan: 'User access token', mat: true }],
};

function HuongDan({ nen, tk }: { nen: Nen; tk?: TaiKhoan }) {
  const a = (href: string, chu: string) => <a className="lg-text" href={href} target="_blank" rel="noreferrer">{chu}</a>;
  if (nen === 'yt') return (
    <ol className="lg-guide">
      <li>Vào {a('https://console.cloud.google.com/apis/library/youtube.googleapis.com', 'Google Cloud Console')}, tạo project và bật YouTube Data API v3.</li>
      <li>Ở màn hình xin quyền (OAuth consent screen), thêm Gmail của bạn vào danh sách Test users.</li>
      <li>Tạo {a('https://console.cloud.google.com/apis/credentials', 'OAuth client ID')} loại <b>Desktop app</b>, chép Client ID và Client secret vào đây.</li>
      <li>App còn ở trạng thái Testing thì cứ 7 ngày phải kết nối lại một lần.</li>
    </ol>
  );
  if (nen === 'tt') return (
    <ol className="lg-guide">
      <li>Vào {a('https://developers.tiktok.com/apps', 'TikTok for Developers')}, tạo app, thêm Login Kit (Desktop) và Content Posting API.</li>
      <li>Đăng ký redirect URI: <code>{tk?.redirect_uri}</code></li>
      <li>Xin quyền <code>video.upload</code>. Muốn đăng thẳng thì xin thêm <code>video.publish</code>.</li>
      <li>App chưa được TikTok duyệt (audit) chỉ đăng thẳng được lên tài khoản riêng tư. Gửi vào hộp thư nháp thì không cần audit.</li>
    </ol>
  );
  return (
    <ol className="lg-guide">
      <li>Vào {a('https://developers.facebook.com/apps', 'Meta for Developers')}, tạo app. App ID và App secret nằm ở App settings, Basic.</li>
      <li>Mở {a('https://developers.facebook.com/tools/explorer', 'Graph API Explorer')}, chọn app đó, xin quyền <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code> rồi tạo User token.</li>
      <li>Page ID nằm trong phần Giới thiệu của Page. App secret chỉ dùng một lần để đổi token, không được lưu lại.</li>
      <li>App còn ở chế độ Development thì chỉ người có vai trò trong app nhìn thấy bài đăng.</li>
    </ol>
  );
}

function The({ nen, tk, reload }: { nen: (typeof NEN_DANG)[number]; tk?: TaiKhoan; reload: () => void }) {
  const [mo, setMo] = useState(false);
  const [gt, setGt] = useState<Record<string, string>>({});
  const [thang, setThang] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const o = O_NHAP[nen.ma];
  const du = o.every((x) => gt[x.k]?.trim());

  async function lam(viec: () => Promise<string>) {
    setBusy(true); setMsg('');
    try { setMsg(await viec()); setErr(false); } catch (e) { setMsg(loiCua(e)); setErr(true); }
    setBusy(false); reload();
  }
  const luu = () => lam(async () => {
    await luong.cauHinh(nen.ma, { ...gt, ...(nen.ma === 'tt' ? { dang_thang: thang } : {}) });
    setGt({});
    if (nen.ma === 'fb') { setMo(false); return 'Đã kết nối Page.'; }
    return 'Đã lưu. Bấm Kết nối để cấp quyền.';
  });
  const ketNoi = () => lam(async () => {
    const url = await luong.ketNoi(nen.ma);
    window.open(url, '_blank', 'noopener');
    setMo(false);
    return 'Cấp quyền trong tab vừa mở, trạng thái ở đây sẽ tự cập nhật.';
  });

  return (
    <div className="lg-plat col">
      <div className="lg-plat-h">
        <PlatLogo ma={nen.ma} size={34} />
        <div><b>{nen.ten}</b><p>{tk?.ket_noi ? `Đã kết nối${tk.tai_khoan ? `: ${tk.tai_khoan}` : ''}` : tk?.co_cau_hinh ? 'Đã lưu khóa, chưa cấp quyền' : 'Chưa kết nối'}</p></div>
        <div className="row">
          {nen.ma !== 'fb' && tk?.co_cau_hinh && <button type="button" className={`btn2${tk.ket_noi ? '' : ' pri'}`} disabled={busy} onClick={ketNoi}>{tk.ket_noi ? 'Kết nối lại' : 'Kết nối'}</button>}
          {tk?.co_cau_hinh && <button type="button" className="btn2 danger" disabled={busy} onClick={() => lam(async () => { await luong.ngat(nen.ma); return 'Đã xóa khóa và token khỏi máy này.'; })}>Ngắt</button>}
          <button type="button" className="btn2" aria-expanded={mo} onClick={() => setMo((v) => !v)}>{mo ? 'Đóng' : tk?.co_cau_hinh ? 'Đổi khóa' : 'Thiết lập'}</button>
        </div>
      </div>
      {mo && (
        <div className="lg-setup">
          <HuongDan nen={nen.ma} tk={tk} />
          <div className="lg-form">
            {o.map((x) => (
              <label key={x.k}>{x.nhan}
                <input className="field" type={x.mat ? 'password' : 'text'} autoComplete="off" value={gt[x.k] || ''} onChange={(e) => setGt((s) => ({ ...s, [x.k]: e.target.value }))} />
              </label>
            ))}
          </div>
          {nen.ma === 'tt' && <label className="lg-check"><input type="checkbox" checked={thang} onChange={(e) => setThang(e.target.checked)} /> Tôi đã được cấp quyền video.publish và muốn đăng thẳng</label>}
          <button type="button" className="btn2 pri" disabled={busy || !du} onClick={luu}>
            {busy ? <><Icon name="loader" className="spin" /> Đang kiểm tra…</> : nen.ma === 'fb' ? 'Kết nối Page' : 'Lưu khóa'}
          </button>
        </div>
      )}
      {msg && <p className={`note ${err ? 'err' : 'ok'}`} role="status">{msg}</p>}
    </div>
  );
}

export default function PublishAccounts() {
  const { data, reload } = usePoll(luong.taiKhoan, 4000);
  return (
    <section className="glass panel2" id="dang-bai">
      <h3><Icon name="send" /> Tài khoản đăng bài</h3>
      <p className="note">Không bắt buộc. Chưa kết nối thì bạn vẫn đăng được bằng nút Mở trang đăng. Khóa và token được mã hóa trên máy này.</p>
      {NEN_DANG.map((n) => <The key={n.ma} nen={n} tk={data?.[n.ma]} reload={reload} />)}
    </section>
  );
}

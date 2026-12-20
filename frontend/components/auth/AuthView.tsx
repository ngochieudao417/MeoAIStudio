'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { setUser } from '@/lib/user';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon/Icon';
import './AuthView.css';

type Mode = 'login' | 'register';

const COPY = {
  login: {
    eyebrow: 'CHÀO MỪNG TRỞ LẠI',
    h1: ['Tiếp tục dựng', 'video của bạn'],
    p: 'Đăng nhập để xem lại các job đang chạy, thư viện video và cài đặt AI key của bạn.',
    title: 'Đăng nhập ClipSyncAI',
    sub: 'Nhập thông tin của bạn để tiếp tục.',
    submit: 'Đăng nhập',
  },
  register: {
    eyebrow: 'BẮT ĐẦU MIỄN PHÍ',
    h1: ['Một liên kết,', 'một video sẵn sàng'],
    p: 'Tạo tài khoản để lưu job, đồng bộ cài đặt và theo dõi từng bước từ thu thập đến dựng.',
    title: 'Tạo tài khoản mới',
    sub: 'Điền thông tin bên dưới để bắt đầu.',
    submit: 'Tạo tài khoản',
  },
} as const;

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'layers', text: 'Sáu bước tự động, chạy lại đúng bước lỗi' },
  { icon: 'shield', text: 'Dữ liệu và key AI ở lại trên máy bạn' },
  { icon: 'zap', text: 'Render nhanh bằng GPU, xuất video dọc 1080p' },
];

/** Trang đăng nhập / đăng ký: bố cục hai cột, thẻ kính bên phải (theo mẫu MediCheck). */
export default function AuthView({ mode }: { mode: Mode }) {
  const c = COPY[mode];
  const [show, setShow] = useState(false);
  const router = useRouter();
  // Chỉ giao diện, chưa có backend tài khoản: lưu tên + email vào máy để hiện ở góc phải trang /app.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') || '').trim();
    const name = String(f.get('name') || '').trim() || email.split('@')[0] || 'Người dùng';
    setUser({ name, email });
    router.push('/app');
  };

  return (
    <main className="au">
      <div className="au-layout">
        <section className="au-intro">
          <p className="au-eyebrow">
            <b><Icon name="play" /></b> {c.eyebrow}
          </p>
          <h1>
            {c.h1[0]}
            <br />
            <em>{c.h1[1]}</em>
          </h1>
          <p className="au-lead">{c.p}</p>
          <div className="au-points">
            {POINTS.map((pt) => (
              <span key={pt.text}>
                <Icon name={pt.icon} /> {pt.text}
              </span>
            ))}
          </div>
        </section>

        <section className="au-card">
          <div className="au-tabs">
            <Link href="/dang-nhap" className={mode === 'login' ? 'on' : ''}>Đăng nhập</Link>
            <Link href="/dang-ky" className={mode === 'register' ? 'on' : ''}>Đăng ký</Link>
          </div>
          <h2>{c.title}</h2>
          <p className="au-sub">{c.sub}</p>

          <form className="au-form" onSubmit={onSubmit}>
            {mode === 'register' && (
              <div className="au-field">
                <label htmlFor="name">Họ tên</label>
                <div className="au-input">
                  <Icon name="user" />
                  <input id="name" name="name" required placeholder="Nguyễn Văn A" autoComplete="name" />
                </div>
              </div>
            )}

            <div className="au-field">
              <label htmlFor="email">Email</label>
              <div className="au-input">
                <Icon name="mail" />
                <input id="email" name="email" type="email" required placeholder="ban@vidu.com" autoComplete="email" />
              </div>
            </div>

            <div className="au-field">
              <div className="au-lrow">
                <label htmlFor="pw">Mật khẩu</label>
                {mode === 'login' && <Link href="#">Quên mật khẩu?</Link>}
              </div>
              <div className="au-input">
                <Icon name="lock" />
                <input
                  id="pw"
                  type={show ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  placeholder={mode === 'register' ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="au-eye"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  <Icon name={show ? 'eyeoff' : 'eye'} />
                </button>
              </div>
            </div>

            {mode === 'register' ? (
              <label className="au-chk">
                <input type="checkbox" required /> Tôi đồng ý với điều khoản sử dụng
              </label>
            ) : (
              <label className="au-chk">
                <input type="checkbox" /> Ghi nhớ tôi
              </label>
            )}

            <button type="submit" className="au-submit">
              {c.submit} <Icon name="arrow" />
            </button>
          </form>

          {mode === 'login' && (
            <>
              <div className="au-or"><i />hoặc<i /></div>
              <Link href="/app" className="au-demo">
                <Icon name="play" /> Vào bản Demo, không cần đăng nhập
              </Link>
            </>
          )}

          <p className="au-switch">
            {mode === 'login' ? (
              <>Chưa có tài khoản? <Link href="/dang-ky">Đăng ký ngay</Link></>
            ) : (
              <>Đã có tài khoản? <Link href="/dang-nhap">Đăng nhập</Link></>
            )}
          </p>
        </section>
      </div>
    </main>
  );
}

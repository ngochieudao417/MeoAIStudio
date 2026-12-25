import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import './CtaButton.css';

type Props = {
  href: string;
  children: React.ReactNode;
  large?: boolean;
  className?: string;
};

/** Nút viên thuốc: chấm cyan phát sáng → hover phình thành vòng tròn có mũi tên. */
export default function CtaButton({ href, children, large, className }: Props) {
  return (
    <Link href={href} className={`btn${large ? ' lg' : ''} ${className ?? ''}`}>
      <span className="lbl">{children}</span>
      <span className="dot" aria-hidden="true">
        <Icon name="chevr" />
      </span>
    </Link>
  );
}

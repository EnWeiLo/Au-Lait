import { AuLaitMark } from '@/aulait/Mark';

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return <AuLaitMark size={size * 1.1} className={className} />;
}

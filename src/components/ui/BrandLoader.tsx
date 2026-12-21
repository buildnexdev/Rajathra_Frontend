/**
 * Animated Rajathra logo loading spinner for page and global overlays.
 */
import logo from '../../assets/Logo/rajathra-logo-transparent.png';
import './BrandLoader.scss';

type BrandLoaderProps = {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullPage?: boolean;
  className?: string;
};

const SIZE = { sm: 44, md: 64, lg: 88 };

export default function BrandLoader({
  label,
  size = 'md',
  fullPage = false,
  className = '',
}: BrandLoaderProps) {
  const px = SIZE[size];
  return (
    <div
      className={`brand-loader ${fullPage ? 'is-full' : ''} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="brand-loader-ring" style={{ width: px, height: px }}>
        <span className="brand-loader-orbit" />
        <img src={logo} alt="Rajathra" className="brand-loader-logo" />
      </div>
      {label ? <p className="brand-loader-label">{label}</p> : null}
    </div>
  );
}

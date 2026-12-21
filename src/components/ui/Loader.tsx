/**
 * Page-level loader — animated Rajathra logo spinner.
 */
import BrandLoader from './BrandLoader';

export type LoaderProps = {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  fullPage?: boolean;
  className?: string;
};

export function Loader({
  size = 'md',
  label,
  fullPage = false,
  className,
}: LoaderProps) {
  return (
    <BrandLoader size={size} label={label} fullPage={fullPage} className={className} />
  );
}

export default Loader;

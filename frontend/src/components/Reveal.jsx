import { useReveal } from '../hooks/useReveal';

export default function Reveal({ children, className = '', delayMs = 0 }) {
  const { ref, visible } = useReveal();

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`fg-reveal ${visible ? 'fg-reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

import { cn } from '@/lib/utils/cn'

interface CategoryBadgeProps {
  name: string
  color?: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'soft' | 'overlay'
  className?: string
}

export function CategoryBadge({
  name,
  color = '#1a3c6e',
  size = 'md',
  variant = 'soft',
  className,
}: CategoryBadgeProps) {
  const sizes = {
    sm: 'px-2.5 py-0.5 text-[11px]',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center font-semibold rounded-full tracking-wide uppercase',
        sizes[size],
        variant === 'overlay' && 'shadow-sm backdrop-blur-sm',
        className
      )}
      style={{
        backgroundColor: variant === 'overlay' ? 'rgba(255, 255, 255, 0.96)' : `${color}18`,
        color: color,
        border: `1px solid ${color}35`,
      }}
    >
      {name}
    </span>
  )
}

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface MojoLogoProps extends React.SVGProps<SVGSVGElement> {
  variant?: 'full' | 'icon'
  mode?: 'light' | 'dark' | 'auto'
  size?: 'sm' | 'md' | 'lg' | 'xl' | number
  className?: string
}

const sizeMap = {
  sm: { width: 80, height: 27, iconSize: 24 },
  md: { width: 120, height: 40, iconSize: 32 },
  lg: { width: 180, height: 60, iconSize: 48 },
  xl: { width: 240, height: 80, iconSize: 64 },
}

export function MojoLogo({
  variant = 'full',
  mode = 'auto',
  size = 'md',
  className,
  ...props
}: MojoLogoProps) {
  const dimensions = typeof size === 'number' 
    ? { width: size * 3, height: size, iconSize: size }
    : sizeMap[size]

  const primaryColor = '#66dd99'

  if (variant === 'icon') {
    return (
      <MojoIcon 
        size={typeof size === 'number' ? size : dimensions.iconSize} 
        mode={mode}
        className={className}
        {...props}
      />
    )
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={dimensions.width}
      height={dimensions.height}
      viewBox="0 0 180 60"
      preserveAspectRatio="xMidYMid meet"
      className={cn('inline-block', className)}
      aria-label="MOJO Logo"
      role="img"
      {...props}
    >
      <defs>
        <clipPath id="mojo-clip-1">
          <path d="M 45 6 L 135 6 L 135 53 L 45 53 Z" clipRule="nonzero" />
        </clipPath>
        <clipPath id="mojo-clip-2">
          <path d="M 41.207031 15.527344 L 132.378906 1.472656 L 139.007812 44.460938 L 47.835938 58.519531 Z" clipRule="nonzero" />
        </clipPath>
      </defs>
      
      {mode === 'light' && (
        <rect x="-18" width="216" y="-6" height="72" fill="#ffffff" />
      )}
      
      <g clipPath="url(#mojo-clip-1)">
        <g clipPath="url(#mojo-clip-2)">
          <path
            fill={primaryColor}
            d="M 93.855469 51.753906 C 81.597656 53.492188 69.457031 52.949219 57.484375 49.511719 C 54.425781 48.632812 51.53125 47.421875 49.003906 45.457031 C 48.136719 44.785156 47.34375 43.980469 46.636719 43.136719 C 45.46875 41.738281 45.125 40.070312 45.257812 38.269531 C 45.734375 31.847656 49.023438 27.210938 54.410156 23.949219 C 57.578125 22.03125 61.023438 20.730469 64.546875 19.628906 C 65.492188 19.335938 66.328125 18.910156 67.113281 18.292969 C 71.054688 15.199219 75.429688 12.855469 80.101562 11.082031 C 84.769531 9.316406 89.585938 8.082031 94.546875 7.496094 C 102.304688 6.578125 110.042969 6.511719 117.6875 8.460938 C 121.804688 9.515625 125.769531 10.941406 129.203125 13.511719 C 130.367188 14.378906 131.453125 15.410156 132.367188 16.53125 C 134.734375 19.433594 135.230469 22.765625 134.199219 26.316406 C 133.101562 30.085938 130.886719 33.191406 128.144531 35.914062 C 122.730469 41.289062 116.277344 45.03125 109.1875 47.738281 C 104.234375 49.628906 99.113281 50.882812 93.855469 51.753906 Z M 60.304688 24.351562 C 59.746094 24.59375 59.179688 24.824219 58.625 25.078125 C 56.039062 26.253906 53.441406 27.417969 51.171875 29.167969 C 49.636719 30.355469 48.347656 31.742188 47.628906 33.585938 C 46.785156 35.746094 46.96875 37.792969 48.46875 39.589844 C 49.171875 40.433594 50.019531 41.183594 50.914062 41.824219 C 53.632812 43.765625 56.757812 44.828125 59.945312 45.667969 C 67.234375 47.585938 74.652344 48.53125 82.210938 48.289062 C 86.386719 48.15625 90.546875 47.859375 94.691406 47.351562 C 98.484375 46.890625 102.222656 46.105469 105.929688 45.15625 C 110.035156 44.109375 114 42.710938 117.789062 40.828125 C 121.671875 38.898438 125.273438 36.527344 128.195312 33.285156 C 129.410156 31.9375 130.539062 30.484375 131.507812 28.953125 C 132.96875 26.65625 132.980469 24.277344 131.445312 21.941406 C 130.601562 20.660156 129.570312 19.578125 128.359375 18.65625 C 124.914062 16.035156 121.039062 14.269531 116.898438 13.136719 C 109.3125 11.058594 101.578125 10.707031 93.789062 11.5625 C 88.199219 12.175781 82.789062 13.558594 77.554688 15.640625 C 77.144531 15.804688 76.726562 15.960938 76.324219 16.140625 C 75.925781 16.316406 75.539062 16.511719 75.148438 16.699219 C 78.117188 16.644531 81 16.207031 84.050781 16.417969 C 83.773438 17.246094 83.5625 17.921875 83.324219 18.585938 C 83.089844 19.242188 82.621094 19.554688 81.90625 19.566406 C 81.0625 19.582031 80.214844 19.605469 79.382812 19.722656 C 76.519531 20.128906 73.660156 20.527344 70.8125 21.023438 C 66.695312 21.742188 63.136719 23.550781 60.46875 26.832031 C 58.820312 28.863281 57.328125 31.027344 55.757812 33.125 C 55.625 33.304688 55.445312 33.453125 55.285156 33.617188 C 55.191406 33.554688 55.097656 33.488281 55.003906 33.425781 C 55.746094 29.859375 58.433594 27.402344 60.304688 24.351562 Z"
          />
        </g>
      </g>
    </svg>
  )
}

export interface MojoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number
  mode?: 'light' | 'dark' | 'auto'
  className?: string
}

export function MojoIcon({
  size = 32,
  mode = 'auto',
  className,
  ...props
}: MojoIconProps) {
  const primaryColor = '#66dd99'
  
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={cn('inline-block', className)}
      aria-label="MOJO Icon"
      role="img"
      {...props}
    >
      <rect
        width="32"
        height="32"
        rx="8"
        fill={mode === 'light' ? '#ffffff' : mode === 'dark' ? '#09090b' : 'currentColor'}
        className={mode === 'auto' ? 'fill-background' : ''}
      />
      
      <path
        d="M16 4C10.477 4 6 8.477 6 14c0 3.5 1.8 6.6 4.5 8.4.3.2.5.6.5 1V26c0 1.1.9 2 2 2h6c1.1 0 2-.9 2-2v-2.6c0-.4.2-.8.5-1C24.2 20.6 26 17.5 26 14c0-5.523-4.477-10-10-10z"
        fill={primaryColor}
        opacity="0.2"
      />
      <path
        d="M16 6c-4.418 0-8 3.582-8 8 0 2.8 1.4 5.2 3.6 6.7.4.2.4.6.4.8V24c0 .6.4 1 1 1h6c.6 0 1-.4 1-1v-2.5c0-.3.1-.6.4-.8C22.6 19.2 24 16.8 24 14c0-4.418-3.582-8-8-8z"
        fill={primaryColor}
      />
      
      <ellipse
        cx="16"
        cy="13"
        rx="4"
        ry="5"
        fill={mode === 'light' ? '#ffffff' : mode === 'dark' ? '#09090b' : 'var(--background)'}
        className={mode === 'auto' ? 'fill-background' : ''}
        opacity="0.3"
      />
    </svg>
  )
}

export default MojoLogo

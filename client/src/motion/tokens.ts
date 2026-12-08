/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export const MOTION = {
  duration: {
    xs: 0.1,
    sm: 0.18,
    md: 0.3,
    lg: 0.5,
    hero: 1.0,
  },
  ease: {
    enter: 'power3.out',
    exit: 'power2.in',
    smooth: 'power2.inOut',
  },
  stagger: 0.03,
  maxStaggerItems: 20,
  offsetY: 12,
} as const;

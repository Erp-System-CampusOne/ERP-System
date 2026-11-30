import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { motionContainerVariants, motionItemVariants } from '@/lib/utils';

interface MotionSectionProps {
  children: React.ReactNode;
  className?: string;
}

export function MotionPage({ children, className }: MotionSectionProps) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={motionContainerVariants}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionSection({
  children,
  className,
  ...props
}: MotionSectionProps & Omit<HTMLMotionProps<'div'>, 'variants'>) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div variants={motionItemVariants} className={className} {...props}>
      {children}
    </motion.div>
  );
}

import { motion } from 'motion/react';

export function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Carregando REFLIX"
      data-testid="reflix-splash-screen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060608] select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-center"
      >
        <motion.img
          src="/assets/aistudio/logo_7469b5bc.png"
          alt="REFLIX"
          animate={{ opacity: [0.85, 1, 0.85], scale: [0.985, 1.015, 0.985] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="h-14 w-14 object-contain brightness-125 drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] sm:h-16 sm:w-16"
        />
      </motion.div>
    </div>
  );
}

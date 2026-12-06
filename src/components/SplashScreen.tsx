import { motion } from 'motion/react';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';
import { SnowfallOverlay } from './SnowfallOverlay';

export function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Carregando REFLIX"
      data-testid="reflix-splash-screen"
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060608] select-none"
    >
      <SnowfallOverlay density={42} />
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex items-center justify-center"
      >
        <motion.div
          animate={{ opacity: [0.88, 1, 0.88], scale: [0.985, 1.015, 0.985] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ProtectedBrandLogo
            surface="dark"
            showSantaHat={false}
            className="h-16 w-16 drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] sm:h-20 sm:w-20"
          />
        </motion.div>
      </motion.div>
    </div>
  );
}

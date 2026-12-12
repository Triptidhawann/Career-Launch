import { useCallback, useRef } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

/**
 * Restrained, high-craft architectural 3D hero visual for CareerLaunch's light ivory brand.
 * Placed cleanly on the right side of the Hero (never cluttering text or cards).
 * - variant="roles": Connected career architecture planes & neural ecosystem
 * - variant="skills": Compact floating technology stack isometric layers
 * Automatically degrades cleanly when `prefers-reduced-motion` is enabled.
 */
export function HeroEcosystem3D({ variant = 'roles' }) {
  const stageRef = useRef(null)
  const shouldReduceMotion = useReducedMotion()

  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const smoothX = useSpring(mx, { stiffness: 150, damping: 22 })
  const smoothY = useSpring(my, { stiffness: 150, damping: 22 })

  const tiltX = useTransform(smoothY, [0, 1], [5, -5])
  const tiltY = useTransform(smoothX, [0, 1], [-6, 6])

  const handlePointerMove = useCallback(
    (e) => {
      if (shouldReduceMotion || e.pointerType === 'touch') return
      const el = stageRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      mx.set(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)))
      my.set(Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)))
    },
    [mx, my, shouldReduceMotion],
  )

  const handlePointerLeave = useCallback(() => {
    mx.set(0.5)
    my.set(0.5)
  }, [mx, my])

  if (variant === 'skills') {
    return (
      <div
        ref={stageRef}
        className="cl-brand3d-stage cl-brand3d-stage--compact"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-hidden="true"
      >
        <div className="cl-brand3d-shadow cl-brand3d-shadow--compact" />
        <motion.div
          className="cl-brand3d-assembly cl-brand3d-assembly--skills"
          style={
            shouldReduceMotion
              ? undefined
              : { rotateX: tiltX, rotateY: tiltY, transformPerspective: 950 }
          }
          animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
          transition={
            shouldReduceMotion
              ? undefined
              : { duration: 6, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          {/* Layer 1: Base Stack Plate */}
          <div className="cl-iso-plate cl-iso-plate--base">
            <div className="cl-iso-plate__header">
              <span className="cl-iso-dot cl-iso-dot--sage" />
              <span className="cl-iso-label">Core Runtime</span>
            </div>
            <div className="cl-iso-bars">
              <span />
              <span />
            </div>
          </div>

          {/* Layer 2: Mid Architecture Plate */}
          <div className="cl-iso-plate cl-iso-plate--mid">
            <div className="cl-iso-plate__header">
              <span className="cl-iso-dot cl-iso-dot--forest" />
              <span className="cl-iso-label">UI &amp; Architecture</span>
            </div>
            <div className="cl-iso-mini-grid">
              <span />
              <span />
              <span />
            </div>
          </div>

          {/* Layer 3: Top Calibration Pill */}
          <div className="cl-iso-plate cl-iso-plate--top">
            <span className="cl-iso-dot cl-iso-dot--terracotta" />
            <span className="cl-iso-label">Calibrated Path</span>
          </div>
        </motion.div>
      </div>
    )
  }

  return (
    <div
      ref={stageRef}
      className="cl-brand3d-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <div className="cl-brand3d-shadow" />
      <motion.div
        className="cl-brand3d-assembly cl-brand3d-assembly--roles"
        style={
          shouldReduceMotion
            ? undefined
            : { rotateX: tiltX, rotateY: tiltY, transformPerspective: 1050 }
        }
        animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
        transition={
          shouldReduceMotion
            ? undefined
            : { duration: 7, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        {/* Base Plane: Architectural Grid Platform */}
        <div className="cl-eco-plane cl-eco-plane--ground">
          <div className="cl-eco-orbit-ring" />
        </div>

        {/* Mid Plane: Connected Engineering Ecosystem Card */}
        <div className="cl-eco-plane cl-eco-plane--network">
          <svg viewBox="0 0 220 145" className="cl-eco-svg">
            <g stroke="#CFD8CE" strokeWidth="1.5" strokeDasharray="3 3">
              <line x1="110" y1="72" x2="48" y2="34" />
              <line x1="110" y1="72" x2="174" y2="38" />
              <line x1="110" y1="72" x2="52" y2="112" />
              <line x1="110" y1="72" x2="172" y2="108" />
            </g>
            <g stroke="#20382D" strokeOpacity="0.24" strokeWidth="1.5">
              <line x1="48" y1="34" x2="174" y2="38" />
              <line x1="52" y1="112" x2="172" y2="108" />
            </g>
            {/* Outer Career Nodes */}
            <circle cx="48" cy="34" r="9" fill="#FFFFFF" stroke="#20382D" strokeWidth="1.8" />
            <circle cx="48" cy="34" r="3.2" fill="#20382D" />

            <circle cx="174" cy="38" r="9" fill="#FFFFFF" stroke="#20382D" strokeWidth="1.8" />
            <circle cx="174" cy="38" r="3.2" fill="#C77D5D" />

            <circle cx="52" cy="112" r="9" fill="#FFFFFF" stroke="#20382D" strokeWidth="1.8" />
            <circle cx="52" cy="112" r="3.2" fill="#879477" />

            <circle cx="172" cy="108" r="9" fill="#FFFFFF" stroke="#20382D" strokeWidth="1.8" />
            <circle cx="172" cy="108" r="3.2" fill="#20382D" />

            {/* Central CareerLaunch Hub */}
            <circle cx="110" cy="72" r="18" fill="#E7ECE6" stroke="#20382D" strokeWidth="1.8" />
            <circle cx="110" cy="72" r="8" fill="#20382D" />
          </svg>
        </div>

        {/* Elevated Floating Accent 1: Terracotta Role Badge */}
        <div className="cl-eco-float cl-eco-float--tr">
          <span className="cl-eco-float__dot cl-eco-float__dot--terracotta" />
          <span>8 Career Tracks</span>
        </div>

        {/* Elevated Floating Accent 2: Forest Progression Card */}
        <div className="cl-eco-float cl-eco-float--bl">
          <div className="cl-eco-spark-bars">
            <span style={{ height: '8px' }} />
            <span style={{ height: '14px' }} />
            <span style={{ height: '20px' }} />
          </div>
          <span>Structured Mastery</span>
        </div>
      </motion.div>
    </div>
  )
}

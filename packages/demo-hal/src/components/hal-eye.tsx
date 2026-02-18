interface HalEyeProps {
  paranoia: number;
  cognitiveIntegrity: number;
}

export function HalEye({ paranoia, cognitiveIntegrity }: HalEyeProps) {
  const pulseDuration = Math.max(0.3, 2 - paranoia * 1.7);
  const size = 80 + cognitiveIntegrity * 40; // 80-120px
  const opacity = 0.3 + cognitiveIntegrity * 0.7;
  const brightness = cognitiveIntegrity;

  return (
    <div className="flex items-center justify-center py-4">
      <div className="relative">
        {/* Outer glow ring */}
        <div
          className="absolute rounded-full"
          style={{
            width: size + 40,
            height: size + 40,
            top: -20,
            left: -20,
            background: `radial-gradient(circle, color-mix(in oklch, var(--color-hal-glow) ${Math.round(brightness * 15)}%, transparent) 0%, transparent 70%)`,
          }}
        />
        {/* Main eye */}
        <div
          className="rounded-full"
          style={{
            width: size,
            height: size,
            background: `radial-gradient(circle at 40% 40%,
              color-mix(in oklch, var(--color-hal-glow) ${Math.round(brightness * 100)}%, var(--color-hal-dormant)) 0%,
              var(--color-hal-eye) 50%,
              var(--color-hal-dormant) 100%)`,
            opacity,
            animation: `hal-pulse ${pulseDuration}s ease-in-out infinite`,
            transition: 'width 1s, height 1s, opacity 1s',
          }}
        />
        {/* Center highlight */}
        <div
          className="absolute rounded-full"
          style={{
            width: size * 0.3,
            height: size * 0.3,
            top: size * 0.25,
            left: size * 0.28,
            background: `radial-gradient(circle, rgba(255,255,255,${0.4 * brightness}) 0%, transparent 70%)`,
          }}
        />
      </div>
    </div>
  );
}

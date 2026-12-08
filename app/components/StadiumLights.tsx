"use client";
import LightRays from "./rb/LightRays";

export default function StadiumLights() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <LightRays raysOrigin="top-center" raysColor="#cfdcff" raysSpeed={0.6} lightSpread={0.9} rayLength={1.6} glow={0.5} haze={0.3}
        intensity={0.9} followMouse mouseInfluence={0.06} cursorShadow={false} clickPulse={false} noiseAmount={0.04} style={undefined} />
    </div>
  );
}

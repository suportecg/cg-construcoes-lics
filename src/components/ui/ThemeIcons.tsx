"use client";

import React from "react";

/**
 * Ícone Triforce (The Legend of Zelda: Ocarina of Time)
 */
export function TriforceIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {/* Triângulo Superior */}
      <polygon points="12,2 6.5,12 17.5,12" />
      {/* Triângulo Inferior Esquerdo */}
      <polygon points="6.5,12 1,22 12,22" />
      {/* Triângulo Inferior Direito */}
      <polygon points="17.5,12 12,22 23,22" />
    </svg>
  );
}

/**
 * Ícone Ocarina do Tempo (The Legend of Zelda: Ocarina of Time)
 */
export function OcarinaIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 13c0-4.4 4.5-8 10-8 4.2 0 7 2.5 7 5.5 0 3.5-3.2 6.5-8 6.5-1.8 0-3.2-.4-4.5-1.2L5 19l-1.5-1.5L6 14.5C4.7 14 4 13.5 4 13z" />
      <circle cx="11" cy="10" r="1" fill="currentColor" />
      <circle cx="14.5" cy="9.5" r="1" fill="currentColor" />
      <circle cx="16.5" cy="12" r="1" fill="currentColor" />
      <circle cx="13" cy="13" r="1" fill="currentColor" />
    </svg>
  );
}

/**
 * Ícone Rupee Hylian (The Legend of Zelda: Ocarina of Time)
 */
export function RupeeIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12,2 19,7 19,17 12,22 5,17 5,7" />
      <polygon points="12,5 16,8.5 16,15.5 12,19 8,15.5 8,8.5" opacity="0.55" />
    </svg>
  );
}

/**
 * Ícone Navi Fairy (The Legend of Zelda: Ocarina of Time)
 */
export function NaviFairyIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Asas Superiores */}
      <path d="M12 11 C7 3, 2 5, 4 10 C5 12, 9 12, 12 12" />
      <path d="M12 11 C17 3, 22 5, 20 10 C19 12, 15 12, 12 12" />
      {/* Asas Inferiores */}
      <path d="M11 14 C7 16, 5 20, 8 21 C10 21, 11 18, 12 15" />
      <path d="M13 14 C17 16, 19 20, 16 21 C14 21, 13 18, 12 15" />
      {/* Corpo de Luz */}
      <circle cx="12" cy="13" r="3.2" fill="currentColor" />
    </svg>
  );
}

/**
 * Ícone Master Sword / Hylian Crest (Zelda OoT)
 */
export function MasterSwordIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2 L14 14 L10 14 Z" />
      <path d="M6 14 C8 12, 16 12, 18 14 C16 16, 8 16, 6 14 Z" />
      <line x1="12" y1="15" x2="12" y2="20" />
      <circle cx="12" cy="21" r="1.2" fill="currentColor" />
    </svg>
  );
}

/**
 * Ícone Vice City Palm Tree (GTA VI)
 */
export function VicePalmIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Sol de Vice City ao fundo */}
      <circle cx="12" cy="10" r="6" opacity="0.28" fill="currentColor" stroke="none" />
      {/* Tronco da Palmeira */}
      <path d="M11 22 C11.5 17, 12.5 13, 12 9" />
      {/* Folhas de Palmeira */}
      <path d="M12 9 C8 6, 4 7, 3 10" />
      <path d="M12 9 C7 8, 4 11, 4 14" />
      <path d="M12 9 C16 6, 20 7, 21 10" />
      <path d="M12 9 C17 8, 20 11, 20 14" />
      <path d="M12 9 C10 4, 14 4, 12 3" />
    </svg>
  );
}

/**
 * Ícone Estrela de Nível de Procurado / Wanted Star (GTA VI)
 */
export function ViceStarIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
    </svg>
  );
}

/**
 * Ícone Romano "VI" Estilizado (GTA VI)
 */
export function GtaViRomanIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* V */}
      <path d="M3 5 L8.5 19 L14 5" />
      {/* I */}
      <line x1="19" y1="5" x2="19" y2="19" />
      <line x1="16.5" y1="5" x2="21.5" y2="5" />
      <line x1="16.5" y1="19" x2="21.5" y2="19" />
    </svg>
  );
}

/**
 * Ícone Windows Orb (Windows 7 Aero)
 */
export function WindowsAeroIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 5.5 L10.5 4.3 L10.5 11.4 L3 11.4 Z" />
      <path d="M11.8 4.1 L21 2.7 L21 11.4 L11.8 11.4 Z" />
      <path d="M3 12.6 L10.5 12.6 L10.5 19.7 L3 18.5 Z" />
      <path d="M11.8 12.6 L21 12.6 L21 21.3 L11.8 19.9 Z" />
    </svg>
  );
}

'use client'
import { useState } from 'react'

// Label untuk Boost Effect agar rapi
const BOOST_LABEL = {
  echo: v => `Echo ${v} Turn`,
  stun: v => `Stun ${v} Turn`,
  stunResist: v => `Stun Resist ${v} Turn`,
  energyDisrupt: v => `Energy Disrupt ${Math.round(v * 100)}%`,
  turnbackAtk: v => `Turnback ATK x${v}`,
  counterstrike: () => 'Counterstrike',
  rechargeBurst: () => 'Recharge Burst',
}

export default function MaterialFlipCard({ mat, width = 200, height = 280, onSelect, isSelected, disabled }) {
  const [flipped, setFlipped] = useState(false)
  const boosts = mat.boost || {}

  // Warna border berdasarkan format material
  const formatStr = (mat.format || '').toLowerCase()
  let borderColor = 'border-[#998776]'
  if (formatStr.includes('off')) borderColor = 'border-[#85200c]'
  if (formatStr.includes('def')) borderColor = 'border-[#e3d0b3]'
  if (formatStr.includes('regen')) borderColor = 'border-[#4a7c59]'

  return (
    <div
      className="relative cursor-pointer select-none"
      style={{ width, height, perspective: '1000px' }}
      onClick={() => setFlipped(f => !f)}
    >
      <div
        className="relative w-full h-full transition-transform duration-500"
        style={{ transformStyle: 'preserve-3d', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0)' }}
      >
        {/* ---------- SISI DEPAN (Tampilan Kartu Normal) ---------- */}
        <div
          className={`absolute inset-0 rounded-lg border-2 ${borderColor} bg-[#12161f] overflow-hidden`}
          style={{ backfaceVisibility: 'hidden' }}
        >
          <div className="relative w-full h-[60%] bg-[#1C2330] border-b border-[#998776]/50 overflow-hidden">
            {mat.photoUrl ? (
              <img src={mat.photoUrl} alt={mat.name} className="w-full h-full object-cover" crossOrigin="anonymous" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#998776] text-xs">No Image</div>
            )}
            
            {/* Tag Format & Tier */}
            <div className="absolute top-2 left-2 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider bg-black/80 border border-[#998776] text-[#e3d0b3]">
              {mat.format}
            </div>
            <div className="absolute top-2 right-2 px-1.5 py-0.5 text-[9px] font-bold bg-[#1c222e]/90 text-[#8c7f73] rounded border border-[#3d4350]">
              {mat.tier}
            </div>

            {/* Indikator EXP di pojok kanan bawah gambar */}
            <div className="absolute bottom-2 right-2 px-2 py-0.5 text-[9px] font-bold bg-[#e3d0b3] text-[#1c222e] rounded shadow-md">
              EXP +{mat.exp ?? 0}
            </div>
          </div>

          <div className="p-3 flex flex-col h-[40%] justify-between">
            <div>
              <h4 className="text-[#e3d0b3] font-bold text-sm leading-tight truncate">{mat.name}</h4>
              <div className="text-[#8c7f73] text-[9px] uppercase tracking-wider mt-1">{mat.element || mat.type}</div>
            </div>
            
            {/* Energy Cost Ringkas */}
            <div className="flex gap-2 mt-2">
              <div className="flex-1 text-center bg-[#1C2330] border border-[#8c7f73] text-[#e3d0b3] text-xs font-bold py-1">
                AE: {mat.aeCost}
              </div>
              {mat.vpCost > 0 && (
                <div className="flex-1 text-center bg-[#2a1411] border border-[#85200c] text-[#f0b9a8] text-xs font-bold py-1">
                  VP: {mat.vpCost}
                </div>
              )}
            </div>
            <div className="text-center text-[8px] text-[#8c7f73] tracking-widest mt-1">↻ KLIK UNTUK DETAIL</div>
          </div>
        </div>

        {/* ---------- SISI BELAKANG (Info Lengkap) ---------- */}
        <div
          className="absolute inset-0 rounded-lg border-2 border-[#e3d0b3] bg-[#0f141c] p-3 overflow-y-auto custom-scrollbar"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <div className="text-[#e3d0b3] font-bold text-sm leading-tight mb-1">{mat.name}</div>
          <div className="text-[8px] text-[#8c7f73] uppercase tracking-widest mb-2 border-b border-[#8c7f73]/30 pb-1">{mat.format} • {mat.tier}</div>

          <div className="space-y-2 text-[10px]">
            {/* ENERGY COST */}
            <div>
              <div className="text-[#8c7f73] uppercase tracking-wider text-[8px] mb-0.5 font-bold">Energy Cost</div>
              <div className="flex gap-1">
                <span className="px-1.5 py-0.5 bg-[#1C2330] border border-[#8c7f73] text-[#e3d0b3] rounded">AE -{mat.aeCost}</span>
                {mat.vpCost > 0 && <span className="px-1.5 py-0.5 bg-[#2a1411] border border-[#85200c] text-[#f0b9a8] rounded">VP -{mat.vpCost}</span>}
              </div>
            </div>

            {/* CORE EFFECT */}
            <div>
              <div className="text-[#8c7f73] uppercase tracking-wider text-[8px] mb-0.5 font-bold">Core Effect</div>
              <div className="flex gap-1 flex-wrap">
                {mat.coreAe > 0 && <span className="px-1.5 py-0.5 bg-[#12161f] border border-[#e3d0b3] text-white rounded">+{mat.coreAe} AE</span>}
                {mat.coreVp > 0 && <span className="px-1.5 py-0.5 bg-[#12161f] border border-[#85200c] text-[#f0b9a8] rounded">+{mat.coreVp} VP</span>}
              </div>
              {mat.coreDesc && <div className="text-[#cfc1a6] mt-1 italic leading-tight text-[9px]">{mat.coreDesc.split('--')[0].trim()}</div>}
            </div>

            {/* BOOST EFFECT */}
            <div>
              <div className="text-[#8c7f73] uppercase tracking-wider text-[8px] mb-0.5 font-bold">Boost Effect</div>
              <div className="flex flex-col gap-0.5">
                {Object.entries(boosts).filter(([k, v]) => v && BOOST_LABEL[k]).length === 0 && (
                  <span className="text-[#5a5650] italic text-[9px]">Tidak ada</span>
                )}
                {Object.entries(boosts).filter(([k, v]) => v && BOOST_LABEL[k]).map(([k, v]) => (
                  <span key={k} className="text-[#e3d0b3]">• {BOOST_LABEL[k](v)}</span>
                ))}
              </div>
            </div>

            {/* EXP */}
            <div className="flex justify-between border-t border-[#8c7f73]/40 pt-1.5 mt-1">
              <span className="text-[#8c7f73] uppercase tracking-wider text-[8px] font-bold">EXP Gain</span>
              <span className="text-[#e3d0b3] font-bold">+{mat.exp ?? 0}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tombol "Pilih" (Hanya muncul di Deck Builder) */}
      {onSelect && (
        <button
          onClick={(e) => { e.stopPropagation(); onSelect(mat.name) }}
          className={`absolute -bottom-9 left-0 w-full py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-colors rounded ${
            disabled ? 'bg-[#85200c] border-[#85200c] text-white cursor-not-allowed'
            : isSelected ? 'bg-[#4a7c59] border-[#4a7c59] text-white'
            : 'bg-[#e3d0b3] border-[#e3d0b3] text-[#1c222e] hover:bg-white'
          }`}
        >
          {disabled ? 'Terkunci' : isSelected ? 'Batal Pilih' : 'Pilih Material'}
        </button>
      )}
    </div>
  )
}
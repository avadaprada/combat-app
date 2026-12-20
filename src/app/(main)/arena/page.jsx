'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/utils/supabase/client'
import html2canvas from 'html2canvas-pro'
import { createPortal } from 'react-dom'

const TIER_DECK_LIMIT = { Shodan: 5, Nidan: 6, Sandan: 8, Yondan: 10, Godan: 12 }
const TIER_ORDER = ["Shodan", "Nidan", "Sandan", "Yondan", "Godan"]

const LOGO_MAHOUTOKORO = "https://i.imgur.com/e2FcAoM.png"
const LOGO_MINISTRY = "https://raw.githubusercontent.com/avadaprada/combat-console-repository/refs/heads/main/Teks%20paragraf%20Anda%20(2).png"
const BAKEMONO_IMG = "https://raw.githubusercontent.com/avadaprada/combat-console-repository/refs/heads/main/BAKEMONO%20PNG-BROWN.png"

const CARD_W = 1920
const STAT_COLOR = { win: '#e3d0b3', draw: '#8c7f73', lose: '#85200c' }

const BARCODE = (() => {
  const bars = []
  let x = 0, seed = 7
  while (x < 331) {
    seed = (seed * 9301 + 49297) % 233280
    const w = 2 + (seed % 4)
    const gap = 2 + ((seed >> 3) % 4)
    if (x + w > 331) break
    bars.push([x, w])
    x += w + gap
  }
  return bars
})()

const SectionTitle = ({ children }) => (
  <div className="text-[17px] leading-[20px] font-bold tracking-[2px] uppercase text-[#e3d0b3]">{children}</div>
)

const DashCorners = ({ size = 14, offset = 9, round = false }) => (
  <>
    <span className={`absolute pointer-events-none border-t border-l border-dashed border-[#8c7f73] ${round ? 'rounded-tl-[10px]' : ''}`} style={{ top: -offset, left: -offset, width: size, height: size }} />
    <span className={`absolute pointer-events-none border-b border-r border-dashed border-[#8c7f73] ${round ? 'rounded-br-[10px]' : ''}`} style={{ bottom: -offset, right: -offset, width: size, height: size }} />
  </>
)

const CheckIcon = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
)

const CrossIcon = ({ className = 'w-[16px] h-[16px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={className}>
    <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
  </svg>
)

const LockIcon = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="#1c222e" strokeWidth="2.4" strokeLinecap="round" />
    <rect x="5" y="10.5" width="14" height="10.5" rx="1.8" fill="#f5c542" stroke="#1c222e" strokeWidth="1" />
  </svg>
)

const MeanderRing = ({ src, size }) => (
  <div className="relative shrink-0" style={{ width: size, height: size }}>
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-[#e3d0b3]">
      <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="2.4 1.6" />
      <circle cx="50" cy="50" r="44.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
    <img src={src} alt="" crossOrigin="anonymous" className="absolute rounded-full object-cover bg-[#12161f]"
      style={{ top: '8%', left: '8%', width: '84%', height: '84%' }} />
  </div>
)

const getBoostText = (b = {}) => [
  b.echo && `Echo ${b.echo} Turn`,
  b.stun && `Stun ${b.stun} Turn`,
  b.stunResist && `Stun Resist ${b.stunResist} Turn`,
  b.energyDisrupt && `Disrupt ${Math.round(b.energyDisrupt * 100)}%`,
  b.turnbackAtk && `Turnback x${b.turnbackAtk}`,
  b.counterstrike && 'Counterstrike',
  b.rechargeBurst && 'Recharge Burst',
].filter(Boolean).join(', ') || '-'

export default function ArenaPage() {
  const [view, setView] = useState('select') 
  const [loading, setLoading] = useState(false)
  const [arenaData, setArenaData] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  
  const [materialsList, setMaterialsList] = useState([])
  const [selectedStyle, setSelectedStyle] = useState('')
  const [selectedMaterials, setSelectedMaterials] = useState([])
  
  const [activeDeckCardIndex, setActiveDeckCardIndex] = useState(0)
  const [activeDuelCardIndex, setActiveDuelCardIndex] = useState(0)

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, materialName: '', material: null })
  const [comboPick, setComboPick] = useState('')

  const [duelData, setDuelData] = useState(null)
  const pollTimerRef = useRef(null)
  const moveSeqRef = useRef(0)
  
  const logContainerRef = useRef(null)
  const matchDataRef = useRef(null)
  const resultRef = useRef(null)
  
  const [copiedId, setCopiedId] = useState(null)
  const [showMatchData, setShowMatchData] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [isDownloadingResult, setIsDownloadingResult] = useState(false)
  const [previewScale, setPreviewScale] = useState(0.5) 
  
  const [canContinueDuel, setCanContinueDuel] = useState(false)

  const [modal, setModal] = useState({ isOpen: false, message: '', type: 'info' })
  const supabase = createClient()
  const [isProcessingMove, setIsProcessingMove] = useState(false)
  const isProcessingRef = useRef(false)
  const modalBodyRef = useRef(null)
  const cardInnerRef = useRef(null)
  const [cardHeight, setCardHeight] = useState(0)
  const [isDesktop, setIsDesktop] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [savedImage, setSavedImage] = useState(null)

  const saveCanvas = (canvas, filename) => {
    const url = canvas.toDataURL('image/png')
    if (window.matchMedia('(pointer: coarse)').matches) {
      setSavedImage(url) // HP/tablet: tampilkan gambarnya
      return
    }
    const link = document.createElement('a')
    link.download = filename
    link.href = url
    link.click()
  }

  // ================= HITUNG SKALA KARTU PRE-COMBAT =================
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const update = () => setIsDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!showMatchData) return
    setZoom(1) 

    const update = () => {
      const body = modalBodyRef.current
      const card = cardInnerRef.current
      if (!body || !card) return
      const cs = getComputedStyle(body)
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
      const available = body.clientWidth - padX
      setPreviewScale(Math.min(available / 1500, 1))
      setCardHeight(card.offsetHeight) 
    }

    update()
    const ro = new ResizeObserver(update)
    if (modalBodyRef.current) ro.observe(modalBodyRef.current)
    if (cardInnerRef.current) ro.observe(cardInnerRef.current)
    return () => ro.disconnect()
  }, [showMatchData, isDesktop])

  // ===== TANPA CACHE: bersihkan sisa data lama + auto-refresh setelah 24 jam tidak dipakai =====
  useEffect(() => {
    localStorage.removeItem('cc_arena_session')
    localStorage.removeItem('cc_materials_cache')

    const DAY = 24 * 60 * 60 * 1000
    let lastActive = Date.now()
    const touch = () => { lastActive = Date.now() }
    const check = () => { if (Date.now() - lastActive >= DAY) window.location.reload() }
    const events = ['pointerdown', 'keydown', 'touchstart']

    events.forEach(ev => window.addEventListener(ev, touch, { passive: true }))
    document.addEventListener('visibilitychange', check)
    const timer = setInterval(check, 60 * 1000)

    return () => {
      events.forEach(ev => window.removeEventListener(ev, touch))
      document.removeEventListener('visibilitychange', check)
      clearInterval(timer)
    }
  }, [])
  // ========================================================

  const handleEnterPractitioner = async () => {
    setView('practitioner')
    setLoading(true)
    setErrorMsg('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const combatId = user.email.split('@')[0].trim().toUpperCase()

    try {
      const [arenaRes, matRes] = await Promise.all([
        fetch(`/api/arena/entry?id=${combatId}`, { cache: 'no-store' }),
        fetch('/api/materials', { cache: 'no-store' })
      ]);

      const result = await arenaRes.json()
      const matData = await matRes.json()

      if (matData.success) setMaterialsList(matData.data)

      if (!result.success) {
        setErrorMsg(result.message || 'Gagal memuat arena.')
      } else if (!result.data.hasMatch) {
        setErrorMsg('Belum ada Ranked Match yang dipasangkan untukmu saat ini.')
      } else {
        setArenaData(result.data)
        const d = result.data.duel
        const me = d[result.data.myRole === 'A' ? 'a' : 'b']

        if (d.status === 'ongoing' || (d.status === 'waiting_deck' && me?.confirmed)) {
          setDuelData(d)
          setView('duel')
        } else if (d.status === 'finished' || d.status === 'point_calculation') {
          setDuelData(d)
          checkDailyLimit(combatId)
          setView('result')
        }
      }
    } catch (err) {
      setErrorMsg('Terjadi kesalahan koneksi.')
    } finally {
      setLoading(false)
    }
  }

  const toggleMaterial = (matName) => {
    if (selectedMaterials.includes(matName)) {
      setSelectedMaterials(selectedMaterials.filter(n => n !== matName))
    } else {
      const limit = TIER_DECK_LIMIT[arenaData.license.tier] || 5
      if (selectedMaterials.length >= limit) {
        setModal({ isOpen: true, message: `Batas maksimal deck untuk tier ${arenaData.license.tier} adalah ${limit} material.`, type: 'error' })
        return
      }
      setSelectedMaterials([...selectedMaterials, matName])
    }
  }

  const handleConfirmDeck = async () => {
    if (!selectedStyle) return setModal({ isOpen: true, message: 'Pilih Combat Style terlebih dahulu!', type: 'error' })
    if (selectedMaterials.length === 0) return setModal({ isOpen: true, message: 'Pilih minimal 1 material!', type: 'error' })

    const maxDeck = TIER_DECK_LIMIT[arenaData.license.tier] || 5;
      if (selectedMaterials.length !== maxDeck) {
        return setModal({ isOpen: true, message: `Deck belum penuh! Kamu harus memilih tepat ${maxDeck} material.`, type: 'error' })
      }

    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const combatId = user.email.split('@')[0].trim().toUpperCase()

    try {
      const res = await fetch('/api/arena/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: combatId,
          duelKey: arenaData.duel.duelKey,
          style: selectedStyle,
          materials: selectedMaterials
        })
      })
      const result = await res.json()
      
      if (result.success) {
        setModal({ isOpen: true, message: 'Deck terkonfirmasi! Menunggu lawan...', type: 'success' })
        setView('duel') 
      } else {
        setModal({ isOpen: true, message: 'Gagal konfirmasi: ' + result.message, type: 'error' })
      }
    } catch (err) {
      setModal({ isOpen: true, message: 'Error: ' + err.message, type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const handleUseMaterial = async (materialName, comboName = null) => {
    if (duelData.currentTurn !== arenaData.myRole || isProcessingRef.current) return

    isProcessingRef.current = true
    moveSeqRef.current += 1
    setIsProcessingMove(true)
    const startTime = Date.now();

    const prevDuelData = JSON.parse(JSON.stringify(duelData))
    const myRoleKey = arenaData.myRole.toLowerCase()
    const material = materialsList.find(m => m.name === materialName)
    const isRegen = material.format.toLowerCase().includes('regen');
    
    const optimisticData = { 
      ...duelData, 
      [myRoleKey]: {
        ...duelData[myRoleKey],
        ae: Math.max(0, duelData[myRoleKey].ae - (material.aeCost || 0)),
        uses: isRegen ? {
          ...duelData[myRoleKey].uses,
          regenTotal: ((duelData[myRoleKey].uses?.regenTotal) || 0) + 1
        } : duelData[myRoleKey].uses
      }
    }
    
    optimisticData.log = [
      ...optimisticData.log, 
      {
        turn: duelData.turnNumber,
        actor: arenaData.myRole,
        material: materialName,
        note: "sedang menyiapkan serangan",
        aeBefore: duelData[myRoleKey].ae,
        vpBefore: duelData[myRoleKey].vp,
        aeAfter: optimisticData[myRoleKey].ae,
        vpAfter: duelData[myRoleKey].vp,
        isOptimistic: true
      }
    ]

    setDuelData(optimisticData)

    const { data: { user } } = await supabase.auth.getUser()
    const combatId = user.email.split('@')[0].trim().toUpperCase()
    
    try {
      const res = await fetch('/api/arena/use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: combatId,
          duelKey: arenaData.duel.duelKey,
          materialName: materialName,
          isCombo: comboOpen,
          comboName: comboName
        })
      })
      const result = await res.json()
      
      const elapsedTime = Date.now() - startTime;
      if (elapsedTime < 1200) {
        await new Promise(resolve => setTimeout(resolve, 1200 - elapsedTime));
      }
      
      if (!result.success) {
        setDuelData(prevDuelData)
        setModal({ isOpen: true, message: result.message, type: 'error' })
      } else {
        setDuelData(result.data)
        if (result.data.status === 'finished' || result.data.status === 'point_calculation') {
          checkDailyLimit(combatId)
          setView('result')
        }
      }
    } catch (err) {
      setDuelData(prevDuelData)
      setModal({ isOpen: true, message: 'Error: ' + err.message, type: 'error' })
    } finally {
      isProcessingRef.current = false
      setIsProcessingMove(false)
    }
  }

  const checkDailyLimit = async (combatId) => {
    try {
      const res = await fetch(`/api/history?id=${combatId}`, { cache: 'no-store' })
      const result = await res.json()
      if (result.success && result.data.history) {
        const todayStr = new Date().toDateString()
        const todayDuels = result.data.history.filter(h => new Date(h.updatedAt).toDateString() === todayStr)
        if (todayDuels.length < 3) {
          setCanContinueDuel(true)
        } else {
          setCanContinueDuel(false)
        }
      }
    } catch (e) {
      console.error("Gagal cek limit harian", e)
    }
  }

  const downloadResultImage = async () => {
    if (!resultRef.current) return;
    setIsDownloadingResult(true);
    
    const wrapper = document.getElementById('result-scale-wrapper');
    const originalClass = wrapper ? wrapper.className : '';

    try {
      if (wrapper) wrapper.className = 'origin-top shrink-0 w-[1250px]';
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const canvas = await html2canvas(resultRef.current, {
        scale: 2, backgroundColor: '#1C2330', useCORS: true, logging: false, width: 1250, windowWidth: 1250
      });
      saveCanvas(canvas, `duel-result-${arenaData.license.id}.png`);
    } catch (err) {
      setModal({ isOpen: true, message: 'Gagal menyimpan gambar: ' + err.message, type: 'error' });
    } finally {
      if (wrapper) wrapper.className = originalClass;
      setIsDownloadingResult(false);
    }
  }

  const downloadMatchData = async () => {
    if (!matchDataRef.current) return;
    setIsDownloading(true);

    try {
      const clone = matchDataRef.current.cloneNode(true);
      clone.style.position = 'fixed';
      clone.style.top = '-99999px';
      clone.style.left = '0';
      clone.style.width = `${CARD_W}px`;
      clone.style.transform = 'none';
      clone.style.zIndex = '-1';
      document.body.appendChild(clone);

      await new Promise(resolve => setTimeout(resolve, 500));

      const canvas = await html2canvas(clone, {
        scale: isDesktop ? 2 : 1.5,
        backgroundColor: '#0f141c',
        useCORS: true,
        logging: false,
        width: CARD_W,
        windowWidth: CARD_W,
      });

      document.body.removeChild(clone);

      saveCanvas(canvas, `match-data-${arenaData.license.id}.png`);
    } catch (err) {
      setModal({ isOpen: true, message: 'Gagal menyimpan gambar: ' + err.message, type: 'error' });
    } finally {
      setIsDownloading(false);
    }
  };

    const handleFinalizeDuel = async (navigateTo) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const combatId = user.email.split('@')[0].trim().toUpperCase();

    try {
      // Kirim request ke GAS
      await fetch('/api/arena/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: combatId, duelKey: duelData.duelKey })
      });
    } catch (e) {
      console.error("Gagal finalisasi ke server (mungkin timeout, tapi lanjut redirect):", e);
    } finally {
      // BLOK FINALLY: Selalu dijalankan, baik fetch berhasil maupun error
      if (navigateTo === 'dashboard') {
        window.location.href = '/dashboard';
      } else {
        // Paksa pindah view & hapus data agar tidak stuck di loading
        setView('select');
        setArenaData(null);
        setDuelData(null);
        
        // Opsional: Paksa reload halaman untuk memastikan state bersih
        // window.location.reload(); 
      }
    }
  };

  const getEffectText = (name) => {
    const mat = materialsList.find(m => m.name === name);
    let ceText = '-'; let beText = '-';
    if (mat) {
      if (mat.coreDesc) ceText = mat.coreDesc.split('--')[0].trim();
      const boost = mat.boost || {};
      const parts = [];
      if (boost.echo) parts.push('Echo ' + boost.echo + ' Turn');
      if (boost.stun) parts.push('Stun ' + boost.stun + ' Turn');
      if (boost.stunResist) parts.push('Stun Resist ' + boost.stunResist + ' Turn');
      if (boost.energyDisrupt) parts.push('Disrupt ' + Math.round(boost.energyDisrupt * 100) + '% AE');
      if (boost.turnbackAtk) parts.push('Turnback ATK x' + boost.turnbackAtk);
      if (boost.counterstrike) parts.push('Counterstrike (+Offensive)');
      if (boost.rechargeBurst) parts.push('Recharge Burst');
      if (parts.length > 0) beText = parts.join(', ');
    }
    return { ceText, beText };
  }

  const fmt3 = (e) => (e.format ? e.format.substring(0, 3).toUpperCase() : '???')

  const blockOf = (e) => {
    const { ceText, beText } = getEffectText(e.material)
    return `[ ${fmt3(e)} ] ${e.material}\nCE: ${ceText}\nBE: ${beText}`
  }

  const echoBlockOf = (e) => {
    const vp = Math.round((e.vpAfter || 0) - (e.vpBefore || 0))
    const ae = Math.round((e.aeAfter || 0) - (e.aeBefore || 0))
    return `[ REG ] REGEN ECHO\nCE: +${vp}VP & +${ae}AE\nBE: Sisa ${e.regenEchoTurnsAfter || 0} Turn`
  }

  const generateCombatFormat = (entry) => {
    const echo = entry.echoFirst || entry.comboFirst?.echoFirst
    const isFainted = entry.format === 'fainted' || (entry.vpAfter !== undefined && entry.vpAfter <= 0 && entry.dmgVp > 0) || (entry.note && entry.note.includes('PINGSAN'));
    if (isFainted) return `TURN ${entry.turn}\n${entry.aeBefore}AE / ${entry.vpBefore}VP\n\nFAINTED: VP telah habis, tidak bisa melanjutkan duel\n\n${entry.aeAfter}AE / ${entry.vpAfter}VP`;

    const isSkipTurn = entry.material === '-' || !entry.material;
    let skipReason = "[ SKIP TURN: AE tidak mencukupi untuk melakukan aksi ]";
    if (entry.note && entry.note.toLowerCase().includes('stun')) skipReason = "[ SKIP TURN: Tidak dapat melakukan aksi karena terkena efek Stun ]";

    // Gabungan: Counterstrike + Offensive, dan/atau Regen Echo
    if (entry.comboFirst || echo) {
      const blocks = []
      let dmg = null
      if (echo) blocks.push(echoBlockOf(echo))
      if (entry.comboFirst) {
        blocks.push(blockOf(entry.comboFirst), blockOf(entry))
        dmg = {
          ae: (entry.comboFirst.dmgAe || 0) + (entry.dmgAe || 0),
          vp: (entry.comboFirst.dmgVp || 0) + (entry.dmgVp || 0)
        }
      } else if (isSkipTurn) {
        blocks.push(skipReason)
      } else {
        blocks.push(blockOf(entry))
        dmg = { ae: entry.dmgAe || 0, vp: entry.dmgVp || 0 }
      }
      const dmgLine = dmg ? `\nTOTAL DMG: ${dmg.ae}AE & ${dmg.vp}VP` : ''
      return `TURN ${entry.turn}\n\n${blocks.join('\n')}${dmgLine}\n\n${entry.aeAfter}AE / ${entry.vpAfter}VP`
    }

    if (isSkipTurn) return `TURN ${entry.turn}\n${entry.aeBefore}AE / ${entry.vpBefore}VP\n\n${skipReason}\n\n${entry.aeAfter}AE / ${entry.vpAfter}VP`;

    const { ceText, beText } = getEffectText(entry.material);
    const totalDmgAe = entry.dmgAe || 0;
    const totalDmgVp = entry.dmgVp || 0;

    if (fmt3(entry) === 'DEF') {
      return `TURN ${entry.turn}\n[ DEF ] ${entry.material}\nCE: ${ceText}\nBE: ${beText}\nTOTAL DMG: ${totalDmgAe}AE & ${totalDmgVp}VP\n\n${entry.aeAfter}AE / ${entry.vpAfter}VP`;
    }

    return `TURN ${entry.turn}\n${entry.aeBefore}AE / ${entry.vpBefore}VP\n\n[ ${fmt3(entry)} ] ${entry.material}\nCE: ${ceText}\nBE: ${beText}\nTOTAL DMG: ${totalDmgAe}AE & ${totalDmgVp}VP\n\n${entry.aeAfter}AE / ${entry.vpAfter}VP`;
  }

  const handleCopy = (text, index) => {
    navigator.clipboard.writeText(text)
    setCopiedId(index)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const calculateExpCp = () => {
    if (!duelData || !arenaData) return { exp: 0, cp: 0 };
    let totalMaterialExp = 0;
    const usedMats = new Set();
    (duelData.log || []).forEach(l => {
      if (l.actor === arenaData.myRole && l.material && l.material !== '-' && !usedMats.has(l.material)) {
        const mat = materialsList.find(m => m.name === l.material);
        if (mat) { totalMaterialExp += (mat.exp || 0); usedMats.add(l.material); }
      }
    });
    const divisor = TIER_DECK_LIMIT[arenaData.license.tier] > 5 ? 4 : 2;
    const finalExp = Math.round((totalMaterialExp + duelData.turnNumber) / divisor);
    const finalCp = Math.round(finalExp * 0.5);
    return { exp: finalExp, cp: finalCp };
  };

  const renderCardContent = () => {
    const lic = arenaData.license
    const opp = arenaData.opponent
    const myKey = arenaData.myRole.toLowerCase()
    const deck = duelData[myKey].deck || []
    const deckLimit = TIER_DECK_LIMIT[lic.tier] || 5
    const SLOTS = 12
    const pct = lic.tierProgress?.pct ?? 100
    const expToNext = Number(lic.tierProgress?.expToNext ?? 0).toLocaleString('id-ID')
    const nextTier = (lic.tierProgress?.nextTier || 'MAX').toUpperCase()
    const styleName = (duelData[myKey]?.style || arenaData.duel[myKey]?.style || 'spellcraft').toUpperCase()
    const curDuel = Math.min(3, Math.max(1, Number(duelData.duelNumber ?? 1)))
    const starter = duelData.log?.[0]?.actor || duelData.currentTurn
    const starterLabel = starter === arenaData.myRole ? 'KAMU' : 'LAWAN'
    const STYLE_KEYS = ['spellcraft', 'armament', 'alchemia', 'relicium', 'combination']

    const stateOf = (src, key) => {
      const v = src?.[key]
      if (v === true) return 'on'
      if (key === 'combination') return 'locked'
      return v === false ? 'off' : 'locked'
    }

    const now = new Date()
    const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })

    const oppChip = (key) => {
      const s = stateOf(opp.combatStyle, key)
      const cls = s === 'on'
        ? 'border-[#e3d0b3] text-[#e3d0b3] bg-[#12161f]'
        : s === 'off'
          ? 'border-[#85200c] text-[#e9a592] bg-[#1d1517]'
          : 'border-[#3d4350] text-[#6a6f7a] bg-[#161b25]'
      return (
        <div key={key} className={`h-[28px] px-[11px] border flex items-center gap-[5px] font-bold text-[12px] tracking-[1px] uppercase ${cls}`}>
          {key}
          {s === 'on' ? <span>✓</span> : s === 'off' ? <span>✕</span> : <LockIcon className="w-[11px] h-[11px] opacity-60" />}
        </div>
      )
    }

    return (
      <div
        ref={matchDataRef}
        className="relative shrink-0 bg-[#1c222e] text-[#e3d0b3] font-sans"
        style={{ width: CARD_W, padding: '118px 92px 79px 118px' }}
      >
        {/* Belah ketupat kiri */}
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="absolute w-[34px] h-[34px] bg-[#e3d0b3] rotate-45 z-20"
            style={{ left: i % 2 === 0 ? 46 : 90, top: 203 + i * 89.5 }} />
        ))}

        {/* ===== KARTU ===== */}
        <div className="relative border-[7px] border-[#e3d0b3] bg-[#1c222e]" style={{ padding: '57px 65px 52px' }}>

          {/* Ornamen sudut */}
          <span className="absolute -top-[7px] -left-[7px] w-[120px] h-[13px] bg-[#e3d0b3]" />
          <span className="absolute -top-[7px] -left-[7px] w-[13px] h-[69px] bg-[#e3d0b3]" />
          <span className="absolute -top-[7px] right-[3px] w-[52px] h-[89px] bg-[#e3d0b3]" />
          <span className="absolute right-[3px] bottom-[58px] w-[78px] h-[28px] bg-[#e3d0b3]" />
          <span className="absolute -right-[7px] -bottom-[7px] w-[13px] h-[65px] bg-[#e3d0b3]" />
          <span className="absolute left-[34px] bottom-[3px] w-[28px] h-[4px] bg-[#e3d0b3]" />

          {/* Strip miring kanan atas */}
          <div className="absolute top-[33px] right-[180px] flex gap-[7px]">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="w-[14px] h-[36px] bg-[#8c7f73] -skew-x-[30deg]" />
            ))}
          </div>

          {/* Logo + judul */}
          <div className="flex items-center gap-[24px] h-[64px]">
            <img src={LOGO_MAHOUTOKORO} alt="Mahoutokoro" className="h-[64px] w-[64px] object-contain" crossOrigin="anonymous" />
            <div className="flex flex-col">
              <span className="font-mono font-bold text-[15px] leading-[15px] tracking-[4px] text-[#e3d0b3]">MAHOUTOKORO</span>
              <span className="font-serif font-bold text-[40px] leading-[40px] tracking-[2px] text-[#e3d0b3]">COMBAT</span>
            </div>
          </div>

          {/* Personal Data + EXP + Tier */}
          <div className="flex items-center mt-[32px]">
            <div className="h-[47px] w-[315px] bg-[#e3d0b3] text-[#1c222e] font-bold uppercase text-[18px] tracking-[1.5px] flex items-center justify-center">
              Personal Data Section
            </div>
            <div className="flex-1 h-px bg-[#e3d0b3] mx-[19px]" />
            <div className="text-right text-[#e3d0b3] font-bold text-[17px] leading-[22px] tracking-[3px] mr-[21px]">
              POINT<br />SECTION
            </div>
            <div className="h-[47px] w-[134px] border border-[#8c7f73] bg-[#12161f] text-[#e3d0b3] font-bold text-[19px] flex items-center justify-center">
              {lic.exp} EXP
            </div>
            <div className="ml-[20px] h-[80px] w-[228px] border-2 border-[#b07f4f] text-[#1c222e] font-extrabold uppercase text-[30px] tracking-[4px] flex items-center justify-center"
              style={{ backgroundColor: '#c59968' }}>
              {lic.tier}
            </div>
          </div>

          {/* Progress EXP */}
          <div className="relative mt-[27px]">
            <div className="flex justify-between font-mono text-[16px] leading-[18px] tracking-[2px] text-[#E3D0B3] mb-[7px]">
              <span>{expToNext} EXP LAGI KE {nextTier}</span>
              <span>{pct}%</span>
            </div>
            <div className="h-[14px] border border-[#a79b86] bg-[#12161f]">
              <div className="h-full bg-[#e3d0b3]" style={{ width: `${pct}%` }} />
            </div>
            <DashCorners size={16} offset={12} />
          </div>

          {/* ===== GRID 3 KOLOM ===== */}
          <div className="grid mt-[60px]" style={{ gridTemplateColumns: '450px 620px 392px', columnGap: 52 }}>

            {/* ---------- KOLOM 1 ---------- */}
            <div className="flex flex-col">
              <SectionTitle>Summon Section</SectionTitle>

              <div className="relative h-[302px] mt-[17px]">
                <img src={BAKEMONO_IMG} alt="" crossOrigin="anonymous"
                  className="absolute left-[10px] top-1/2 w-[80px] h-[80px] object-contain opacity-80" />
                <div className="absolute left-[104px] top-0">
                  <MeanderRing src={lic.photoUrl} size={302} uid="me" />
                </div>
              </div>

              {/* Name plate */}
              <div className="relative mt-[23px] h-[110px] w-[444px]">
                <div className="absolute inset-0 flex flex-col justify-center pl-[27px]"
                  style={{
                    background: 'linear-gradient(100deg,#e6d8bc 0%,#f6efe0 100%)',
                    clipPath: 'polygon(16px 0,100% 0,100% 100%,0 100%,0 16px)',
                  }}>
                  <div className="text-[#1c222e] font-extrabold text-[27px] leading-[32px]">{lic.name}</div>
                  <div className="font-mono text-[#7a6d60] text-[20px] leading-[24px] tracking-[4px] mt-[6px]">{lic.id}</div>
                </div>
                <span className="absolute left-0 top-0 w-0 h-0"
                  style={{ borderTop: '16px solid #8c7f73', borderRight: '16px solid transparent' }} />
                <DashCorners size={28} offset={10} round />
              </div>

              {/* Enemy */}
              <div className="mt-[33px]"><SectionTitle>Enemy Section</SectionTitle></div>
              <div className="relative mt-[18px] h-[160px] border border-dashed border-[#8c7f73] flex items-center px-[22px]">
                <MeanderRing src={opp.photoUrl} size={74} uid="opp" />
                <div className="ml-[18px]">
                  <div className="text-[#e3d0b3] font-bold text-[20px] leading-[24px]">{opp.name}</div>
                  <div className="font-mono text-[15px] leading-[18px] text-[#cfc1a6] mt-[4px]">ID: {opp.id}</div>
                  <div className="font-mono text-[15px] leading-[18px] text-[#8c7f73] uppercase mt-[2px]">TIER: {opp.tier}</div>
                  <div className="flex gap-[12px] mt-[10px]">
                    <div className="w-[84px] h-[34px] border border-[#e3d0b3] bg-[#12161f] text-[#e3d0b3] font-bold text-[15px] flex items-center justify-center">AE {opp.ae}</div>
                    <div className="w-[84px] h-[34px] border border-[#85200c] bg-[#2a1411] text-[#f0b9a8] font-bold text-[15px] flex items-center justify-center">VP {opp.vp}</div>
                  </div>
                </div>
                <DashCorners size={22} offset={9} round />
              </div>

              {/* Combat style lawan */}
              <div className="mt-[35px] font-mono text-[16px] leading-[18px] tracking-[2px] text-[#E3D0B3] uppercase">Combat Style Lawan</div>
              <div className="mt-[5px] flex gap-[9px]">{['spellcraft', 'armament', 'alchemia'].map(oppChip)}</div>
              <div className="mt-[9px] flex gap-[9px]">{['relicium', 'combination'].map(oppChip)}</div>

              {/* Statistik lawan */}
              <div className="mt-[40px] font-mono text-[16px] leading-[18px] tracking-[2px] text-[#E3D0B3] uppercase">
                Statistik Lawan · Total {opp.totalDuel || 0} Duel
              </div>
              <div className="mt-[7px] flex flex-col gap-[7px]">
                {['win', 'draw', 'lose'].map((label) => {
                  const val = opp.stats?.[label] || 0
                  return (
                    <div key={label} className="flex items-center h-[18px]">
                      <span className="w-[56px] font-mono text-[16px] tracking-[1px] text-[#8c7f73] uppercase">{label}</span>
                      <div className="flex-1 h-[8px] border border-[#8c7f73] bg-[#12161f]">
                        <div className="h-full" style={{ width: `${val}%`, backgroundColor: STAT_COLOR[label] }} />
                      </div>
                      <span className="w-[56px] text-right text-[16px] font-bold text-[#e3d0b3]">{val}%</span>
                    </div>
                  )
                })}
              </div>

              {/* Barcode + seal */}
              <svg className="mt-[32px] ml-[32px] w-[331px] h-[40px]" viewBox="0 0 331 40" preserveAspectRatio="none">
                {BARCODE.map(([x, w], i) => <rect key={i} x={x} y="0" width={w} height="40" fill="#e3d0b3" />)}
              </svg>
              <div className="mt-[30px] ml-[78px] flex items-center gap-[21px]">
                <img src={LOGO_MINISTRY} alt="Seal" crossOrigin="anonymous" className="w-[24px] h-[24px] object-contain" />
                <div className="text-[15px] leading-[20px] font-bold tracking-[1.5px] text-[#e3d0b3]">
                  <div>JAPANESE MINISTRY OF MAGIC</div>
                  <div>COMBAT OFFICE ©2026</div>
                </div>
              </div>
            </div>

            {/* ---------- KOLOM 2 ---------- */}
            <div className="flex flex-col">
              <div className="flex" style={{ columnGap: 43 }}>
                {/* Basic Energy */}
                <div className="w-[202px]">
                  <SectionTitle>Basic Energy</SectionTitle>

                  <div className="relative mt-[18px] flex h-[82px]">
                    <div className="w-[71px] bg-[#e3d0b3] text-[#1c222e] flex flex-col items-center justify-center">
                      <span className="w-[7px] h-[7px] bg-[#85200c] rotate-45 mb-[8px]" />
                      <span className="text-[14px] leading-[17px] font-bold tracking-[2px]">AE</span>
                    </div>
                    <div className="flex-1 border border-l-0 border-[#8c7f73] bg-[#12161f] flex items-center pl-[30px] text-[38px] font-extrabold text-[#e3d0b3]">
                      {lic.ae}
                    </div>
                    <DashCorners />
                  </div>

                  <div className="relative mt-[26px] flex h-[82px]">
                    <div className="flex-1 border border-r-0 border-[#8c7f73] bg-[#12161f] flex items-center pl-[36px] text-[38px] font-extrabold text-[#e3d0b3]">
                      {lic.vp}
                    </div>
                    <div className="w-[70px] bg-[#e3d0b3] text-[#1c222e] flex flex-col items-center justify-center">
                      <span className="w-[7px] h-[7px] bg-[#85200c] rotate-45 mb-[8px]" />
                      <span className="text-[14px] leading-[17px] font-bold tracking-[2px]">VP</span>
                    </div>
                    <DashCorners />
                  </div>
                </div>

                {/* Combat Style */}
                <div className="w-[375px]">
                  <SectionTitle>Combat Style</SectionTitle>
                  <div className="mt-[17px] grid grid-cols-2 gap-x-[16px] gap-y-[14px]">
                    {STYLE_KEYS.map((key) => {
                      const s = stateOf(lic.combatStyle, key)
                      return (
                        <div key={key}
                          className={`relative h-[60px] border border-[#8c7f73] bg-[#1c222e] flex items-center justify-between px-[14px] ${key === 'combination' ? 'col-span-2' : ''}`}>
                          <span className="text-[15px] font-bold tracking-[2px] uppercase text-[#e3d0b3]">{key}</span>
                          <div className={`w-[36px] h-[36px] rounded-[4px] flex items-center justify-center ${s === 'on' ? 'bg-[#e3d0b3] text-[#1c222e]' : 'bg-[#85200c] text-[#e3d0b3]'}`}>
                            {s === 'on' ? <CheckIcon /> : s === 'off' ? <CrossIcon /> : <LockIcon />}
                          </div>
                          <DashCorners size={22} offset={-7} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Combat Statistics */}
              <div className="mt-[70px]"><SectionTitle>Combat Statistics</SectionTitle></div>
              <div className="mt-[20px] flex flex-col gap-[34px]">
                {['win', 'draw', 'lose'].map((label) => {
                  const val = lic.stats?.[label] || 0
                  return (
                    <div key={label}>
                      <div className="flex items-center justify-between h-[20px]">
                        <div className="flex items-center gap-[8px]">
                          <span className="w-[7px] h-[7px] rounded-full" style={{ backgroundColor: STAT_COLOR[label] }} />
                          <span className="font-mono text-[20px] tracking-[1px] text-[#cfc1a6] uppercase">{label}</span>
                        </div>
                        <span className="text-[20px] font-bold text-[#e3d0b3]">{val}%</span>
                      </div>
                      <div className="mt-[9px] h-[17px] border-[1.5px] border-[#8c7f73] bg-[#12161f]">
                        <div className="h-full" style={{ width: `${val}%`, backgroundColor: STAT_COLOR[label] }} />
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="mt-[32px] pt-[14px] border-t border-dashed border-[#8c7f73]/70 text-center font-mono-bold text-[18px] leading-[16px] tracking-[3px] text-[#E3D0B3]">
                TOTAL: {lic.totalDuel} DUEL
              </div>

              {/* Turn Section */}
              <div className="mt-[50px]"><SectionTitle>Turn Section</SectionTitle></div>
              <div className="relative mt-[18px] h-[173px] border-[1.5px] border-[#8c7f73] bg-[#10151d] px-[25px] pt-[30px]">
                <div className="absolute left-[120px] right-[120px] top-[50px] h-[1.5px] bg-[#8c7f73]" />
                <div className="relative flex">
                  {[1, 2, 3].map((num) => {
                    const isDone = num < curDuel
                    const isCurrent = num === curDuel
                    const circle = isDone
                      ? 'bg-[#8c7f73] border-[#8c7f73] text-[#1c222e]'
                      : isCurrent
                        ? 'bg-[#e3d0b3] border-[#e3d0b3] text-[#1c222e]'
                        : 'bg-[#10151d] border-dashed border-[#8c7f73] text-[#8c7f73]'
                    return (
                      <div key={num} className="flex-1 flex flex-col items-center">
                        <div className={`w-[40px] h-[40px] rounded-full border-2 flex items-center justify-center font-bold text-[15px] ${circle}`}>{num}</div>
                        <div className="mt-[12px] text-[20px] leading-[18px] font-bold tracking-[1px] text-[#e3d0b3]">DUEL {num}</div>
                        <div className="mt-[12px] text-[16px] leading-[18px] text-[#cfc1a6]">
                          {isCurrent ? <><b className="text-[#e3d0b3]">{starterLabel}</b> mulai duluan</> : '—'}
                        </div>
                        <div className={`mt-[10px] font-mono text-[16px] leading-[16px] tracking-[2px] ${isDone ? 'text-[#8c7f73]' : isCurrent ? 'text-[#e3d0b3]' : 'text-[#4f5560]'}`}>
                          {isDone ? 'SELESAI' : isCurrent ? 'BERJALAN' : 'BELUM MULAI'}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <DashCorners />
              </div>
              <div className="relative mt-[22px] h-[10px] flex items-center justify-center">
                <div className="absolute inset-x-[10%] h-px bg-gradient-to-r from-transparent via-[#8c7f73]/40 to-transparent" />
                <span className="relative w-[6px] h-[6px] bg-[#85200c] rotate-45" />
              </div>
            </div>

            {/* ---------- KOLOM 3 ---------- */}
            <div className="relative ml-[6px] -mt-[3px] border-l-[4px] border-[#e3d0b3] pl-[36px] pt-[21px]">
              <span className="absolute -left-[4px] bottom-0 w-[84px] h-[5px] bg-[#e3d0b3]" />

              <div className="relative h-[70px] flex items-center justify-center text-[22px] font-bold tracking-[4px] text-[#1c222e]"
                style={{ background: 'linear-gradient(90deg,#e6d8bc,#f2e8d4)' }}>
                {styleName}
                <span className="absolute top-[10px] left-[10px] w-[12px] h-[12px] border-t border-l border-[#8c7f73]" />
                <span className="absolute bottom-[10px] right-[10px] w-[12px] h-[12px] border-b border-r border-[#8c7f73]" />
              </div>

              <div className="mt-[21px] font-mono text-[15px] leading-[18px] tracking-[2px] text-[#E3D0B3]">
                {deck.length} / {deckLimit} MATERIAL (DECK TERKUNCI)
              </div>

              <div className="mt-[14px] flex flex-col gap-[13px]">
                {Array.from({ length: SLOTS }).map((_, i) => {
                  const mat = materialsList.find(m => m.name === deck[i])

                  if (mat) {
                    const f = (mat.format || '').toLowerCase()
                    let tag = 'bg-[#85200c] text-[#f5e9d6]'
                    if (f.includes('def')) tag = 'bg-[#f0e6d2] text-[#1c222e]'
                    if (f.includes('regen')) tag = 'border border-[#e3d0b3] text-[#e3d0b3]'
                    return (
                      <div key={i} className="flex items-center gap-[14px] pr-[6px]">
                        <div className="flex-1 min-w-0 h-[58px] border border-[#8c7f73] bg-[#141a24] flex items-center justify-between px-[16px]">
                          <span className="text-[20px] font-bold text-[#e3d0b3] truncate">{mat.name}</span>
                          <span className={`h-[29px] px-[12px] flex items-center text-[15px] font-bold tracking-[1px] ${tag}`}>
                            {mat.format.substring(0, 3).toUpperCase()}
                          </span>
                        </div>
                        <div className="w-[36px] h-[38px] rounded-[4px] bg-[#d9c8ab] text-[#1c222e] flex items-center justify-center shrink-0">
                          <CheckIcon />
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div key={`empty-${i}`} className="flex items-center gap-[14px] pr-[6px]">
                      <div className="flex-1 h-[58px] border border-[#3d4350] bg-[#161b25] flex items-center pl-[16px] text-[20px] font-bold text-[#6f6a64]">
                        Slot Terkunci
                      </div>
                      <div className="w-[36px] h-[38px] rounded-[4px] bg-[#85200c] flex items-center justify-center shrink-0">
                        <LockIcon />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-[33px] pb-[130px] flex items-center justify-center gap-[10px] font-mono text-[18px] font-bold tracking-[5px] text-[#E63946]">
                <span className="text-[15px]">◆</span> SIAP BERTARUNG <span className="text-[15px]">◆</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-[38px] pt-[28px] border-t border-dashed border-[#8c7f73]/70 font-mono text-[20px] leading-[18px] tracking-[2px] text-[#8c7f73] uppercase">
            DIPERBARUI: {dateStr} {timeStr} WIB (GMT+7)
          </div>
        </div>
      </div>
    )
  };

  const { exp: estExp, cp: estCp } = calculateExpCp();

  useEffect(() => {
    if (view !== 'duel' || !arenaData?.duel?.duelKey) return
    const fetchDuelState = async () => {
      try {
        if (isProcessingRef.current) return
        const seq = moveSeqRef.current
        const res = await fetch(`/api/arena/state?duelKey=${arenaData.duel.duelKey}`, { cache: 'no-store' })
        const result = await res.json()
        // abaikan balasan lama kalau sementara itu kamu sudah pakai material
        if (isProcessingRef.current || seq !== moveSeqRef.current) return
        if (result.success) {
          setDuelData(result.data)
          if (result.data.status === 'finished' || result.data.status === 'point_calculation') {
            clearInterval(pollTimerRef.current)
            const { data: { user } } = await supabase.auth.getUser()
            if (user) checkDailyLimit(user.email.split('@')[0].trim().toUpperCase())
            setView('result')
          }
        }
      } catch (err) { console.error("Polling error", err) }
    }
    fetchDuelState()
    pollTimerRef.current = setInterval(fetchDuelState, 5000)
    return () => clearInterval(pollTimerRef.current)
  }, [view, arenaData])

  useEffect(() => {
  if (view !== 'result' || duelData?.resultDetail) return
  const duelKey = arenaData?.duel?.duelKey
  if (!duelKey) return

  fetch(`/api/arena/state?duelKey=${duelKey}`, { cache: 'no-store' })
    .then(res => res.json())
    .then(result => { if (result.success) setDuelData(result.data) })
    .catch(err => console.error('Gagal ambil hasil duel', err))
  }, [view, arenaData, duelData?.resultDetail])

  const prevLogLengthRef = useRef(0);

  useEffect(() => {
    if (!logContainerRef.current) return;
    const container = logContainerRef.current;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
    const hasNewLog = duelData?.log && duelData.log.length > prevLogLengthRef.current;
    
    if (isNearBottom || hasNewLog) {
      container.scrollTop = container.scrollHeight;
    }
    prevLogLengthRef.current = duelData?.log?.length || 0;
  }, [duelData?.log])

  const filteredDeckMaterials = materialsList.filter(m => {
    const typeKey = (m.type || '').trim().toLowerCase();
    const matchStyle = typeKey === (selectedStyle || '').trim().toLowerCase();
    
    const userTier = (arenaData?.license?.tier || '').trim().toLowerCase();
    const matTier = (m.tier || '').trim().toLowerCase();
    
    const userTierIndex = TIER_ORDER.findIndex(t => t.toLowerCase() === userTier);
    const matTierIndex = TIER_ORDER.findIndex(t => t.toLowerCase() === matTier);
    
    const matchTier = (userTierIndex !== -1 && matTierIndex !== -1) ? (matTierIndex <= userTierIndex) : true;
    
    return matchStyle && matchTier;
  });

  const myDeckNames = duelData && arenaData ? (duelData[arenaData.myRole === 'A' ? 'a' : 'b'].deck || []) : [];
  const activeDuelMatName = myDeckNames[activeDuelCardIndex];
  const activeDuelMat = materialsList.find(m => m.name === activeDuelMatName);
  const myRole = arenaData?.myRole
  const myState = duelData?.[myRole === 'A' ? 'a' : 'b']
  const comboOptions = myDeckNames
  .map(n => materialsList.find(m => m.name === n))
  .filter(m => m && m.format.toLowerCase().includes('off') &&
    myState?.ae >= (m.aeCost || 0) + (confirmModal.material?.aeCost || 0))

  const handleSkipStun = async () => {
    if (isProcessingRef.current) return
    isProcessingRef.current = true
    setIsProcessingMove(true)
    try {
      const res = await fetch('/api/arena/skip-stun', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: arenaData.license.id, duelKey: arenaData.duel.duelKey })
      })
      const result = await res.json()
      if (!result.success) return setModal({ isOpen: true, message: result.message, type: 'error' })
      setDuelData(result.data)
      if (result.data.status !== 'ongoing') {
        checkDailyLimit(arenaData.license.id)
        setView('result')
      }
    } catch (err) {
      setModal({ isOpen: true, message: 'Error: ' + err.message, type: 'error' })
    } finally {
      isProcessingRef.current = false
      setIsProcessingMove(false)
    }
  }
  
  const lastLog = duelData?.log?.[duelData.log.length - 1]
  const myTurn = duelData?.currentTurn === myRole
  const comboOpen = !!(myTurn && lastLog?.comboOpen && lastLog.actor === myRole && lastLog.turn === duelData.turnNumber)
  const stunnedNow = !!(myTurn && myState?.stun > 0 && !(myState?.uses?.stunResist?.turnsLeft > 0))
  const stunSkip = duelData?.log?.slice(-4).find(e => e.actor === myRole && e.material === '-' && /stun/i.test(e.note))

  // Aksi pertama combo (Counterstrike) disembunyikan dari log
  // kedua pemain sampai material Offensive kedua dipakai (giliran sudah pindah).
  const visibleLog = (duelData?.log || []).filter(
    e => !(duelData.status === 'ongoing' && e.comboOpen && e.turn === duelData.turnNumber)
  )

  // Gabungkan: Regen Echo + aksi di turn yang sama, dan Counterstrike + Offensive lanjutannya
  const mergedLog = visibleLog.reduce((list, e) => {
    const prev = list[list.length - 1]
    if (prev?.format === 'regen-echo' && prev.material === 'REGEN ECHO' &&
        prev.actor === e.actor && prev.turn === e.turn &&
        e.format !== 'regen-echo' && !e.isOptimistic) {
      list[list.length - 1] = { ...e, echoFirst: prev }
    } else if (prev?.comboOpen && prev.actor === e.actor && prev.turn === e.turn && e.format === 'offensive') {
      list[list.length - 1] = { ...e, comboFirst: prev }
    } else {
      list.push(e)
    }
    return list
  }, [])

  const alertInfo = comboOpen
    ? [`combo-${duelData.turnNumber}`, 'Combo aktif! Pilih 1 material Offensive tambahan untuk menyelesaikan giliranmu.']
    : stunnedNow ? [`stun-${duelData.turnNumber}`, 'Kamu terkena Stun! Hanya material Stun Resist yang bisa dipakai.']
    : stunSkip ? [`skip-${stunSkip.turn}`, 'Kamu terkena Stun, giliranmu dilewati.']
    : null
  const alertKey = alertInfo && `${arenaData?.duel?.duelKey}-${alertInfo[0]}`
  const shownAlertRef = useRef(null)

  useEffect(() => {
    if (view !== 'duel' || !alertKey || shownAlertRef.current === alertKey) return
    shownAlertRef.current = alertKey
    setModal({ isOpen: true, message: alertInfo[1], type: 'info' })
  }, [view, alertKey])

  if (view === 'duel' && (!arenaData || !duelData)) {
    return <div className="text-white p-10 text-center">Memuat data duel...</div>;
  }

  return (
    <div className="max-w-[1500px] mx-auto p-3 md:p-6">
      
      {/* ================= 1. PILIH MODE ================= */}
      {view === 'select' && (
        <>
          <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
            <h1 className="text-[#e3d0b3] text-xs md:text-sm font-bold tracking-[3px] uppercase whitespace-nowrap">Combat Arena</h1>
            <div className="flex-1 h-[1px] bg-gradient-to-r from-[#8c7f73] to-transparent"></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div onClick={handleEnterPractitioner} className="group relative border border-[#8c7f73] bg-[#1c222e] cursor-pointer hover:border-[#e3d0b3] transition-all hover:-translate-y-1 hover:shadow-2xl flex flex-col overflow-hidden z-10">
              <div className="h-40 md:h-48 relative overflow-hidden">
                <img src="https://raw.githubusercontent.com/avadaprada/combat-console-repository/refs/heads/main/duel.png" className="w-full h-full object-cover opacity-70 group-hover:scale-105 transition-transform duration-500" alt="Practitioner" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1c222e] to-transparent"></div>
              </div>
              <div className="p-4 md:p-6 relative">
                <div className="absolute -top-6 md:-top-8 left-1/2 -translate-x-1/2 w-12 h-12 md:w-16 md:h-16 rounded-full bg-[#12161f] border border-[#8c7f73] flex items-center justify-center group-hover:border-[#e3d0b3] transition-colors">
                  <svg className="w-6 h-6 md:w-8 md:h-8 text-[#e3d0b3]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M14.5 3.5 6 12l-2.5 5L6 20l5-2.5L19.5 9M17.5 6.5 19 5M5 19l2-2"></path></svg>
                </div>
                <h2 className="text-center text-[#e3d0b3] font-bold tracking-widest text-base md:text-lg mt-4 md:mt-6 mb-2">Practitioner Duel</h2>
                <p className="text-center text-[#8c7f73] text-[10px] md:text-xs uppercase tracking-widest">1 vs 1 Ranked Match</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ================= 2. DECK BUILDER (3D CAROUSEL) ================= */}
      {view === 'practitioner' && (
        <div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <button onClick={() => setView('select')} className="border border-[#8c7f73] text-[#e3d0b3] px-3 md:px-4 py-1.5 md:py-2 text-[10px] md:text-xs font-bold hover:bg-[#8c7f73] transition-colors">
              ← Pilih Mode Lain
            </button>
            <h2 className="text-[#e3d0b3] font-bold tracking-[3px] uppercase text-sm md:text-base">Persiapan Duel</h2>
          </div>
          
          {loading && <div className="text-center py-20 text-[#e3d0b3] text-sm md:text-base">Menyelaraskan energi arena...</div>}
          {!loading && errorMsg && <div className="bg-red-900/50 border border-red-500 text-red-200 p-4 md:p-6 text-center text-sm md:text-base">{errorMsg}</div>}

          {!loading && arenaData && (
            <div className="flex flex-col lg:flex-row gap-4 md:gap-6">
              
              <div className="lg:w-[350px] flex flex-row lg:flex-col justify-between lg:justify-start gap-2 lg:gap-4 shrink-0">
                <div className="flex-1 border border-[#8c7f73] p-3 md:p-6 bg-[#1c222e] text-center">
                  <div className="text-[8px] md:text-[10px] text-[#8c7f73] tracking-widest mb-1 md:mb-2">KAMU</div>
                  <img src={arenaData.license.photoUrl} alt="Kamu" className="w-16 h-16 md:w-24 md:h-24 mx-auto rounded-full border-2 border-[#e3d0b3] object-cover mb-2 md:mb-4" crossOrigin="anonymous" />
                  <h3 className="text-[#e3d0b3] font-bold text-sm md:text-xl">{arenaData.license.name}</h3>
                  <p className="text-[#8c7f73] text-[10px] md:text-xs">{arenaData.license.tier}</p>
                </div>
                
                <div className="hidden lg:block text-center text-[#85200c] font-bold text-2xl italic">VS</div>
                <div className="lg:hidden flex items-center justify-center text-[#85200c] font-bold text-sm italic px-2">VS</div>

                <div className="flex-1 border border-[#8c7f73] p-3 md:p-6 bg-[#1c222e] text-center">
                  <div className="text-[8px] md:text-[10px] text-[#8c7f73] tracking-widest mb-1 md:mb-2">LAWAN</div>
                  <img src={arenaData.opponent.photoUrl} alt="Lawan" className="w-16 h-16 md:w-24 md:h-24 mx-auto rounded-full border-2 border-[#85200c] object-cover mb-2 md:mb-4" crossOrigin="anonymous" />
                  <h3 className="text-[#e3d0b3] font-bold text-sm md:text-xl">{arenaData.opponent.name}</h3>
                  <p className="text-[#8c7f73] text-[10px] md:text-xs">{arenaData.opponent.tier}</p>
                </div>
              </div>

              <div className="flex-1 border border-[#8c7f73] p-4 md:p-6 bg-[#1c222e] flex flex-col justify-between">
                <div>
                  <h3 className="text-[#e3d0b3] font-bold text-base md:text-lg mb-3 md:mb-4 border-b border-[#8c7f73] pb-2">Susun Deck Material</h3>
                  
                  <div className="mb-4">
                    <div className="text-[#8c7f73] text-[10px] md:text-xs mb-2">1. Pilih Combat Style</div>
                    <div className="flex flex-wrap gap-1.5 md:gap-2">
                      {Object.entries(arenaData.license.combatStyle).map(([style, state]) => {
                        if (style === 'combination') return null;
                        const isUnlocked = state === true;
                                                return (
                          <button 
                            key={style} disabled={!isUnlocked} 
                            onClick={() => { 
                              // Cek apakah tier user mengizinkan campuran gaya (Yondan/Godan)
                              const tierIndex = TIER_ORDER.findIndex(t => t.toLowerCase() === (arenaData?.license?.tier || '').toLowerCase());
                              const isCombinationAllowed = tierIndex >= TIER_ORDER.findIndex(t => t.toLowerCase() === 'yondan');

                              // Jika TIDAK boleh kombinasi (Sandan ke bawah), dan user ganti tab gaya, reset pilihan.
                              if (!isCombinationAllowed && selectedStyle !== style) {
                                setSelectedMaterials([]);
                              }
                              
                              setSelectedStyle(style); 
                              setActiveDeckCardIndex(0); 
                            }}
                            className={`px-3 py-1.5 md:px-4 md:py-2 text-[10px] md:text-xs font-bold uppercase tracking-wider border transition-colors ${selectedStyle === style ? 'bg-[#e3d0b3] text-[#1c222e] border-[#e3d0b3]' : isUnlocked ? 'bg-transparent text-[#e3d0b3] border-[#8c7f73] hover:border-[#e3d0b3]' : 'bg-transparent text-[#5a5650] border-[#5a5650] cursor-not-allowed'}`}
                          >
                            {style}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <div className="text-[#8c7f73] text-[10px] md:text-xs mb-2 flex justify-between items-center">
                      <span>2. Pilih Material (Maks: {TIER_DECK_LIMIT[arenaData.license.tier] || 5})</span>
                      
                      <div className="flex items-center gap-3">
                        <span className={`font-bold ${selectedMaterials.length === (TIER_DECK_LIMIT[arenaData.license.tier] || 5) ? 'text-[#4a7c59]' : 'text-[#e3d0b3]'}`}>
                          {selectedMaterials.length} / {TIER_DECK_LIMIT[arenaData.license.tier] || 5} terpilih
                        </span>
                        
                        {/* TOMBOL RESET PILIHAN */}
                        {selectedMaterials.length > 0 && (
                          <button
                            onClick={() => setSelectedMaterials([])}
                            className="text-[9px] md:text-[10px] font-bold text-[#85200c] hover:text-[#e3d0b3] transition-colors uppercase tracking-wider flex items-center gap-1 bg-[#85200c]/10 hover:bg-[#85200c]/30 px-2 py-1 rounded"
                            title="Hapus semua material yang dipilih"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    
                    {!selectedStyle ? (
                      <div className="text-center text-[#8c7f73] py-8 border border-dashed border-[#8c7f73] text-xs md:text-sm flex-1 flex items-center justify-center rounded min-h-[320px]">Pilih style dulu.</div>
                    ) : filteredDeckMaterials.length === 0 ? (
                      <div className="text-center text-[#8c7f73] py-8 border border-dashed border-[#8c7f73] text-xs md:text-sm flex-1 flex items-center justify-center rounded min-h-[320px]">Belum ada material untuk style dan tier ini.</div>
                    ) : (
                      <div 
                        className="relative w-full h-[320px] md:h-[400px] flex justify-center items-center mt-2 touch-pan-y"
                        style={{ perspective: '1200px' }}
                      >
                        
                        <button 
                          onClick={() => { if (activeDeckCardIndex > 0) setActiveDeckCardIndex(activeDeckCardIndex - 1); }}
                          disabled={activeDeckCardIndex === 0}
                          className="absolute left-1 md:left-4 z-50 bg-[#1C2330] border border-[#998776] md:border-2 text-[#e3d0b3] w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xl"
                        >
                          <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                        </button>

                                                {filteredDeckMaterials.map((mat, index) => {
                          const offset = index - activeDeckCardIndex;
                          if (Math.abs(offset) > 2) return null;

                          const isSelected = selectedMaterials.includes(mat.name);
                          const isExclusive = mat.exclusive === true;
                          const hasAccess = isExclusive ? (arenaData.license.materialBuffs && arenaData.license.materialBuffs[mat.name]) : true;
                          
                          // Cek apakah material sedang di-banned
                          const isBanned = mat.banned === true;

                          let translateX = '0%'; let rotateZ = '0deg'; let scale = '1'; let zIndex = '30'; let brightness = 'brightness-100';

                          if (offset === -1) { translateX = '-60%'; rotateZ = '-10deg'; scale = '0.85'; zIndex = '20'; brightness = 'brightness-50'; }
                          else if (offset === -2) { translateX = '-110%'; rotateZ = '-20deg'; scale = '0.7'; zIndex = '10'; brightness = 'brightness-[0.3]'; }
                          else if (offset === 1) { translateX = '60%'; rotateZ = '10deg'; scale = '0.85'; zIndex = '20'; brightness = 'brightness-50'; }
                          else if (offset === 2) { translateX = '110%'; rotateZ = '20deg'; scale = '0.7'; zIndex = '10'; brightness = 'brightness-[0.3]'; }

                          // Format Tag
                          const formatStr = (mat.format || '').toLowerCase();
                          let formatLabel = 'REG';
                          let tagBg = 'transparent';
                          let tagColor = '#e3d0b3';
                          let tagBorder = '1px solid #8c7f73';
                          if (formatStr.includes('off')) { formatLabel = 'OFF'; tagBg = '#85200c'; tagColor = '#e3d0b3'; tagBorder = 'none'; }
                          else if (formatStr.includes('def')) { formatLabel = 'DEF'; tagBg = '#e3d0b3'; tagColor = '#1c222e'; tagBorder = 'none'; }

                          return (
                            <div 
                              key={mat.name} 
                              onClick={() => {
                                // Jangan izinkan klik jika banned atau tidak punya akses
                                if (isBanned || !hasAccess) return; 
                                
                                if (offset !== 0) { 
                                  setActiveDeckCardIndex(index); 
                                }
                              }}
                              style={{ 
                                transform: `translateX(${translateX}) rotateZ(${rotateZ}) scale(${scale})`,
                                zIndex,
                                transition: 'all 0.4s cubic-bezier(0.25, 1, 0.5, 1)'
                              }}
                              className={`absolute inset-0 m-auto w-[200px] md:w-[240px] h-[310px] md:h-[370px] group ${brightness} ${isBanned ? 'cursor-not-allowed' : ''}`}
                            >
                              <div className={`relative w-full h-full flex flex-col p-3 md:p-4 rounded-xl overflow-hidden border-2 md:border-[3px] transition-colors bg-[#12161f] ${isBanned ? 'border-[#3d4350]' : isSelected ? 'border-[#4a7c59] ring-4 ring-[#4a7c59]/30' : 'border-[#8c7f73] group-hover:border-[#e3d0b3]'}`}>
                                
                                {mat.photoUrl && (
                                  <img src={mat.photoUrl} alt="bg" className={`absolute inset-0 w-full h-full object-cover z-0 ${isBanned ? 'opacity-20 grayscale' : 'opacity-10'}`} crossOrigin="anonymous" />
                                )}

                                {/* Overlay Khusus Banned */}
                                {isBanned && (
                                  <div className="absolute inset-0 bg-black/60 z-20 flex flex-col items-center justify-center backdrop-blur-[2px]">
                                    <LockIcon className="w-12 h-12 md:w-16 md:h-16 opacity-50 mb-2" />
                                    <span className="text-[#f0b9a8] font-bold tracking-widest text-xs md:text-sm uppercase bg-[#85200c]/80 px-3 py-1 rounded">Banned</span>
                                  </div>
                                )}
                                
                                {/* Bagian Atas (Nama & Tag) */}
                                <div className="relative z-10 shrink-0 border-b border-[#8c7f73]/50 pb-2 mb-2">
                                  <div className="flex justify-between items-start">
                                    <div className="pr-2">
                                      <h3 className={`font-bold text-base md:text-lg leading-tight line-clamp-2 ${isBanned ? 'text-[#8c7f73]' : 'text-[#e3d0b3]'}`}>{mat.name}</h3>
                                      <div className="text-[#8c7f73] text-[8px] md:text-[9px] uppercase tracking-widest mt-1">
                                        {mat.type} {mat.element ? `• ${mat.element}` : ''}
                                      </div>
                                    </div>
                                    <div className="flex flex-col gap-1 items-end shrink-0">
                                      <div className="px-2 py-0.5 text-[8px] md:text-[9px] font-bold uppercase tracking-wider" style={{ backgroundColor: tagBg, color: tagColor, border: tagBorder }}>{formatLabel}</div>
                                      <span className="text-[#e3d0b3] text-[8px] md:text-[9px] border border-[#e3d0b3] px-1.5 rounded-sm bg-black/50">{mat.tier}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Bagian Statistik */}
                                <div className={`relative z-10 flex-1 overflow-y-auto custom-scrollbar pr-1 pb-1 ${isBanned ? 'opacity-40 pointer-events-none' : ''}`}>
                                  <div className="grid grid-cols-2 gap-1.5 mb-2 md:mb-3">
                                    <div className="bg-[#e3d0b3] text-[#1c222e] text-center rounded-sm py-1">
                                      <div className="text-[7px] font-bold uppercase tracking-wider opacity-70">Energy Cost</div>
                                      <div className="font-bold text-[10px] md:text-xs">{mat.aeCost} AE</div>
                                    </div>
                                    <div className="bg-[#e3d0b3] text-[#1c222e] text-center rounded-sm py-1">
                                      <div className="text-[7px] font-bold uppercase tracking-wider opacity-70">Core Effect</div>
                                      <div className="font-bold text-[10px] md:text-xs leading-tight">
                                        {(() => {
                                          if (mat.coreVp > 0 && mat.coreVp < 1) {
                                            const isHeal = mat.format?.toLowerCase().includes('regen') || mat.name.toLowerCase().includes('megumi') || mat.name.toLowerCase().includes('chiyo');
                                            return `${isHeal ? '+' : '-'}${Math.round(mat.coreVp * 100)}% VP`;
                                          }
                                          if (mat.coreAe > 0 && mat.coreAe < 1) {
                                            const isHeal = mat.format?.toLowerCase().includes('regen');
                                            return `${isHeal ? '+' : '-'}${Math.round(mat.coreAe * 100)}% AE`;
                                          }
                                          if (mat.coreVp > 0) return `${mat.coreVp} VP DMG`;
                                          if (mat.coreAe > 0) return `${mat.coreAe} AE DMG`;
                                          return '-';
                                        })()}
                                      </div>
                                    </div>
                                    <div className="bg-[#e3d0b3] text-[#1c222e] text-center rounded-sm py-1">
                                      <div className="text-[7px] font-bold uppercase tracking-wider opacity-70">Boost Effect</div>
                                      <div className="font-bold text-[10px] md:text-xs leading-tight">{getBoostText(mat.boost || undefined)}</div>
                                    </div>
                                    <div className="bg-[#e3d0b3] text-[#1c222e] text-center rounded-sm py-1">
                                      <div className="text-[7px] font-bold uppercase tracking-wider opacity-70">EXP Gain</div>
                                      <div className="font-bold text-[10px] md:text-xs">{mat.exp}</div>
                                    </div>
                                  </div>
                                </div>

                                {/* Tombol Pilih / Kunci (Bagian Bawah) */}
                                <div className="relative z-30 shrink-0 mt-2 pt-2 border-t border-[#8c7f73]/50">
                                  {isBanned ? (
                                    <div className="w-full bg-[#1c222e] border border-[#3d4350] text-[#8c7f73] font-bold text-[10px] uppercase tracking-widest py-1.5 flex items-center justify-center gap-1.5 rounded cursor-not-allowed">
                                      <LockIcon className="w-3.5 h-3.5 opacity-50" /> Banned
                                    </div>
                                  ) : !hasAccess ? (
                                    <div className="w-full bg-[#85200c]/20 border border-[#85200c] text-[#f0b9a8] font-bold text-[10px] uppercase tracking-widest py-1.5 flex items-center justify-center gap-1.5 rounded">
                                      <LockIcon className="w-3.5 h-3.5" /> Terkunci
                                    </div>
                                  ) : (
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation(); 
                                        toggleMaterial(mat.name);
                                      }}
                                      className={`w-full font-bold text-[10px] uppercase tracking-widest py-1.5 flex items-center justify-center gap-1.5 rounded transition-all
                                        ${isSelected 
                                          ? 'bg-[#4a7c59] text-white shadow-[0_0_10px_rgba(74,124,89,0.5)]' 
                                          : 'bg-[#1c222e] border border-[#8c7f73] text-[#e3d0b3] hover:border-[#e3d0b3] hover:bg-[#e3d0b3] hover:text-[#1c222e]'}`}
                                    >
                                      {isSelected ? (
                                        <><CheckIcon className="w-3.5 h-3.5" /> Terpilih</>
                                      ) : (
                                        'Pilih Material'
                                      )}
                                    </button>
                                  )}
                                </div>

                              </div>
                            </div>
                          )
                        })}

                        <button 
                          onClick={() => { if (activeDeckCardIndex < filteredDeckMaterials.length - 1) setActiveDeckCardIndex(activeDeckCardIndex + 1); }}
                          disabled={activeDeckCardIndex === filteredDeckMaterials.length - 1 || filteredDeckMaterials.length === 0}
                          className="absolute right-1 md:right-4 z-50 bg-[#1C2330] border border-[#998776] md:border-2 text-[#e3d0b3] w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xl"
                        >
                          <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                        </button>

                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 md:pt-4 border-t border-[#8c7f73]">
                  <button 
                    onClick={handleConfirmDeck} 
                    disabled={loading || selectedMaterials.length !== (TIER_DECK_LIMIT[arenaData.license.tier] || 5)} 
                    className="w-full bg-[#e3d0b3] text-[#1c222e] font-bold py-2 md:py-3 text-xs md:text-sm tracking-widest uppercase hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Konfirmasi Deck ({selectedMaterials.length} / {TIER_DECK_LIMIT[arenaData.license.tier] || 5} Kartu)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= 3. LAYAR DUEL ================= */}
      {view === 'duel' && duelData && (
        <div className="w-full h-[100dvh] md:h-[85vh] flex flex-col bg-[#12161f] border border-[#8c7f73] rounded-lg overflow-hidden relative shadow-2xl z-50">
          
          <div className="bg-[#1c222e] p-2 md:p-3 border-b border-[#8c7f73] relative z-20 shadow-md">
            <div className="flex justify-between items-center mb-1 md:mb-2">
              <div className="flex items-center gap-2 md:gap-3">
                <img src={arenaData.opponent.photoUrl} alt="Opponent" className="w-8 h-8 md:w-10 md:h-10 rounded-full border-2 border-[#85200c] object-cover bg-[#12161f]" crossOrigin="anonymous"/>
                <div>
                  <h3 className="text-[#e3d0b3] font-bold text-xs md:text-sm leading-tight">{arenaData.opponent.name}</h3>
                  <span className="text-[#8c7f73] text-[8px] md:text-[9px] uppercase tracking-widest">{arenaData.opponent.tier}</span>
                </div>
              </div>
              
              <div className="flex items-center gap-3 md:gap-4">
                <button onClick={() => setShowMatchData(true)} className="bg-[#12161f] border border-[#e3d0b3] text-[#e3d0b3] px-2 py-1 md:px-3 md:py-1 text-[8px] md:text-[10px] uppercase font-bold tracking-widest hover:bg-[#e3d0b3] hover:text-[#1c222e] transition-colors rounded-sm shadow-sm">
                  Pre-Combat
                </button>
                <div className="w-[1px] h-6 bg-[#8c7f73]/50 hidden md:block"></div>
                <div className="flex gap-2 md:gap-4 text-right">
                  <div>
                    <div className="text-[8px] md:text-[9px] text-[#8c7f73] tracking-wider mb-0.5">VP</div>
                    <div className="text-xs md:text-sm font-bold text-white leading-none">{duelData[arenaData.myRole === 'A' ? 'b' : 'a'].vp}</div>
                  </div>
                  <div>
                    <div className="text-[8px] md:text-[9px] text-[#8c7f73] tracking-wider mb-0.5">AE</div>
                    <div className="text-xs md:text-sm font-bold text-[#e3d0b3] leading-none">{duelData[arenaData.myRole === 'A' ? 'b' : 'a'].ae}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-1 md:gap-2 w-full">
              <div className="flex-1 bg-[#12161f] h-1 md:h-1.5 border border-[#8c7f73]">
                <div className="h-full bg-gradient-to-r from-[#85200c] to-red-500 transition-all duration-500" style={{ width: `${(duelData[arenaData.myRole === 'A' ? 'b' : 'a'].vp / arenaData.opponent.vp) * 100}%` }}></div>
              </div>
              <div className="flex-1 bg-[#12161f] h-1 md:h-1.5 border border-[#8c7f73]">
                <div className="h-full bg-gradient-to-r from-[#8c7f73] to-[#e3d0b3] transition-all duration-500" style={{ width: `${(duelData[arenaData.myRole === 'A' ? 'b' : 'a'].ae / arenaData.opponent.ae) * 100}%` }}></div>
              </div>
            </div>

            <div className="flex gap-1 mt-1 md:mt-2 overflow-x-auto custom-scrollbar pb-1">
              {(duelData[arenaData.myRole === 'A' ? 'b' : 'a'].deck || []).map((matName, i) => (
                <div key={i} className="text-[6px] md:text-[8px] bg-[#12161f] border border-[#5a5650] text-[#8c7f73] px-1 py-0.5 whitespace-nowrap rounded">
                  {matName}
                </div>
              ))}
            </div>
          </div>

          <div ref={logContainerRef} className="flex-1 overflow-y-auto p-2 md:p-4 flex flex-col gap-3 md:gap-5 custom-scrollbar bg-[#12161f]">
            {mergedLog.length > 0 ? (
              mergedLog.map((entry, idx) => {
                const isMe = entry.actor === arenaData.myRole;
                const actorName = isMe ? arenaData.license.name : arenaData.opponent.name;
                
                if (entry.isOptimistic) {
                  return (
                    <div key={`opt-${idx}`} className={`flex flex-col w-full max-w-[850px] ${isMe ? 'self-end items-end' : 'self-start items-start'}`}>
                      <div className={`text-xs md:text-sm mb-1 md:mb-2 px-3 py-2 rounded bg-black/20 ${isMe ? 'border-r-2 border-[#e3d0b3]' : 'border-l-2 border-[#85200c]'} flex items-center gap-2 md:gap-3`}>
                        <span className={`font-bold ${isMe ? 'text-[#e3d0b3]' : 'text-[#f0b9a8]'}`}>{actorName}</span>
                        <span className="text-[#998776] italic text-[10px] md:text-sm">{entry.note}</span>
                        <div className="flex gap-1 ml-1">
                          <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#e3d0b3] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#e3d0b3] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#e3d0b3] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                      </div>
                    </div>
                  )
                }

                const copyText = generateCombatFormat(entry);
                const isFainted = entry.format === 'fainted' || (entry.vpAfter !== undefined && entry.vpAfter <= 0 && entry.dmgVp > 0) || (entry.note && entry.note.includes('PINGSAN'));
                const isSkipTurn = entry.material === '-' || !entry.material;

                let displayNote = entry.note || `menggunakan ${entry.material}.`;
                if (entry.comboFirst) displayNote = `${entry.comboFirst.note}, lalu ${entry.note}`;
                if (entry.echoFirst) displayNote = `${entry.echoFirst.note}, lalu ${displayNote}`;
                if (isFainted) displayNote = "FAINTED: VP telah habis, tidak bisa melanjutkan duel";
                else if (isSkipTurn) displayNote = entry.note && entry.note.toLowerCase().includes('stun') ? "[ SKIP TURN: Tidak dapat melakukan aksi karena terkena efek Stun ]" : "[ SKIP TURN: AE tidak mencukupi untuk melakukan aksi ]";

                return (
                  <div key={idx} className={`flex flex-col w-full max-w-[850px] ${isMe ? 'self-end items-end' : 'self-start items-start'}`}>
                    <div className={`text-[10px] md:text-sm mb-1 md:mb-2 px-2 py-1 md:py-1.5 rounded bg-black/20 border-l-2 ${isMe ? 'text-right text-[#e3d0b3] border-[#e3d0b3]' : 'text-left text-[#f0b9a8] border-[#85200c]'}`}>
                      <span className="font-bold">{actorName}</span> {displayNote}
                    </div>
                    
                    <div className={`relative w-full border ${isMe ? 'border-[#e3d0b3]/50 bg-[#1c222e]' : 'border-[#85200c]/50 bg-[#1a1414]'} rounded p-2 md:p-3 font-mono text-[9px] md:text-[11px] leading-relaxed`}>
                      {isMe && (
                        <button onClick={() => handleCopy(copyText, idx)} className="absolute top-1 right-1 md:top-2 md:right-2 bg-[#12161f] border border-[#8c7f73] text-[#8c7f73] hover:text-[#e3d0b3] hover:border-[#e3d0b3] px-1.5 py-0.5 md:px-2 md:py-1 rounded text-[8px] md:text-[9px] font-sans font-bold uppercase transition-colors">
                          {copiedId === idx ? 'Tersalin ✓' : 'Copy Format'}
                        </button>
                      )}
                      <div className="text-[#8c7f73] mb-0.5 md:mb-1">TURN {entry.turn} <span className="text-[#e3d0b3] font-bold ml-1 md:ml-2">{actorName}</span></div>
                      
                      {(entry.comboFirst || entry.echoFirst) && !isFainted ? (
                        <div className="whitespace-pre-line text-white/80">{copyText.replace(/^TURN \d+\n\n/, '')}</div>
                      ) : isFainted || isSkipTurn ? (
                        <>
                          <div className="text-white/70">{entry.aeBefore}AE / {entry.vpBefore}VP</div>
                          <div className="my-1 md:my-1.5 py-1 border-y border-dashed border-[#8c7f73]/30">
                            <div className={isFainted ? "text-[#85200c] font-bold text-[10px] md:text-xs" : "text-[#f0b9a8] font-bold text-[10px] md:text-xs"}>
                              {isFainted ? "FAINTED: VP telah habis, tidak bisa melanjutkan duel" : displayNote}
                            </div>
                          </div>
                          <div className="text-white/70">{entry.aeAfter}AE / {entry.vpAfter}VP</div>
                        </>
                      ) : (
                        <>
                          <div className="text-white/70">{entry.aeBefore}AE / {entry.vpBefore}VP</div>
                          <div className="my-1 md:my-1.5 py-1 border-y border-dashed border-[#8c7f73]/30">
                            <div>[ <span className="text-[#e3d0b3] font-bold">{entry.format ? entry.format.substring(0,3).toUpperCase() : '???'}</span> ] <span className="text-white font-bold">{entry.material}</span></div>
                            <div className="text-[#f0b9a8] mt-0.5 md:mt-1">TOTAL DMG: {entry.dmgAe || 0}AE & {entry.dmgVp || 0}VP</div>
                          </div>
                          <div className="text-white/70">{entry.aeAfter}AE / {entry.vpAfter}VP</div>
                        </>
                      )}
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="text-center text-[#8c7f73] m-auto italic flex flex-col items-center gap-4 text-xs md:text-sm">
                <svg className="w-6 h-6 md:w-8 md:h-8 animate-spin text-[#8c7f73]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Menyelaraskan energi pertarungan...
              </div>
            )}
          </div>

          {stunnedNow && myState?.uses?.stunSkipAllowed && (
            <button onClick={handleSkipStun} disabled={isProcessingMove}
              className="mx-3 mb-5 py-2 bg-[#85200c] text-white text-xs font-bold uppercase tracking-widest disabled:opacity-50">
              Lewati Turn (Stun)
            </button>
          )}

          <div className="bg-[#1c222e] border-t-2 border-[#e3d0b3] relative flex h-[180px] md:h-[180px] items-end">
            <div className={`absolute -top-3 md:-top-4 left-1/2 -translate-x-1/2 px-4 md:px-8 py-0.5 md:py-1 rounded-full border font-bold text-[8px] md:text-[10px] tracking-[0.2em] uppercase shadow-lg z-30 ${duelData.currentTurn === arenaData.myRole ? 'bg-[#e3d0b3] text-[#1c222e] border-white animate-pulse' : 'bg-[#12161f] text-[#85200c] border-[#85200c]'}`}>
                {duelData.currentTurn === arenaData.myRole ? 'GILIRANMU' : 'MENUNGGU LAWAN...'}
            </div>

            <div className="w-[120px] md:w-[220px] shrink-0 border-r border-[#8c7f73] p-2 flex flex-col h-full bg-[#12161f] z-10">
               
               {/* Profil User (Atas) - Lebih Rapat */}
               <div className="flex items-center gap-1.5 border-b border-[#8c7f73]/50 pb-1.5 mb-2">
                  <img src={arenaData.license.photoUrl} alt="Me" className="w-6 h-6 md:w-8 md:h-8 rounded-full border border-[#e3d0b3] object-cover bg-[#1c222e] shrink-0" crossOrigin="anonymous"/>
                  <div className="overflow-hidden flex flex-col justify-center">
                    <h3 className="text-[#e3d0b3] font-bold text-[8px] md:text-[10px] leading-none truncate mb-0.5">{arenaData.license.name}</h3>
                    <span className="text-[#8c7f73] text-[6px] md:text-[7px] uppercase tracking-widest leading-none">{arenaData.license.tier}</span>
                  </div>
               </div>

               {/* PANEL STATISTIK KARTU AKTIF (2 KOLOM) */}
               {activeDuelMat ? (
                 <div className="flex-1 flex flex-col space-y-1.5 overflow-y-auto custom-scrollbar pr-1 pb-1">
                   
                   {/* Baris 1: AE & Damage bersebelahan */}
                   <div className="grid grid-cols-2 gap-1.5">
                     <div className="bg-[#1c222e] border border-[#8c7f73] rounded p-1 text-center flex flex-col justify-center">
                       <div className="text-[6px] text-[#8c7f73] uppercase tracking-wider mb-0.5">AE</div>
                       <div className="text-[#e3d0b3] font-bold text-[10px] leading-none">{activeDuelMat.aeCost}</div>
                     </div>
                     <div className="bg-[#1c222e] border border-[#8c7f73] rounded p-1 text-center flex flex-col justify-center">
                       <div className="text-[6px] text-[#8c7f73] uppercase tracking-wider mb-0.5">DMG</div>
                       <div className="text-[#f0b9a8] font-bold text-[9px] leading-none">
                         {(() => {
                           if (activeDuelMat.coreVp > 0 && activeDuelMat.coreVp < 1) {
                             const isHeal = activeDuelMat.format?.toLowerCase().includes('regen') || activeDuelMat.name.toLowerCase().includes('megumi');
                             return `${isHeal ? '+' : '-'}${Math.round(activeDuelMat.coreVp * 100)}%`;
                           }
                           if (activeDuelMat.coreVp > 0) return `${activeDuelMat.coreVp} VP`;
                           return '-';
                         })()}
                       </div>
                     </div>
                   </div>

                   {/* Baris 2: Boost Effect (Padding Tipis) */}
                   <div className="bg-[#1c222e] border border-[#8c7f73] rounded px-1.5 py-1 w-full">
                     <div className="text-[6px] text-[#8c7f73] uppercase tracking-wider mb-0.5 text-center border-b border-[#8c7f73]/30 pb-0.5">Boost</div>
                     <div className="text-[#cfc1a6] text-[7px] leading-tight flex flex-col gap-0.5">
                       {activeDuelMat.boost?.echo > 0 && <div className="flex justify-between"><span>Echo</span><span className="text-[#e3d0b3]">{activeDuelMat.boost.echo}x</span></div>}
                       {activeDuelMat.boost?.stun > 0 && <div className="flex justify-between"><span>Stun</span><span className="text-[#e3d0b3]">{activeDuelMat.boost.stun}x</span></div>}
                       {activeDuelMat.boost?.stunResist > 0 && <div className="flex justify-between"><span>Resist</span><span className="text-[#e3d0b3]">{activeDuelMat.boost.stunResist}x</span></div>}
                       {activeDuelMat.boost?.energyDisrupt > 0 && <div className="flex justify-between"><span>Disrupt</span><span className="text-[#e3d0b3]">-{Math.round(activeDuelMat.boost.energyDisrupt * 100)}%</span></div>}
                       {activeDuelMat.boost?.turnbackAtk > 0 && <div className="flex justify-between"><span>Turnback</span><span className="text-[#e3d0b3]">{activeDuelMat.boost.turnbackAtk}x</span></div>}
                       {activeDuelMat.boost?.counterstrike && <div className="text-[#e3d0b3] text-center">Counter</div>}
                       {activeDuelMat.boost?.rechargeBurst && <div className="text-[#e3d0b3] text-center">Recharge</div>}
                       {(!activeDuelMat.boost || Object.values(activeDuelMat.boost).every(v => !v)) && <div className="text-center opacity-50">-</div>}
                     </div>
                   </div>
                 </div>
               ) : (
                 <div className="flex-1 flex items-center justify-center text-[#8c7f73] text-[7px] text-center italic">Pilih kartu</div>
               )}

               {/* Statistik VP/AE (Bawah) */}
               <div className="space-y-1 mt-auto border-t border-[#8c7f73]/50 pt-2 shrink-0">
                 <div>
                    <div className="flex justify-between text-[6px] text-[#8c7f73]"><span>VP</span><span className="font-bold text-white">{duelData[arenaData.myRole === 'A' ? 'a' : 'b'].vp}</span></div>
                    <div className="bg-[#1c222e] h-1 border border-[#8c7f73]"><div className="h-full bg-[#85200c]" style={{ width: `${(duelData[arenaData.myRole === 'A' ? 'a' : 'b'].vp / arenaData.license.vp) * 100}%` }}></div></div>
                 </div>
                 <div>
                    <div className="flex justify-between text-[6px] text-[#8c7f73]"><span>AE</span><span className="font-bold text-[#e3d0b3]">{duelData[arenaData.myRole === 'A' ? 'a' : 'b'].ae}</span></div>
                    <div className="bg-[#1c222e] h-1 border border-[#8c7f73]"><div className="h-full bg-[#e3d0b3]" style={{ width: `${(duelData[arenaData.myRole === 'A' ? 'a' : 'b'].ae / arenaData.license.ae) * 100}%` }}></div></div>
                 </div>
               </div>
            </div>

            <div className="flex-1 flex flex-col relative h-full z-10 bg-[#1c222e] overflow-hidden">
               
               <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[8px] text-[#8c7f73] uppercase tracking-widest z-20 pointer-events-none">
                 Deck ({myDeckNames.length > 0 ? activeDuelCardIndex + 1 : 0}/{myDeckNames.length})
               </div>

               <div 
                 className="flex-1 relative flex justify-center items-center mt-2"
                 style={{ perspective: '1000px' }}
               >
                 <button 
                   onClick={() => { if (activeDuelCardIndex > 0) setActiveDuelCardIndex(activeDuelCardIndex - 1); }}
                   disabled={activeDuelCardIndex === 0}
                   className="absolute left-1 md:left-2 z-50 bg-[#1C2330] border border-[#998776] text-[#e3d0b3] w-6 h-6 md:w-8 md:h-8 flex items-center justify-center rounded-full hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xl"
                 >
                   <svg className="w-3 h-3 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                 </button>

                 {myDeckNames.map((matName, index) => {
                   const mat = materialsList.find(m => m.name === matName);
                   if (!mat) return null;

                   const offset = index - activeDuelCardIndex;
                   if (Math.abs(offset) > 2) return null;
                   
                   const isMyTurn = duelData.currentTurn === arenaData.myRole;
                   const myStats = duelData[arenaData.myRole === 'A' ? 'a' : 'b'];
                   const canAfford = myStats.ae >= mat.aeCost;
                   
                   const isRegen = mat.format.toLowerCase().includes('regen');
                   const regenTotalUsed = (myStats.uses && myStats.uses.regenTotal) || 0;
                   const isRegenLimitReached = isRegen && regenTotalUsed >= 2;

                   const locked = (stunnedNow && !(mat.boost?.stunResist > 0)) ||
                     (comboOpen && !mat.format.toLowerCase().includes('off'))
                   const isDisabled = !isMyTurn || !canAfford || isProcessingMove || isRegenLimitReached || locked;
                   
                   let borderClr = 'border-[#8c7f73]';
                   if (mat.format.toLowerCase().includes('off')) borderClr = 'border-[#85200c]';
                   if (mat.format.toLowerCase().includes('def')) borderClr = 'border-[#e3d0b3]';
                   if (isRegen) borderClr = 'border-[#4a7c59]';

                   let translateX = '0%'; let rotateZ = '0deg'; let scale = '1'; let zIndex = '30'; let brightness = 'brightness-100';
                   if (offset === -1) { translateX = '-70%'; rotateZ = '-10deg'; scale = '0.85'; zIndex = '20'; brightness = 'brightness-50'; }
                   else if (offset === -2) { translateX = '-120%'; rotateZ = '-20deg'; scale = '0.7'; zIndex = '10'; brightness = 'brightness-[0.3]'; }
                   else if (offset === 1) { translateX = '70%'; rotateZ = '10deg'; scale = '0.85'; zIndex = '20'; brightness = 'brightness-50'; }
                   else if (offset === 2) { translateX = '120%'; rotateZ = '20deg'; scale = '0.7'; zIndex = '10'; brightness = 'brightness-[0.3]'; }

                   return (
                     <div 
                       key={index} 
                       onClick={() => {
                         if (offset !== 0) {
                           setActiveDuelCardIndex(index);
                         } else if (!isDisabled) {
                           setConfirmModal({ isOpen: true, materialName: mat.name, material: mat });
                         }
                       }} 
                       style={{ 
                         transform: `translateX(${translateX}) rotateZ(${rotateZ}) scale(${scale})`,
                         zIndex,
                         transition: 'all 0.4s cubic-bezier(0.25, 1, 0.5, 1)'
                       }}
                       className={`absolute inset-0 m-auto w-[90px] md:w-[110px] h-[130px] md:h-[150px] flex flex-col rounded-md border-2 overflow-hidden ${borderClr} bg-[#12161f] ${isDisabled ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:shadow-[0_10px_20px_rgba(0,0,0,0.6)] cursor-pointer shadow-xl'} ${brightness}`}
                     >
                       {isProcessingMove && !isDisabled && offset === 0 && (
                         <div className="absolute inset-0 bg-black/60 z-30 flex items-center justify-center">
                           <div className="w-4 h-4 md:w-6 md:h-6 border-2 border-[#e3d0b3] border-t-transparent rounded-full animate-spin"></div>
                         </div>
                       )}

                       <div className="absolute top-1 left-1 w-5 h-5 md:w-6 md:h-6 rounded-full bg-[#1c222e] border border-[#8c7f73] flex items-center justify-center text-white font-bold text-[9px] md:text-[11px] z-20">{mat.aeCost}</div>
                       
                                              {/* Format Tag disingkat (Pojok Kanan Atas) */}
                       <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded text-[7px] md:text-[8px] font-bold uppercase z-20 bg-black/60 border border-[#8c7f73]">
                         <span className={mat.format.toLowerCase().includes('off') ? 'text-[#f0b9a8]' : mat.format.toLowerCase().includes('def') ? 'text-[#e3d0b3]' : 'text-[#4a7c59]'}>
                           {mat.format.substring(0, 3)}
                         </span>
                       </div>
                       
                       {/* Circle AE Cost (Pojok Kiri Atas) */}
                       <div className="absolute top-1 left-1 w-5 h-5 md:w-6 md:h-6 rounded-full bg-[#1c222e] border border-[#8c7f73] flex items-center justify-center text-white font-bold text-[9px] md:text-[11px] z-20">
                         {mat.aeCost}
                       </div>

                       {/* Area Konten Kartu */}
                       <div className="relative z-10 p-2 pt-7 flex flex-col h-full justify-between text-center">
                         
                         {/* Nama Material */}
                         <div className="text-[#e3d0b3] font-bold text-[10px] md:text-[13px] leading-tight flex-1 flex items-center justify-center line-clamp-3">
                           {mat.name}
                         </div>

                         {/* Footer Kartu (Hanya EXP, Tier Dihapus) */}
                         <div className="border-t border-white/10 pt-1 w-full flex justify-center items-center">
                           <div className="text-[8px] md:text-[9px] text-[#8c7f73]">
                             EXP: <span className="text-[#e3d0b3] font-bold">{mat.exp}</span>
                           </div>
                         </div>
                       </div>
                     </div>
                   )
                 })}

                 <button 
                   onClick={() => { if (activeDuelCardIndex < myDeckNames.length - 1) setActiveDuelCardIndex(activeDuelCardIndex + 1); }}
                   disabled={activeDuelCardIndex === myDeckNames.length - 1 || myDeckNames.length === 0}
                   className="absolute right-1 md:right-2 z-50 bg-[#1C2330] border border-[#998776] text-[#e3d0b3] w-6 h-6 md:w-8 md:h-8 flex items-center justify-center rounded-full hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xl"
                 >
                   <svg className="w-3 h-3 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                 </button>
               </div>
            </div>
          </div>
        </div>
      )}

      {view === 'result' && !duelData?.resultDetail && (
        <div className="text-center text-[#e3d0b3] py-20 text-sm">
          <p className="mb-4">Memuat hasil duel...</p>
          <button
            onClick={() => { setView('select'); setArenaData(null); setDuelData(null) }}
            className="border border-[#8c7f73] px-4 py-2 text-xs font-bold uppercase"
          >
            Kembali
          </button>
        </div>
      )}

      {/* ================= 4. HASIL AKHIR DUEL (POINT CALCULATION) ================= */}
      {view === 'result' && duelData && arenaData && duelData.resultDetail && (
        <div className="w-full flex flex-col items-center">
          
          <style>{`
            @keyframes winnerGlow { 0%, 100% { box-shadow: 0 0 15px 2px rgba(227, 208, 179, 0.4), inset 0 0 10px rgba(227, 208, 179, 0.2); border-color: #e3d0b3; } 50% { box-shadow: 0 0 30px 8px rgba(227, 208, 179, 0.8), inset 0 0 20px rgba(227, 208, 179, 0.5); border-color: #ffffff; } }
            @keyframes textShine { 0% { text-shadow: 0 0 5px rgba(227, 208, 179, 0.5); } 50% { text-shadow: 0 0 15px rgba(227, 208, 179, 1), 0 0 25px rgba(227, 208, 179, 0.8); } 100% { text-shadow: 0 0 5px rgba(227, 208, 179, 0.5); } }
            .winner-glow { animation: winnerGlow 2s ease-in-out infinite; }
            .winner-text { animation: textShine 2s ease-in-out infinite; color: #ffffff !important; }
          `}</style>

          <div className="w-full flex justify-center overflow-x-auto custom-scrollbar pb-4 mt-2 md:mt-6">
            <div className="relative w-[1250px] h-[300px] min-[390px]:h-[350px] sm:h-[600px] md:h-auto flex justify-center md:block">
              
              <div id="result-scale-wrapper" className="origin-top scale-[0.25] min-[390px]:scale-[0.3] sm:scale-[0.45] md:scale-100 shrink-0">
                <div ref={resultRef} className="relative w-[1250px] bg-[#1c222e] p-8 md:p-12 flex justify-center overflow-hidden">
                  
                  <div className="relative w-full bg-[#1c222e] border-[4px] border-[#e3d0b3] px-10 py-16 font-sans shadow-2xl">
                    
                    <div className="absolute top-0 left-0 w-24 h-12 border-r-[4px] border-b-[4px] border-[#1c222e] z-0 bg-[#e3d0b3] pointer-events-none"></div>
                    <div className="absolute top-0 right-0 w-12 h-24 border-l-[4px] border-b-[4px] border-[#1c222e] z-0 bg-[#e3d0b3] pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-12 h-24 border-r-[4px] border-t-[4px] border-[#1c222e] z-0 bg-[#e3d0b3] pointer-events-none"></div>
                    <div className="absolute bottom-0 right-0 w-24 h-12 border-l-[4px] border-t-[4px] border-[#1c222e] z-0 bg-[#e3d0b3] pointer-events-none"></div>

                    <h1 className="text-4xl font-bold text-center tracking-wider text-[#e3d0b3] -mt-1 mb-2">
                      Duel selesai — {duelData.winner === 'draw' ? 'SERI' : (duelData.winner === arenaData.myRole ? `${arenaData.license.name} MENANG!` : `${arenaData.opponent.name} MENANG!`)}
                    </h1>
                    
                    <div className="text-center text-[#cfc1a6] text-sm mb-10 pb-6 border-b border-[#8c7f73] border-dashed">
                      {duelData.resultDetail.reasonText}
                    </div>

                    <div className="flex justify-center items-center gap-10 md:gap-20 px-4 mb-8">
                      
                      <div className={`flex flex-col items-center w-[40%] max-w-[300px] transition-all duration-500 ${duelData.winner !== 'draw' && duelData.winner !== 'A' ? 'opacity-60 grayscale-[30%]' : 'opacity-100'}`}>
                        <div className="relative mb-4">
                          {duelData.winner !== 'draw' && (
                            <div className={`absolute top-2 -right-8 z-20 px-6 py-1 transform rotate-45 shadow-md text-xs font-bold tracking-widest ${duelData.winner === 'A' ? 'bg-[#e3d0b3] text-[#1c222e]' : 'bg-[#85200c] text-white'}`}>
                              {duelData.winner === 'A' ? 'MENANG' : 'KALAH'}
                            </div>
                          )}
                          <div className={`w-32 h-32 rounded-full border-4 p-1 relative z-10 bg-[#1c222e] overflow-hidden ${duelData.winner === 'A' ? 'border-[#e3d0b3] winner-glow' : duelData.winner === 'draw' ? 'border-[#8c7f73]' : 'border-[#85200c] shadow-[0_0_15px_rgba(133,32,12,0.4)]'}`}>
                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-[#8c7f73]"><defs><pattern id="meander-res-a" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5 h5 v-5 h5 v10 h-5 v-5 h-5 z" fill="none" stroke="currentColor" strokeWidth="1.5" /></pattern></defs><circle cx="50" cy="50" r="46" fill="url(#meander-res-a)" stroke="currentColor" strokeWidth="3" /></svg>
                            <img src={(arenaData.myRole === 'A' ? arenaData.license.photoUrl : arenaData.opponent.photoUrl) || BAKEMONO_IMG} alt="A" className="relative z-10 w-full h-full rounded-full object-cover bg-[#12161f]" crossOrigin="anonymous" />
                            {duelData.winner !== 'draw' && duelData.winner !== 'A' && (<div className="absolute inset-0 bg-[#85200c]/30 mix-blend-multiply z-20 pointer-events-none"></div>)}
                          </div>
                        </div>
                        <div className={`text-xl font-bold mb-1 text-center ${duelData.winner === 'A' ? 'text-[#e3d0b3] winner-text' : duelData.winner === 'draw' ? 'text-[#e3d0b3]' : 'text-[#f0b9a8]'}`}>{duelData.a.name}</div>
                        <div className="text-xs text-[#8c7f73] tracking-widest mb-4 text-center">ID: {duelData.a.id}</div>
                        
                        <div className="w-full px-4">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] text-[#8c7f73] w-6">VP</span>
                            <div className="flex-1 h-2.5 bg-[#12161f] border border-[#8c7f73]"><div className="h-full bg-[#e3d0b3]" style={{ width: `${(duelData.a.vp / (arenaData.myRole === 'A' ? arenaData.license.vp : arenaData.opponent.vp)) * 100}%` }}></div></div>
                            <span className="text-xs font-bold text-white w-6 text-right">{duelData.a.vp}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#8c7f73] w-6">AE</span>
                            <div className="flex-1 h-2.5 bg-[#12161f] border border-[#8c7f73]"><div className="h-full bg-[#85200c]" style={{ width: `${(duelData.a.ae / (arenaData.myRole === 'A' ? arenaData.license.ae : arenaData.opponent.ae)) * 100}%` }}></div></div>
                            <span className="text-xs font-bold text-white w-6 text-right">{duelData.a.ae}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-4xl font-bold text-[#85200c] italic text-center px-4 shrink-0">VS</div>

                      <div className={`flex flex-col items-center w-[40%] max-w-[300px] transition-all duration-500 ${duelData.winner !== 'draw' && duelData.winner !== 'B' ? 'opacity-60 grayscale-[30%]' : 'opacity-100'}`}>
                        <div className="relative mb-4">
                          {duelData.winner !== 'draw' && (
                            <div className={`absolute top-2 -right-8 z-20 px-8 py-1 transform rotate-45 shadow-md text-xs font-bold tracking-widest ${duelData.winner === 'B' ? 'bg-[#e3d0b3] text-[#1c222e]' : 'bg-[#85200c] text-white'}`}>
                              {duelData.winner === 'B' ? 'MENANG' : 'KALAH'}
                            </div>
                          )}
                          <div className={`w-32 h-32 rounded-full border-4 p-1 relative z-10 bg-[#1c222e] overflow-hidden ${duelData.winner === 'B' ? 'border-[#e3d0b3] winner-glow' : duelData.winner === 'draw' ? 'border-[#8c7f73]' : 'border-[#85200c] shadow-[0_0_15px_rgba(133,32,12,0.4)]'}`}>
                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-[#8c7f73]"><defs><pattern id="meander-res-b" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5 h5 v-5 h5 v10 h-5 v-5 h-5 z" fill="none" stroke="currentColor" strokeWidth="1.5" /></pattern></defs><circle cx="50" cy="50" r="46" fill="url(#meander-res-b)" stroke="currentColor" strokeWidth="3" /></svg>
                            <img src={(arenaData.myRole === 'B' ? arenaData.license.photoUrl : arenaData.opponent.photoUrl) || BAKEMONO_IMG} alt="B" className="relative z-10 w-full h-full rounded-full object-cover bg-[#12161f]" crossOrigin="anonymous" />
                            {duelData.winner !== 'draw' && duelData.winner !== 'B' && (<div className="absolute inset-0 bg-[#85200c]/30 mix-blend-multiply z-20 pointer-events-none"></div>)}
                          </div>
                        </div>
                        <div className={`text-xl font-bold mb-1 text-center ${duelData.winner === 'B' ? 'text-[#e3d0b3] winner-text' : duelData.winner === 'draw' ? 'text-[#e3d0b3]' : 'text-[#f0b9a8]'}`}>{duelData.b.name}</div>
                        <div className="text-xs text-[#8c7f73] tracking-widest mb-4 text-center">ID: {duelData.b.id}</div>
                        
                        <div className="w-full px-4">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] text-[#8c7f73] w-6">VP</span>
                            <div className="flex-1 h-2.5 bg-[#12161f] border border-[#8c7f73]"><div className="h-full bg-[#e3d0b3]" style={{ width: `${(duelData.b.vp / (arenaData.myRole === 'B' ? arenaData.license.vp : arenaData.opponent.vp)) * 100}%` }}></div></div>
                            <span className="text-xs font-bold text-white w-6 text-right">{duelData.b.vp}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#8c7f73] w-6">AE</span>
                            <div className="flex-1 h-2.5 bg-[#12161f] border border-[#8c7f73]"><div className="h-full bg-[#85200c]" style={{ width: `${(duelData.b.ae / (arenaData.myRole === 'B' ? arenaData.license.ae : arenaData.opponent.ae)) * 100}%` }}></div></div>
                            <span className="text-xs font-bold text-white w-6 text-right">{duelData.b.ae}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between gap-20 md:gap-25 px-15 mt-8 font-mono">
                      <div className="flex-1 border border-[#8c7f73] bg-[#12161f] p-5 relative flex flex-col">
                        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#e3d0b3]"></div>
                        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#e3d0b3]"></div>
                        <div className="text-center text-sm text-[#cfc1a6] mb-3">
                          (EXP Material Unik {duelData.resultDetail.a.totalMaterialExp} + Turn {duelData.resultDetail.a.turnCount}) ÷ Divisor {duelData.resultDetail.a.divisor} = <span className="text-[#e3d0b3] font-bold">{duelData.resultDetail.a.finalExp} EXP</span>
                        </div>
                        <div className="text-center text-[13px] text-[#8c7f73] tracking-widest uppercase mb-3">EXP</div>
                        <div className="space-y-1 mb-4 flex-1">
                          {(duelData.resultDetail.a.materials || []).map((m, idx) => (
                            <div key={idx} className="flex justify-between text-sm text-[#cfc1a6] border-b border-[#8c7f73]/30 pb-1"><span>{m.name}</span><span>+{m.exp} EXP</span></div>
                          ))}
                          {duelData.resultDetail.a.materials.length === 0 && <div className="text-center text-[#8c7f73] text-sm">Tidak ada material</div>}
                        </div>
                        <div className="flex justify-between text-sm font-bold text-[#e3d0b3] border-t border-[#8c7f73] pt-3 mt-auto">
                          <span>EXP +{duelData.resultDetail.a.finalExp}</span><span>CP +{duelData.resultDetail.a.finalCp}</span><span>GT +{duelData.resultDetail.a.gt}</span>
                        </div>
                      </div>

                      <div className="flex-1 border border-[#8c7f73] bg-[#12161f] p-5 relative flex flex-col">
                        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#e3d0b3]"></div>
                        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#e3d0b3]"></div>
                        <div className="text-center text-sm text-[#cfc1a6] mb-3">
                          (EXP Material Unik {duelData.resultDetail.b.totalMaterialExp} + Turn {duelData.resultDetail.b.turnCount}) ÷ Divisor {duelData.resultDetail.b.divisor} = <span className="text-[#e3d0b3] font-bold">{duelData.resultDetail.b.finalExp} EXP</span>
                        </div>
                        <div className="text-center text-[13px] text-[#8c7f73] tracking-widest uppercase mb-3">EXP</div>
                        <div className="space-y-1 mb-4 flex-1">
                          {(duelData.resultDetail.b.materials || []).map((m, idx) => (
                            <div key={idx} className="flex justify-between text-sm text-[#cfc1a6] border-b border-[#8c7f73]/30 pb-1"><span>{m.name}</span><span>+{m.exp} EXP</span></div>
                          ))}
                          {duelData.resultDetail.b.materials.length === 0 && <div className="text-center text-[#8c7f73] text-sm">Tidak ada material</div>}
                        </div>
                        <div className="flex justify-between text-sm font-bold text-[#e3d0b3] border-t border-[#8c7f73] pt-3 mt-auto">
                          <span>EXP +{duelData.resultDetail.b.finalExp}</span><span>CP +{duelData.resultDetail.b.finalCp}</span><span>GT +{duelData.resultDetail.b.gt}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-center text-[13px] text-[#8c7f73] tracking-widest uppercase mt-10 border-t border-[#8c7f73] border-dashed pt-4">
                      DUEL SELESAI: {new Date(duelData.updatedAt || Date.now()).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} {new Date(duelData.updatedAt || Date.now()).toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'})} WIB
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 md:gap-4 mt-2 md:mt-6 mb-10 w-full max-w-[1250px]">
            <button onClick={downloadResultImage} disabled={isDownloadingResult} className="bg-[#1C2330] border border-[#e3d0b3] md:border-2 text-[#e3d0b3] px-4 py-2 md:px-6 md:py-2.5 text-[10px] md:text-xs font-bold tracking-widest uppercase hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all shadow-lg flex items-center gap-2">
              <svg className="w-3 h-3 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
              {isDownloadingResult ? 'MENYIMPAN...' : 'SIMPAN HASIL'}
            </button>

            {canContinueDuel ? (
              <button onClick={() => handleFinalizeDuel('arena')} className="bg-[#e3d0b3] text-[#1c222e] px-4 py-2 md:px-6 md:py-2.5 text-[10px] md:text-xs font-bold tracking-widest uppercase hover:bg-white transition-all shadow-lg">LANJUT DUEL</button>
            ) : (
              <button disabled className="bg-[#e3d0b3]/50 text-[#1c222e]/50 px-4 py-2 md:px-6 md:py-2.5 text-[10px] md:text-xs font-bold tracking-widest uppercase cursor-not-allowed border border-transparent">BATAS HARIAN TERCAPAI</button>
            )}

            <button onClick={() => handleFinalizeDuel('dashboard')} className="bg-[#85200c] border border-[#85200c] md:border-2 text-white px-4 py-2 md:px-6 md:py-2.5 text-[10px] md:text-xs font-bold tracking-widest uppercase hover:bg-red-800 transition-all shadow-lg">SELESAIKAN DUEL</button>
          </div>

        </div>
      )}

      {/* ================= MODAL KONFIRMASI PAKAI MATERIAL ================= */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#1c222e] border-2 border-[#8c7f73] p-6 md:p-8 max-w-md w-full shadow-2xl relative">
            
            <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#e3d0b3]"></div>
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#e3d0b3]"></div>
            
            <h3 className="text-[#e3d0b3] font-bold text-lg md:text-xl text-center mb-4 uppercase tracking-widest">
              Konfirmasi Aksi
            </h3>
            <p className="text-[#cfc1a6] text-center mb-8 text-sm md:text-base">
              Apakah kamu yakin ingin menggunakan material <br/>
              <strong className="text-white text-lg md:text-xl">[{confirmModal.material?.name}]</strong> <br/>
              untuk turn ini?
            </p>
            {confirmModal.material?.boost?.counterstrike && (
              <div className="mb-6">
                <div className="text-[#cfc1a6] text-xs mb-2 text-center">Counterstrike: tambah serangan? (opsional)</div>
                <select value={comboPick} onChange={e => setComboPick(e.target.value)}
                  className="w-full bg-[#12161f] border border-[#8c7f73] text-[#e3d0b3] p-2 text-sm">
                  <option value="">Tanpa Offensive</option>
                  {comboOptions.map(m => <option key={m.name} value={m.name}>{m.name} ({m.aeCost} AE)</option>)}
                </select>
              </div>
            )}
            
            <div className="flex gap-4">
              <button 
                onClick={() => {
                  setComboPick('');
                  setConfirmModal({ isOpen: false, materialName: '', material: null })
                }}
                className="flex-1 bg-transparent border border-[#8c7f73] text-[#8c7f73] hover:bg-[#8c7f73] hover:text-[#1c222e] font-bold py-2 text-xs md:text-sm tracking-widest uppercase transition-colors"
              >
                Batal
              </button>
              <button 
                onClick={() => {
                  handleUseMaterial(confirmModal.materialName, comboPick || null);
                  setComboPick('');
                  setConfirmModal({ isOpen: false, materialName: '', material: null });
                }}
                className="flex-1 bg-[#e3d0b3] text-[#1c222e] font-bold py-2 text-xs md:text-sm tracking-widest uppercase hover:bg-white transition-colors"
              >
                Gunakan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL PRE-COMBAT (DATA MATCH) ================= */}
      {showMatchData && arenaData && duelData && (
        isDesktop ? (
          /* ---------- DESKTOP ---------- */
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-10 bg-black/80 backdrop-blur-sm overflow-hidden">
            <div className="bg-[#1c222e] border-2 border-[#8c7f73] w-full max-w-[1100px] max-h-[90vh] rounded-lg shadow-xl flex flex-col overflow-hidden relative">

              <div className="flex justify-between items-center p-3 border-b border-[#8c7f73] shrink-0 bg-[#12161f]">
                <h3 className="text-[#e3d0b3] font-bold tracking-widest uppercase text-sm">Pre-Combat Preview</h3>
                <button
                  onClick={() => setShowMatchData(false)}
                  className="bg-[#85200c] border border-[#e3d0b3] text-white px-2 py-1 rounded text-[8px] font-bold tracking-widest uppercase hover:bg-red-800 transition-colors shadow-lg"
                >
                  ✕ TUTUP
                </button>
              </div>

              <div
                ref={modalBodyRef}
                className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 bg-[#0f141c] custom-scrollbar"
              >
                <div
                  className="relative mx-auto"
                  style={{
                    width: `${CARD_W * previewScale}px`,
                    height: `${cardHeight * previewScale}px`,
                  }}
                >
                  <div
                    ref={cardInnerRef}
                    style={{
                      width: `${CARD_W}px`,
                      transform: `scale(${previewScale})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                    }}
                  >
                    {renderCardContent()}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#8c7f73] bg-[#12161f] flex justify-center shrink-0">
                <button
                  onClick={downloadMatchData}
                  disabled={isDownloading}
                  className="bg-[#1C2330] border border-[#e3d0b3] text-[#e3d0b3] px-4 py-2 text-[10px] font-bold tracking-widest uppercase hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all shadow-lg flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                  {isDownloading ? 'MENYIMPAN...' : 'SIMPAN PRE-COMBAT'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ---------- MOBILE (via portal) ---------- */
          createPortal(
            <div className="fixed inset-0 z-[99999] flex flex-col bg-[#0f141c] overflow-hidden" style={{ touchAction: 'none' }}>

              {/* Header: selalu terlihat */}
              <div className="flex items-center gap-2 p-3 border-b border-[#8c7f73] shrink-0 bg-[#12161f] shadow-md">
                <h3 className="text-[#e3d0b3] font-bold tracking-widest uppercase text-xs min-w-0 truncate">
                  Pre-Combat
                </h3>

                <div className="flex items-center gap-1.5 ml-auto shrink-0">
                  <button
                    onClick={() => setZoom(z => Math.max(1, +(z - 0.5).toFixed(1)))}
                    disabled={zoom <= 1}
                    className="w-7 h-7 border border-[#8c7f73] text-[#e3d0b3] font-bold text-sm rounded disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="text-[#8c7f73] text-[10px] font-bold w-9 text-center">{Math.round(zoom * 100)}%</span>
                  <button
                    onClick={() => setZoom(z => Math.min(4, +(z + 0.5).toFixed(1)))}
                    disabled={zoom >= 4}
                    className="w-7 h-7 border border-[#8c7f73] text-[#e3d0b3] font-bold text-sm rounded disabled:opacity-30"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={() => setShowMatchData(false)}
                  className="shrink-0 bg-[#85200c] border border-[#e3d0b3] text-white px-3 py-1.5 rounded text-[10px] font-bold tracking-widest uppercase shadow-md"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div
                ref={modalBodyRef}
                className="flex-1 min-h-0 min-w-0 overflow-auto p-2 bg-[#0f141c] custom-scrollbar"
              >
                <div
                  className="relative mx-auto"
                  style={{
                    width: `${CARD_W * previewScale * zoom}px`,
                    height: `${cardHeight * previewScale * zoom}px`,
                  }}
                >
                  <div
                    ref={cardInnerRef}
                    style={{
                      width: `${CARD_W}px`,
                      transform: `scale(${previewScale * zoom})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                    }}
                  >
                    {renderCardContent()}
                  </div>
                </div>
              </div>

              {/* Footer: aman dari bilah navigasi HP */}
              <div className="p-3 border-t border-[#8c7f73] bg-[#12161f] flex justify-center shrink-0">
                <button
                  onClick={downloadMatchData}
                  disabled={isDownloading}
                  className="w-full bg-[#1C2330] border border-[#e3d0b3] text-[#e3d0b3] px-4 py-2.5 text-[10px] font-bold tracking-widest uppercase hover:bg-[#e3d0b3] hover:text-[#1C2330] transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                  {isDownloading ? 'MENYIMPAN...' : 'SIMPAN'}
                </button>
              </div>
            </div>,
            document.body
          )
        )
      )}

      {savedImage && createPortal(
        <div className="fixed inset-0 z-[100000] bg-black/95 flex flex-col items-center justify-center gap-4 p-4">
          <p className="text-[#e3d0b3] text-xs text-center">Tekan lama gambarnya, lalu pilih simpan ke Foto</p>
          <img src={savedImage} alt="Hasil" className="max-w-full max-h-[75vh] object-contain" />
          <button onClick={() => setSavedImage(null)} className="border border-[#e3d0b3] text-[#e3d0b3] px-6 py-2 text-xs font-bold uppercase">
            Tutup
          </button>
        </div>,
        document.body
      )}

            {/* ================= MODAL GLOBAL (MANUAL) ================= */}
      {modal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#1c222e] border-2 border-[#8c7f73] p-6 md:p-8 max-w-md w-full shadow-2xl relative">
            
            <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#e3d0b3]"></div>
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#e3d0b3]"></div>
            
            <h3 className={`font-bold text-lg md:text-xl text-center mb-4 uppercase tracking-widest ${modal.type === 'error' ? 'text-[#f0b9a8]' : 'text-[#e3d0b3]'}`}>
              {modal.type === 'error' ? 'Terjadi Kesalahan' : 'Informasi'}
            </h3>
            
            <p className="text-[#cfc1a6] text-center mb-8 text-sm md:text-base">
              {modal.message}
            </p>
            
            <button 
              onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
              className="w-full bg-[#e3d0b3] text-[#1c222e] font-bold py-2 text-xs md:text-sm tracking-widest uppercase hover:bg-white transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
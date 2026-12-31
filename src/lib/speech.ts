import { useCallback, useEffect, useRef, useState } from 'react'

// Vozes de efeito ou muito robóticas que o iPhone também lista.
const NOVELTY =
  /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i

export function rankVoice(v: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>): number {
  let score = 0
  if (/^en[-_]us/i.test(v.lang)) score += 20
  else if (/^en[-_]gb/i.test(v.lang)) score += 10
  if (/premium/i.test(v.name)) score += 40
  else if (/enhanced|aprimorad|otimizad|natural|neural|siri/i.test(v.name)) score += 30
  else if (/samantha|ava|allison|zoe|evan|tom|google/i.test(v.name)) score += 8
  if (v.localService) score += 15 // funciona sem internet
  if (NOVELTY.test(v.name)) score -= 100
  return score
}

export function englishVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return []
  return speechSynthesis
    .getVoices()
    .filter((v) => /^en([-_]|$)/i.test(v.lang))
    .sort((a, b) => rankVoice(b) - rankVoice(a))
}

/** null = ainda procurando; [] = o aparelho não tem voz em inglês. */
export function useVoices(): SpeechSynthesisVoice[] | null {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null)
  useEffect(() => {
    let tries = 0
    // O Safari nem sempre avisa quando as vozes carregam, então também conferimos de tempo em tempo.
    const check = () => {
      const found = englishVoices()
      if (found.length) {
        setVoices(found)
        clearInterval(timer)
      } else if (++tries > 10) {
        setVoices([])
        clearInterval(timer)
      }
    }
    const timer = setInterval(check, 300)
    check()
    const synth = 'speechSynthesis' in window ? speechSynthesis : null
    synth?.addEventListener?.('voiceschanged', check)
    return () => {
      clearInterval(timer)
      synth?.removeEventListener?.('voiceschanged', check)
    }
  }, [])
  return voices
}

/** Lê uma lista de frases, uma por vez, informando qual está sendo lida. */
export function useSpeaker(voices: SpeechSynthesisVoice[] | null, voiceURI: string | null, rate: number) {
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const run = useRef(0)
  const keep = useRef<SpeechSynthesisUtterance | null>(null) // evita que o Safari descarte a fala no meio
  const watchdog = useRef<ReturnType<typeof setTimeout>>(undefined)
  const voice = voices?.find((v) => v.voiceURI === voiceURI) ?? voices?.[0]

  const stop = useCallback(() => {
    run.current++
    clearTimeout(watchdog.current)
    if ('speechSynthesis' in window) speechSynthesis.cancel()
    setPlaying(false)
  }, [])

  const speak = useCallback(
    (sentences: string[], from = 0, speed = rate) => {
      if (!voice) return
      const me = ++run.current
      clearTimeout(watchdog.current)
      speechSynthesis.cancel()
      setFailed(false)
      setPlaying(true)
      const say = (i: number) => {
        if (run.current !== me) return
        if (i >= sentences.length) {
          setPlaying(false)
          setIndex(0)
          return
        }
        setIndex(i)
        const u = new SpeechSynthesisUtterance(sentences[i])
        u.voice = voice
        u.lang = voice.lang
        u.rate = speed
        const alive = () => clearTimeout(watchdog.current)
        const giveUp = () => {
          if (run.current !== me) return
          stop()
          setFailed(true)
        }
        u.onstart = alive
        u.onend = () => {
          alive()
          say(i + 1)
        }
        u.onerror = giveUp
        keep.current = u
        watchdog.current = setTimeout(giveUp, 5000)
        speechSynthesis.speak(u)
      }
      say(from)
    },
    [voice, rate, stop],
  )

  useEffect(() => {
    // O iPhone corta a fala quando o app sai da tela; paramos de forma limpa para poder continuar depois.
    const onHide = () => document.hidden && stop()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      stop()
    }
  }, [stop])

  return { playing, index, setIndex, failed, speak, stop, available: !!voice }
}

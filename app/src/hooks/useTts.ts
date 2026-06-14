import { useState, useCallback, useRef, useEffect } from 'react'

export function useTts() {
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [rate, setRate] = useState(1)
  const [pitch, setPitch] = useState(1)
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [sleepMinutes, setSleepMinutes] = useState(0)
  const [currentSentence, setCurrentSentence] = useState('')
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices()
      if (v.length > 0) {
        setVoices(v)
        const zh = v.find((x) => x.lang.startsWith('zh')) || v[0]
        setVoice(zh)
      }
    }
    loadVoices()
    window.speechSynthesis.onvoiceschanged = loadVoices
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [])

  const speak = useCallback((text: string) => {
    window.speechSynthesis.cancel()
    if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null }

    // Split text into sentences for TTS
    const sentences = text.match(/[^。！？!?\n]+[。！？!?\n]?/g) || [text]
    let sentenceIdx = 0

    const speakNextSentence = () => {
      if (sentenceIdx >= sentences.length) {
        setIsSpeaking(false)
        setIsPaused(false)
        setCurrentSentence('')
        return
      }
      const sentence = sentences[sentenceIdx].trim()
      if (!sentence) { sentenceIdx++; speakNextSentence(); return }

      setCurrentSentence(sentence)
      const utterance = new SpeechSynthesisUtterance(sentence)
      utterance.rate = rate
      utterance.pitch = pitch
      if (voice) utterance.voice = voice
      utteranceRef.current = utterance

      utterance.onstart = () => { setIsSpeaking(true); setIsPaused(false) }
      utterance.onend = () => { sentenceIdx++; speakNextSentence() }
      utterance.onpause = () => setIsPaused(true)
      utterance.onresume = () => setIsPaused(false)

      window.speechSynthesis.speak(utterance)
    }

    speakNextSentence()
  }, [rate, pitch, voice])

  const pause = useCallback(() => window.speechSynthesis.pause(), [])
  const resume = useCallback(() => window.speechSynthesis.resume(), [])
  const stop = useCallback(() => {
    window.speechSynthesis.cancel()
    setIsSpeaking(false)
    setIsPaused(false)
    setCurrentSentence('')
    if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null }
  }, [])

  const setSpeechRate = useCallback((r: number) => {
    setRate(Math.max(0.5, Math.min(3, r)))
  }, [])

  const setSpeechPitch = useCallback((p: number) => {
    setPitch(Math.max(0.5, Math.min(2, p)))
  }, [])

  const setSleepTimer = useCallback((minutes: number) => {
    setSleepMinutes(minutes)
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current)
    if (minutes > 0) {
      sleepTimerRef.current = setTimeout(() => {
        stop()
        setSleepMinutes(0)
      }, minutes * 60 * 1000)
    }
  }, [stop])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel()
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current)
    }
  }, [])

  return {
    isSpeaking, isPaused, rate, pitch, voice, voices, sleepMinutes, currentSentence,
    speak, pause, resume, stop, setSpeechRate, setSpeechPitch, setVoice: setVoice as (v: SpeechSynthesisVoice) => void,
    setSleepTimer,
  }
}

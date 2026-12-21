import { ArrowLeft, Heart, Loader2, Mic, Phone, PhoneOff, Send, Square, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, getChatWebSocketUrl } from '../lib/api'

function formatTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export default function Chat() {
  const { matchId } = useParams()
  const location = useLocation()
  const { user, token } = useAuth()

  const [matchUser, setMatchUser] = useState(location.state?.matchUser || null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [wsStatus, setWsStatus] = useState('connecting')
  const [otherTyping, setOtherTyping] = useState(false)
  const [error, setError] = useState('')

  // Single-player AI Voice Call state: 'idle' | 'ready' | 'listening' | 'thinking' | 'speaking'
  const [callStage, setCallStage] = useState('idle')
  const [lastSpokenCaption, setLastSpokenCaption] = useState('')
  const [preferIndianVoice, setPreferIndianVoice] = useState(true)

  const wsRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  const bottomRef = useRef(null)
  const streamRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const audioPlayerRef = useRef(null)
  const callActiveRef = useRef(false)

  const appendUniqueMessage = useCallback((msg) => {
    if (!msg || !msg.id) return
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
  }, [])

  const stopAudioPlayback = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause()
      audioPlayerRef.current.src = ''
      audioPlayerRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }, [])

  const endCall = useCallback(() => {
    callActiveRef.current = false
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.onstop = null
      recorderRef.current.stop()
    }
    recorderRef.current = null
    chunksRef.current = []
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    stopAudioPlayback()
    setLastSpokenCaption('')
    setCallStage('idle')
  }, [stopAudioPlayback])

  const speakBrowserFallback = useCallback((replyText) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !replyText) {
      if (callActiveRef.current) setCallStage('ready')
      return
    }
    const utterance = new SpeechSynthesisUtterance(replyText)
    const voices = window.speechSynthesis.getVoices()
    const indianFemale = voices.find(
      (v) =>
        /en[-_]in/i.test(v.lang) &&
        /heera|neerja|veena|kavya|aditi|priya|female/i.test(v.name)
    )
    const femaleVoice = voices.find((v) =>
      /heera|neerja|veena|samantha|victoria|karen|zira|aria|jenny|ava|female|google uk english female/i.test(
        v.name
      )
    )
    const chosen = indianFemale || femaleVoice || null
    if (chosen) {
      utterance.voice = chosen
      utterance.lang = chosen.lang
    } else {
      utterance.lang = 'en-IN'
    }
    utterance.volume = 1.0
    utterance.rate = 1.05
    utterance.pitch = 1.08
    utterance.onend = () => {
      if (callActiveRef.current) setCallStage('ready')
    }
    utterance.onerror = () => {
      if (callActiveRef.current) setCallStage('ready')
    }
    window.speechSynthesis.speak(utterance)
  }, [])

  const playReplyAudio = useCallback(
    (audioBase64, audioMime, replyText) => {
      if (!callActiveRef.current) return
      setCallStage('speaking')
      setLastSpokenCaption(replyText || '')

      if (preferIndianVoice || !audioBase64) {
        speakBrowserFallback(replyText)
        return
      }

      const audio = new Audio(`data:${audioMime || 'audio/mpeg'};base64,${audioBase64}`)
      audioPlayerRef.current = audio
      audio.onended = () => {
        if (callActiveRef.current) setCallStage('ready')
      }
      audio.onerror = () => {
        speakBrowserFallback(replyText)
      }
      audio.play().catch(() => {
        speakBrowserFallback(replyText)
      })
    },
    [preferIndianVoice, speakBrowserFallback]
  )

  const startListening = useCallback(async () => {
    if (!callActiveRef.current) return
    setError('')
    stopAudioPlayback()

    try {
      if (!streamRef.current) {
        streamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
      }

      const recorder = new MediaRecorder(streamRef.current)
      chunksRef.current = []
      recorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        if (!callActiveRef.current) return
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        if (blob.size === 0) {
          setCallStage('ready')
          return
        }

        setCallStage('thinking')
        try {
          const result = await api.talkToMatch(matchId, blob)
          if (!callActiveRef.current) return

          if (!result.user_message) {
            setError("Didn't catch that — tap the mic and speak clearly.")
            setCallStage('ready')
            return
          }

          appendUniqueMessage(result.user_message)
          appendUniqueMessage(result.reply_message)
          playReplyAudio(result.audio_base64, result.audio_mime, result.reply_message?.text)
        } catch (err) {
          if (callActiveRef.current) {
            setError(err.message || 'Voice call failed.')
            setCallStage('ready')
          }
        }
      }

      recorder.start()
      setCallStage('listening')
    } catch (err) {
      setError(err.message || 'Microphone access is required for voice calls.')
      endCall()
    }
  }, [appendUniqueMessage, endCall, matchId, playReplyAudio, stopAudioPlayback])

  const stopListeningAndSend = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop()
    }
  }

  const startCall = async () => {
    if (callStage !== 'idle') return
    callActiveRef.current = true
    setLastSpokenCaption('')
    setCallStage('ready')
    await startListening()
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    Promise.all([
      api.getMatchMessages(matchId),
      matchUser ? Promise.resolve(null) : api.getMatches(),
    ])
      .then(([history, allMatches]) => {
        if (!active) return
        setMessages(history)
        if (allMatches) {
          const found = allMatches.find((m) => String(m.id) === String(matchId))
          if (found) setMatchUser(found.user)
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load chat history.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [matchId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!token || !matchId) return
    let unmounted = false
    let attempt = 0

    const connect = () => {
      if (unmounted) return
      setWsStatus(attempt === 0 ? 'connecting' : 'reconnecting')
      const ws = new WebSocket(getChatWebSocketUrl(matchId, token))
      wsRef.current = ws

      ws.onopen = () => {
        if (unmounted) {
          ws.close()
          return
        }
        attempt = 0
        setWsStatus('connected')
      }

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data)
          if (payload.error) {
            setError(payload.error)
            return
          }
          if (payload.type === 'presence') return
          if (payload.type === 'typing') {
            if (payload.user_id !== user?.id) {
              setOtherTyping(Boolean(payload.is_typing))
            }
            return
          }
          setOtherTyping(false)
          appendUniqueMessage(payload)
        } catch {
          // Ignore malformed frames
        }
      }

      ws.onclose = () => {
        if (unmounted) return
        setWsStatus('reconnecting')
        setOtherTyping(false)
        const delay = Math.min(1000 * 2 ** attempt, 10000)
        attempt += 1
        reconnectTimerRef.current = setTimeout(connect, delay)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      unmounted = true
      clearTimeout(reconnectTimerRef.current)
      endCall()
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [matchId, token, user?.id, appendUniqueMessage, endCall])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, otherTyping])

  const handleSend = async (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || wsStatus !== 'connected') return
    wsRef.current?.send(JSON.stringify({ text: trimmed }))
    setText('')
    setOtherTyping(true)
    try {
      const reply = await api.askMatchReply(matchId)
      appendUniqueMessage(reply)
    } catch (err) {
      setError(err.message || 'Could not get reply from match.')
    } finally {
      setOtherTyping(false)
    }
  }

  const callStageLabel = {
    ready: 'Tap Mic to speak',
    listening: 'Listening... tap Send when done',
    thinking: `${matchUser?.name || 'Match'} is thinking...`,
    speaking: `${matchUser?.name || 'Match'} is speaking...`,
  }[callStage]

  return (
    <div className="mx-auto flex h-[calc(100vh-10rem)] md:h-[calc(100vh-8rem)] max-w-2xl flex-col rounded-3xl border border-rose-100 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between border-b border-rose-100 bg-rose-gradient px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            to="/matches"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600 hover:text-[#FF4D8D] shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          {matchUser?.photo_url ? (
            <img
              src={matchUser.photo_url}
              alt={matchUser.name}
              className="h-10 w-10 rounded-full object-cover border-2 border-white shadow-xs"
            />
          ) : null}
          <div>
            <h1 className="font-bold text-slate-900">
              {matchUser ? `${matchUser.name}, ${matchUser.age}` : `Match #${matchId}`}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span
                className={`h-2 w-2 rounded-full ${
                  wsStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>
                {wsStatus === 'connected'
                  ? otherTyping
                    ? 'Typing...'
                    : 'Online'
                  : 'Reconnecting...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {callStage === 'idle' ? (
            <button
              type="button"
              onClick={startCall}
              className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <Phone className="h-3.5 w-3.5" />
              Call
            </button>
          ) : (
            <button
              type="button"
              onClick={endCall}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              End Call
            </button>
          )}
          <Heart className="h-5 w-5 fill-[#FF4D8D] text-[#FF4D8D]" />
        </div>
      </div>

      {/* Live Voice Call Panel */}
      {callStage !== 'idle' && (
        <div className="border-b border-rose-100 bg-rose-gradient px-5 py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-white shadow-md ${
                  callStage === 'speaking' || callStage === 'listening'
                    ? 'ring-4 ring-pink-300/60 animate-pulse'
                    : ''
                }`}
              >
                {matchUser?.photo_url ? (
                  <img
                    src={matchUser.photo_url}
                    alt={matchUser.name}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <Heart className="h-6 w-6 fill-[#FF4D8D] text-[#FF4D8D]" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Voice Call with {matchUser?.name || 'Match'}
                </p>
                <p className="text-xs font-medium text-[#FF4D8D] flex items-center gap-1.5 mt-0.5">
                  {callStage === 'thinking' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {callStage === 'speaking' && <Volume2 className="h-3.5 w-3.5" />}
                  {callStageLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreferIndianVoice((v) => !v)}
                className="rounded-full border border-rose-200 bg-white px-3 py-2 text-[11px] font-semibold text-[#FF4D8D] shadow-xs hover:bg-rose-50"
              >
                {preferIndianVoice ? 'Indian Voice' : 'Deepgram Voice'}
              </button>
              {callStage === 'listening' ? (
                <button
                  type="button"
                  onClick={stopListeningAndSend}
                  className="btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <Square className="h-3.5 w-3.5 fill-white" />
                  Send Voice
                </button>
              ) : (
                <button
                  type="button"
                  disabled={callStage === 'thinking'}
                  onClick={startListening}
                  className="btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <Mic className="h-4 w-4" />
                  {callStage === 'speaking' ? 'Interrupt & Speak' : 'Tap to Speak'}
                </button>
              )}
            </div>
          </div>

          {lastSpokenCaption && (
            <p className="mt-3 rounded-2xl bg-white/85 px-3.5 py-2 text-xs text-slate-700 shadow-xs">
              <span className="font-semibold text-[#FF4D8D]">{matchUser?.name || 'Match'}: </span>
              {lastSpokenCaption}
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="bg-rose-50 px-4 py-2 text-xs text-rose-700 border-b border-rose-100">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
        {loading ? (
          <p className="text-center text-sm text-slate-400 py-8">Loading messages...</p>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center p-6">
            <Heart className="h-10 w-10 text-pink-200 fill-pink-200 mb-2" />
            <p className="text-sm font-medium text-slate-600">
              Say hello or tap Call to talk with {matchUser?.name || 'your match'}!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_id === user?.id
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                    isMine
                      ? 'bg-[#FF4D8D] text-white rounded-br-sm'
                      : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.created_at && (
                  <span className="mt-1 px-1 text-[10px] text-slate-400">
                    {formatTime(msg.created_at)}
                  </span>
                )}
              </div>
            )
          })
        )}

        {otherTyping && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2.5 text-xs font-medium text-slate-500 animate-pulse">
              {matchUser?.name || 'Match'} is typing...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-rose-100 bg-white p-3"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Message ${matchUser?.name || 'your match'}...`}
          className="flex-1 rounded-full border border-rose-100 bg-rose-50/40 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={wsStatus !== 'connected' || !text.trim() || otherTyping}
          aria-label="Send message"
          className="btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}

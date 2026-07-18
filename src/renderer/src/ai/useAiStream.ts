import { useCallback, useEffect, useRef, useState } from 'react'
import { AiChatRequest, AiEditRequest, AiStreamChunk } from '../../../shared/types'

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function useAiStream() {
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestIdRef = useRef<string | null>(null)
  const onTokenRef = useRef<((text: string) => void) | null>(null)
  const onDoneRef = useRef<((finalText?: string) => void) | null>(null)
  const onErrorRef = useRef<((message: string) => void) | null>(null)
  const bufferRef = useRef('')

  useEffect(() => {
    const unsubscribe = window.api.ai.onChunk((chunk: AiStreamChunk) => {
      if (!requestIdRef.current || chunk.requestId !== requestIdRef.current) return
      if (chunk.type === 'token' && chunk.text) {
        bufferRef.current += chunk.text
        onTokenRef.current?.(chunk.text)
      } else if (chunk.type === 'done') {
        setStreaming(false)
        onDoneRef.current?.(chunk.text ?? bufferRef.current)
        requestIdRef.current = null
      } else if (chunk.type === 'error') {
        setStreaming(false)
        const message = chunk.error || 'AI request failed'
        setError(message)
        onErrorRef.current?.(message)
        requestIdRef.current = null
      }
    })
    return () => {
      unsubscribe()
    }
  }, [])

  const cancel = useCallback(async () => {
    const id = requestIdRef.current
    if (!id) return
    await window.api.ai.cancel(id)
    setStreaming(false)
    requestIdRef.current = null
  }, [])

  const runChat = useCallback(
    async (
      payload: AiChatRequest,
      handlers: {
        onToken: (text: string) => void
        onDone?: (finalText: string) => void
        onError?: (message: string) => void
      }
    ) => {
      const requestId = makeId()
      requestIdRef.current = requestId
      bufferRef.current = ''
      setStreaming(true)
      setError(null)
      onTokenRef.current = handlers.onToken
      onDoneRef.current = (final) => handlers.onDone?.(final || bufferRef.current)
      onErrorRef.current = handlers.onError || null
      const result = await window.api.ai.chat(requestId, payload)
      if (!result?.ok && result?.error) {
        setStreaming(false)
        setError(result.error)
        handlers.onError?.(result.error)
      }
      return requestId
    },
    []
  )

  const runEdit = useCallback(
    async (
      payload: AiEditRequest,
      handlers: {
        onToken?: (text: string) => void
        onDone?: (finalText: string) => void
        onError?: (message: string) => void
      } = {}
    ) => {
      const requestId = makeId()
      requestIdRef.current = requestId
      bufferRef.current = ''
      setStreaming(true)
      setError(null)
      onTokenRef.current = handlers.onToken || null
      onDoneRef.current = (final) => handlers.onDone?.(final || bufferRef.current)
      onErrorRef.current = handlers.onError || null
      const result = await window.api.ai.edit(requestId, payload)
      if (!result?.ok && result?.error) {
        setStreaming(false)
        setError(result.error)
        handlers.onError?.(result.error)
        return null
      }
      return result?.text ?? bufferRef.current
    },
    []
  )

  return { streaming, error, setError, runChat, runEdit, cancel }
}

import { useCallback, useEffect, useRef, useState } from 'react'

function describeError(err) {
  switch (err && err.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera access was blocked. Click the camera icon in the address bar, allow access, then try again.'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device.'
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is being used by another app. Close that app and try again.'
    default:
      return 'The camera could not be started. Please try again.'
  }
}

export default function CameraView() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const requestRef = useRef(0) // lets us ignore a camera request that finishes too late
  const [status, setStatus] = useState('starting') // starting | live | idle | error
  const [error, setError] = useState('')

  const stop = useCallback(() => {
    requestRef.current += 1
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const start = useCallback(async () => {
    stop()
    const id = requestRef.current

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        'This browser cannot use the camera here. Open the page on http://localhost or HTTPS, using a recent Chrome, Edge or Firefox.',
      )
      setStatus('error')
      return
    }

    setError('')
    setStatus('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })

      // The page was left, or the camera was restarted, while we were waiting.
      if (id !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try {
          await videoRef.current.play()
        } catch {
          /* the video was replaced meanwhile: nothing to do */
        }
      }
      setStatus('live')
    } catch (err) {
      if (id !== requestRef.current) return
      setError(describeError(err))
      setStatus('error')
    }
  }, [stop])

  // Start the camera when the page opens and switch it off when the page is left.
  useEffect(() => {
    start()
    return stop
  }, [start, stop])

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full -scale-x-100 object-cover ${status === 'live' ? '' : 'invisible'}`}
      />

      {status === 'live' && (
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Camera live
        </div>
      )}

      {status !== 'live' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-slate-200">
          {status === 'starting' && (
            <>
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-indigo-400" />
              <p>Starting camera...</p>
            </>
          )}
          {status === 'error' && (
            <>
              <p role="alert" className="max-w-sm text-sm text-red-300">
                {error}
              </p>
              <button
                type="button"
                onClick={start}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
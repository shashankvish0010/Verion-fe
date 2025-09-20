'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLogout, useIsAuthenticated } from '@/features/auth'
import { useTranscription } from '@/features/transcription'
import { 
  LogOut, 
  Mic, 
  Upload, 
  Play, 
  Pause, 
  Square, 
  Download,
  Trash2,
  FileAudio,
  Loader2
} from 'lucide-react'

export default function TranscribeAudioPage() {
  const { logout } = useLogout()
  const { isAuthenticated, isLoading: authLoading } = useIsAuthenticated()
  const { 
    isTranscribing, 
    transcriptionResult, 
    error: transcriptionError, 
    transcribeAudio, 
    clearResult 
  } = useTranscription()
  
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type.startsWith('audio/')) {
      setAudioFile(file)
      setAudioUrl(URL.createObjectURL(file))
      clearResult()
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/wav' })
        const file = new File([audioBlob], 'recording.wav', { type: 'audio/wav' })
        setAudioFile(file)
        setAudioUrl(URL.createObjectURL(audioBlob))
        clearResult()
        stream.getTracks().forEach(track => track.stop())
      }

      mediaRecorder.start()
      setIsRecording(true)
    } catch (error) {
      console.error('Error starting recording:', error)
      alert('Could not access microphone. Please check permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  const handleTranscribe = async () => {
    if (!audioFile) return

    try {
      await transcribeAudio(audioFile, {
        language: 'en', // You can make this configurable
        model: 'whisper-1'
      })
    } catch (error) {
      console.error('Transcription error:', error)
      alert('Failed to transcribe audio. Please try again.')
    }
  }

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  const downloadTranscription = () => {
    if (transcriptionResult?.data.transcription) {
      const blob = new Blob([transcriptionResult.data.transcription], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'transcription.txt'
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const clearAll = () => {
    setAudioFile(null)
    setAudioUrl(null)
    clearResult()
    setIsPlaying(false)
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
  }

  // Show loading state while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  // Show login prompt if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Mic className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">Authentication Required</h1>
          <p className="text-muted-foreground mb-4">Please log in to use the transcription features.</p>
          <Button onClick={() => window.location.href = '/login'}>
            Go to Login
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background">
      {/* Top-right actions */}
      <div className="absolute right-6 top-6 z-20">
        <Button variant="glass" size="sm" onClick={logout} className="gap-2">
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>

      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-0 h-80 w-80 rounded-full blur-3xl opacity-30 bg-gradient-accent" />
        <div className="absolute -bottom-24 left-0 h-72 w-72 rounded-full blur-3xl opacity-20 bg-gradient-primary" />
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 md:px-8 pt-12 md:pt-16">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Mic className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Transcribe Audio</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Upload an audio file or record directly to convert speech to text using advanced AI transcription
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Audio Input Section */}
          <div className="space-y-6">
            <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <FileAudio className="w-5 h-5" />
                Audio Input
              </h2>

              {/* File Upload */}
              <div className="space-y-4">
                <div className="border-2 border-dashed border-border/30 rounded-lg p-6 text-center">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload an audio file (MP3, WAV, M4A, etc.)
                  </p>
                  <Input
                    type="file"
                    accept="audio/*"
                    onChange={handleFileUpload}
                    className="max-w-xs mx-auto"
                  />
                </div>

                {/* Recording Controls */}
                <div className="text-center">
                  <p className="text-sm text-muted-foreground mb-3">Or record directly</p>
                  <div className="flex justify-center gap-3">
                    {!isRecording ? (
                      <Button
                        onClick={startRecording}
                        className="gap-2"
                        variant="outline"
                      >
                        <Mic className="w-4 h-4" />
                        Start Recording
                      </Button>
                    ) : (
                      <Button
                        onClick={stopRecording}
                        className="gap-2"
                        variant="destructive"
                      >
                        <Square className="w-4 h-4" />
                        Stop Recording
                      </Button>
                    )}
                  </div>
                </div>

                {/* Audio Preview */}
                {audioFile && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center gap-2">
                        <FileAudio className="w-4 h-4" />
                        <span className="text-sm font-medium">{audioFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {(audioFile.size / 1024 / 1024).toFixed(1)} MB
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={clearAll}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    {audioUrl && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={togglePlayback}
                          className="gap-2"
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          {isPlaying ? 'Pause' : 'Play'}
                        </Button>
                        <audio
                          ref={audioRef}
                          src={audioUrl}
                          onEnded={() => setIsPlaying(false)}
                          className="flex-1"
                        />
                      </div>
                    )}

                    <Button
                      onClick={handleTranscribe}
                      disabled={isTranscribing}
                      className="w-full gap-2"
                    >
                      {isTranscribing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                      {isTranscribing ? 'Transcribing...' : 'Transcribe Audio'}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Transcription Output Section */}
          <div className="space-y-6">
            <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Transcription Result</h2>
                {transcriptionResult?.data.transcription && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={downloadTranscription}
                    className="gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </Button>
                )}
              </div>

              <div className="min-h-[300px] max-h-[500px] overflow-y-auto">
                {transcriptionError ? (
                  <div className="flex items-center justify-center h-full text-center text-destructive">
                    <div>
                      <Mic className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p className="font-medium">Transcription Error</p>
                      <p className="text-sm text-muted-foreground mt-1">{transcriptionError}</p>
                    </div>
                  </div>
                ) : transcriptionResult?.data.transcription ? (
                  <div className="prose prose-sm max-w-none">
                    <pre className="whitespace-pre-wrap text-sm leading-relaxed">
                      {transcriptionResult.data.transcription}
                    </pre>
                    {transcriptionResult.data.segments && (
                      <div className="mt-4 p-3 bg-muted/30 rounded-lg">
                        <h4 className="text-sm font-medium mb-2">Transcription Details:</h4>
                        <div className="text-xs text-muted-foreground space-y-1">
                          <p>Language: {transcriptionResult.data.language}</p>
                          <p>Confidence: {(transcriptionResult.data.confidence * 100).toFixed(1)}%</p>
                          <p>Word Count: {transcriptionResult.data.wordCount}</p>
                          {transcriptionResult.data.duration && (
                            <p>Duration: {Math.floor(transcriptionResult.data.duration / 60)}:{(transcriptionResult.data.duration % 60).toFixed(0).padStart(2, '0')}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-center text-muted-foreground">
                    <div>
                      <Mic className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Upload an audio file or record to see transcription here</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

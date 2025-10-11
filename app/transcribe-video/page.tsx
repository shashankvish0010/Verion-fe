'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLogout, useIsAuthenticated } from '@/features/auth'
import { useTranscription } from '@/features/transcription'
import { 
  LogOut, 
  Video, 
  Upload, 
  Play, 
  Pause, 
  Square, 
  Download,
  Trash2,
  FileVideo,
  Loader2,
  Camera,
  ArrowLeft
} from 'lucide-react'

export default function TranscribeVideoPage() {
  const { logout } = useLogout()
  const { isAuthenticated, isLoading: authLoading } = useIsAuthenticated()
  const { 
    isTranscribing, 
    transcriptionResult, 
    error: transcriptionError, 
    transcribeVideo, 
    clearResult 
  } = useTranscription()
  
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type.startsWith('video/')) {
      setVideoFile(file)
      setVideoUrl(URL.createObjectURL(file))
      clearResult()
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      })
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm'
      })
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const videoBlob = new Blob(chunksRef.current, { type: 'video/webm' })
        const file = new File([videoBlob], 'recording.webm', { type: 'video/webm' })
        setVideoFile(file)
        setVideoUrl(URL.createObjectURL(videoBlob))
        clearResult()
        stream.getTracks().forEach(track => track.stop())
      }

      mediaRecorder.start()
      setIsRecording(true)
    } catch (error) {
      console.error('Error starting recording:', error)
      alert('Could not access camera/microphone. Please check permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  const handleTranscribe = async () => {
    if (!videoFile) return

    try {
      await transcribeVideo(videoFile, {
        language: 'en', // You can make this configurable
        model: 'whisper-1'
      })
    } catch (error) {
      console.error('Transcription error:', error)
      alert('Failed to transcribe video. Please try again.')
    }
  }

  const togglePlayback = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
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
      a.download = 'video-transcription.txt'
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const clearAll = () => {
    setVideoFile(null)
    setVideoUrl(null)
    clearResult()
    setIsPlaying(false)
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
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
          <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">Authentication Required</h1>
          <p className="text-muted-foreground mb-4">Please log in to use the video transcription features.</p>
          <Button onClick={() => window.location.href = '/login'}>
            Go to Login
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background">
      {/* Top actions */}
      <div className="absolute left-6 top-6 z-20">
        <Button variant="glass" size="sm" onClick={() => window.location.href = '/dashboard'} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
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
      <div className="max-w-6xl mx-auto px-6 md:px-8 pt-12 md:pt-16">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Video className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Transcribe Video</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Upload a video file or record directly to extract and transcribe audio using advanced AI transcription
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Video Input Section */}
          <div className="space-y-6">
            <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <FileVideo className="w-5 h-5" />
                Video Input
              </h2>

              {/* File Upload */}
              <div className="space-y-4">
                <div className="border-2 border-dashed border-border/30 rounded-lg p-6 text-center">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload a video file (MP4, MOV, AVI, etc.)
                  </p>
                  <Input
                    type="file"
                    accept="video/*"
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
                        variant="glass"
                      >
                        <Camera className="w-4 h-4" />
                        Start Recording
                      </Button>
                    ) : (
                      <Button
                        onClick={stopRecording}
                        className="gap-2"
                        variant="glass"
                      >
                        <Square className="w-4 h-4" />
                        Stop Recording
                      </Button>
                    )}
                  </div>
                </div>

                {/* Video Preview */}
                {videoFile && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center gap-2">
                        <FileVideo className="w-4 h-4" />
                        <span className="text-sm font-medium">{videoFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {(videoFile.size / 1024 / 1024).toFixed(1)} MB
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="glass"
                        onClick={clearAll}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    {videoUrl && (
                      <div className="space-y-2">
                        <video
                          ref={videoRef}
                          src={videoUrl}
                          className="w-full rounded-lg"
                          onEnded={() => setIsPlaying(false)}
                          controls
                        />
                        <div className="flex justify-center">
                          <Button
                            size="sm"
                            onClick={togglePlayback}
                            className="gap-2"
                          >
                            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            {isPlaying ? 'Pause' : 'Play'}
                          </Button>
                        </div>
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
                        <Video className="w-4 h-4" />
                      )}
                      {isTranscribing ? 'Transcribing...' : 'Transcribe Video'}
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
                    variant="glass"
                    onClick={downloadTranscription}
                    className="gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </Button>
                )}
              </div>

              <div className="min-h-[400px] max-h-[600px] overflow-y-auto">
                {transcriptionError ? (
                  <div className="flex items-center justify-center h-full text-center text-destructive">
                    <div>
                      <Video className="w-12 h-12 mx-auto mb-3 opacity-50" />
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
                      <Video className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Upload a video file or record to see transcription here</p>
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

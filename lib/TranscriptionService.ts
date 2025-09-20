export class TranscriptionService {
  private static instance: TranscriptionService;
  private apiKey: string;

  private constructor() {
    this.apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || '';
    
    if (!this.apiKey) {
      console.error('❌ NEXT_PUBLIC_OPENAI_API_KEY is not set!');
      console.error('Please create a .env.local file in the frontend directory with:');
      console.error('NEXT_PUBLIC_OPENAI_API_KEY=your_openai_api_key_here');
    } else {
      console.log('✅ OpenAI API Key loaded successfully');
    }
  }

  public static getInstance(): TranscriptionService {
    if (!TranscriptionService.instance) {
      TranscriptionService.instance = new TranscriptionService();
    }
    return TranscriptionService.instance;
  }

  public async transcribeAudio(input: { blob: Blob }): Promise<string> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key is not configured. Please set NEXT_PUBLIC_OPENAI_API_KEY in your environment variables.');
    }

    try {
      const formData = new FormData();
      formData.append('file', new File([input.blob], 'audio.wav', { type: 'audio/wav' }));
      formData.append('model', 'whisper-1');
      formData.append('response_format', 'text');
      formData.append('language', 'en'); // Force English language output

      console.log('🎵 Sending transcription request to OpenAI...');

      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ OpenAI API Error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });
        
        if (response.status === 401) {
          throw new Error('Unauthorized: Please check your OpenAI API key');
        } else if (response.status === 429) {
          throw new Error('Rate limit exceeded: Please try again later');
        } else {
          throw new Error(`Transcription failed: ${response.status} ${response.statusText} - ${errorText}`);
        }
      }

      const transcript = await response.text();
      console.log('✅ Transcription successful:', { length: transcript.length });
      return transcript;
    } catch (error) {
      console.error('Error transcribing audio:', error);
      throw error;
    }
  }

  public async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: text,
          model: "text-embedding-3-small",
        }),
      });
      if (!response.ok) {
        throw new Error(`Embedding failed: ${response.statusText}`);
      }
      const data = await response.json();
      if (!data.data || !data.data[0] || !data.data[0].embedding) {
        throw new Error('No embedding returned from API');
      }
      return data.data[0].embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw error;
    }
  }
}

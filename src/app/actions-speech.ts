'use server';

import { speechToText } from '@/ai/flows/speech-to-text';

export async function transcribeAndExtract(
  base64Audio: string
): Promise<{ success: boolean; prompt?: string; error?: string }> {
  try {
    const transcript = await speechToText(base64Audio);
    
    if (!transcript) {
        return { success: false, error: 'Transcription failed to produce text.' };
    }

    // For now, we are not refining the prompt, just using the transcript directly.
    return { success: true, prompt: transcript };

  } catch (error) {
    console.error('Error in transcription flow:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unknown error occurred.';
    return { success: false, error: `Failed to transcribe audio: ${errorMessage}` };
  }
}

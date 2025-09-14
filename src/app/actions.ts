'use server';

import { parseSpeechForImageGeneration } from '@/ai/flows/parse-speech-for-image-generation';
import { z } from 'zod';

const REPLICATE_PROXY_URL = 'https://itp-ima-replicate-proxy.web.app/api/create_n_get';

const ProxyResponseSchema = z.object({
  url: z.array(z.string().url()),
});

export async function getParsedPrompt(transcript: string): Promise<{ success: boolean; prompt?: string; error?: string }> {
  try {
    if (!transcript.trim()) {
      return { success: false, error: 'Input speech was empty.' };
    }
    const refinedPrompt = await parseSpeechForImageGeneration(transcript);
    if (!refinedPrompt) {
        return { success: false, error: 'The AI could not refine the prompt.' };
    }
    return { success: true, prompt: refinedPrompt };
  } catch (error) {
    console.error('Error parsing prompt:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return { success: false, error: `Failed to parse prompt: ${errorMessage}` };
  }
}

export async function generateImage(prompt: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    const response = await fetch(REPLICATE_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: `shot on iphone, ${prompt}`,
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to generate image from proxy:', errorText);
        return { success: false, error: `API error: ${response.status} ${response.statusText}` };
    }

    const result = await response.json();
    const parsedResult = ProxyResponseSchema.safeParse(result);
    
    if (parsedResult.success && parsedResult.data.url.length > 0) {
      return { success: true, imageUrl: parsedResult.data.url[0] };
    } else {
      console.error('Invalid image URL in API response:', result);
      return { success: false, error: 'Image URL not found in API response.' };
    }

  } catch (error) {
    console.error('Error generating image:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return { success: false, error: `Failed to generate image: ${errorMessage}` };
  }
}

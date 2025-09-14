'use server';

import { z } from 'zod';

const REPLICATE_PROXY_URL = 'https://itp-ima-replicate-proxy.web.app/api/create_n_get';

const ProxyResponseSchema = z.object({
  url: z.array(z.string().url()),
});

export async function generateImage(prompt: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  if (!prompt.trim()) {
    return { success: false, error: 'Prompt cannot be empty.' };
  }

  try {
    const response = await fetch(REPLICATE_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input: {
          prompt: prompt,
        },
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

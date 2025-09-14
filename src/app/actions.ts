'use server';

export async function generateImage(prompt: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  if (!prompt.trim()) {
    return { success: false, error: 'Prompt cannot be empty.' };
  }

  try {
    const response = await fetch('https://replicate-proxy.team-alternating-braces.workers.dev', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            prompt: prompt,
        }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Proxy error:', errorText);
        throw new Error(`The image generation service returned an error: ${response.status} ${response.statusText}. Details: ${errorText}`);
    }

    const imageUrl = await response.text();

    if (imageUrl) {
      return { success: true, imageUrl };
    } else {
      return { success: false, error: 'Image generation failed to return a URL.' };
    }
  } catch (error) {
    console.error('Error generating image:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return { success: false, error: `Failed to generate image: ${errorMessage}` };
  }
}

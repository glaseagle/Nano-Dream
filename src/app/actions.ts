'use server';
import { textToImage } from "@/ai/flows/text-to-image";

export async function generateImage(prompt: string): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  if (!prompt.trim()) {
    return { success: false, error: 'Prompt cannot be empty.' };
  }

  try {
    const result = await textToImage(prompt);
    
    if (result && result.imageUrl) {
      return { success: true, imageUrl: result.imageUrl };
    } else {
      return { success: false, error: 'Image generation failed to return a URL.' };
    }
  } catch (error) {
    console.error('Error generating image:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return { success: false, error: `Failed to generate image: ${errorMessage}` };
  }
}

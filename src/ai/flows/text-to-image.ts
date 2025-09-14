'use server';
/**
 * @fileOverview A text-to-image generation flow.
 *
 * - textToImage - A function that handles the text-to-image generation process.
 * - TextToImageInput - The input type for the textToImage function.
 * - TextToImageOutput - The return type for the textToImage function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const TextToImageInputSchema = z.string();
export type TextToImageInput = z.infer<typeof TextToImageInputSchema>;

const TextToImageOutputSchema = z.string();
export type TextToImageOutput = z.infer<typeof TextToImageOutputSchema>;

export async function textToImage(prompt: TextToImageInput): Promise<TextToImageOutput> {
  return textToImageFlow(prompt);
}

const textToImageFlow = ai.defineFlow(
  {
    name: 'textToImageFlow',
    inputSchema: TextToImageInputSchema,
    outputSchema: TextToImageOutputSchema,
  },
  async (prompt) => {
    const { media } = await ai.generate({
        model: 'googleai/imagen-4.0-fast-generate-001',
        prompt: `A photorealistic image of: ${prompt}`,
    });
    
    const imageUrl = media.url;
    if (!imageUrl) {
        throw new Error('Image generation failed to return a URL.');
    }
    
    return imageUrl;
  }
);

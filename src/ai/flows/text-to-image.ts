'use server';
/**
 * @fileOverview A flow for generating an image from a text prompt.
 *
 * - textToImage - A function that generates an image based on a text prompt.
 */
import { ai } from '@/ai/genkit';
import { z } from 'zod';

const TextToImageOutputSchema = z.object({
  imageUrl: z.string().describe('The data URI of the generated image.'),
});

export const textToImage = ai.defineFlow(
  {
    name: 'textToImage',
    inputSchema: z.string(),
    outputSchema: TextToImageOutputSchema,
  },
  async (prompt) => {
    const { media } = await ai.generate({
      model: 'googleai/imagen-4.0-fast-generate-001',
      prompt: `a photorealistic image of: ${prompt}`,
    });

    const imageUrl = media.url;
    if (!imageUrl) {
      throw new Error('Failed to generate image.');
    }
    
    return { imageUrl };
  }
);

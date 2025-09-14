'use server';
/**
 * @fileOverview Parses speech input into a prompt suitable for image generation.
 *
 * - parseSpeechForImageGeneration - A function that parses speech input and refines it into an effective prompt for image generation.
 * - ParseSpeechForImageGenerationInput - The input type for the parseSpeechForImageGeneration function.
 * - ParseSpeechForImageGenerationOutput - The return type for the parseSpeechForImageGeneration function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ParseSpeechForImageGenerationInputSchema = z.string().describe('The transcribed speech from the user.');
export type ParseSpeechForImageGenerationInput = z.infer<typeof ParseSpeechForImageGenerationInputSchema>;

const ParseSpeechForImageGenerationOutputSchema = z.string().describe('A refined prompt suitable for generating a photorealistic image. If the input is already a good prompt, return it as is.');
export type ParseSpeechForImageGenerationOutput = z.infer<typeof ParseSpeechForImageGenerationOutputSchema>;

export async function parseSpeechForImageGeneration(input: ParseSpeechForImageGenerationInput): Promise<ParseSpeechForImageGenerationOutput> {
  return parseSpeechForImageGenerationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'parseSpeechForImageGenerationPrompt',
  input: {schema: ParseSpeechForImageGenerationInputSchema},
  output: {schema: ParseSpeechForImageGenerationOutputSchema},
  prompt: `You are an AI assistant that refines user speech into effective prompts for photorealistic image generation. If the user's input is already a good prompt, just return the input.

  User Speech: {{{$input}}}

  Refined Prompt:`, // Ensure the AI returns ONLY the refined prompt.
});

const parseSpeechForImageGenerationFlow = ai.defineFlow(
  {
    name: 'parseSpeechForImageGenerationFlow',
    inputSchema: ParseSpeechForImageGenerationInputSchema,
    outputSchema: ParseSpeechForImageGenerationOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    // Fallback to the original input if the AI returns a nullish value.
    return output ?? input;
  }
);

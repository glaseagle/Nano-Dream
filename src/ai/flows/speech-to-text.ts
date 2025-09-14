'use server';
/**
 * @fileOverview A flow for converting speech to text.
 *
 * - speechToText: A function that takes audio data and returns a transcript.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const SpeechToTextInputSchema = z.string().describe('Audio data encoded as a Base64 string.');
export type SpeechToTextInput = z.infer<typeof SpeechToTextInputSchema>;

const SpeechToTextOutputSchema = z.string().describe('The transcribed text.');
export type SpeechToTextOutput = z.infer<typeof SpeechToTextOutputSchema>;

export async function speechToText(audioData: SpeechToTextInput): Promise<SpeechToTextOutput> {
  return speechToTextFlow(audioData);
}

const speechToTextFlow = ai.defineFlow(
  {
    name: 'speechToTextFlow',
    inputSchema: SpeechToTextInputSchema,
    outputSchema: SpeechToTextOutputSchema,
  },
  async (audioData) => {
    // Extract the mime type and the data from the data URI
    const match = audioData.match(/^data:(.*);base64,(.*)$/);
    if (!match) {
        throw new Error('Invalid audio data URI format.');
    }
    const mimeType = match[1];
    const base64Data = match[2];

    const { text } = await ai.generate({
        prompt: 'Transcribe the following audio.',
        history: [
            {
                role: 'user',
                content: [{ media: { data: base64Data, mimeType } }],
            },
        ],
    });

    return text;
  }
);

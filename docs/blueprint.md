# **App Name**: Nano Dream

## Core Features:

- Speech Recognition: Continuously listen to the user's speech and transcribe it into text in real time.
- Prompt Parsing: Parse the transcribed speech into a distilled, effective prompt suitable for image generation.
- Image Generation: Send the parsed prompt to the NanoBanana model on Replicate via the specified proxy (https://itp-ima-replicate-proxy.web.app/api/create_n_get) to generate a photorealistic iPhone-style image.
- Dynamic Canvas Collage: Display the generated images on a canvas in a dynamic, overlapping collage style, with newer images layering on top of older ones.
- Image Focus and Prompt Display: When an image is clicked, bring it to the front and display the prompt that was used to generate it in a text box overlay.
- Canvas Clearing: Provide a button to clear all images from the canvas.
- Timeline Organization: Offer a button to organize all photos on the canvas into a chronological timeline.

## Style Guidelines:

- Primary color: Muted lavender (#D0C6E1) to give a sense of creative calm. This is inspired by a conceptualization of dreams as diffuse, peaceful experiences, with a creative spark.
- Background color: Very light gray (#F4F3F6) to provide a clean and unobtrusive backdrop.
- Accent color: Pale rose (#E6B8AF), a lightly saturated hue that evokes a sense of delicate artistry and to offset the calmness of lavender.
- Headline and body font: 'Alegreya', a humanist serif with an elegant, intellectual, contemporary feel.
- Collage-style layout with overlapping images that respond to clicks, brought to the foreground.
- Smooth transitions when images are brought to the front or rearranged.
- Simple, modern icons for the 'Clear Canvas' and 'Timeline Organization' buttons.
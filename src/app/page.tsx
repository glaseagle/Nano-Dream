'use client';

import React, { useState, useEffect, useRef, useTransition, useCallback } from 'react';
import Image from 'next/image';
import { Cloud, LayoutGrid, List, LoaderCircle, Mic, MicOff, Send, Speech, Trash2, Type, WandSparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { getParsedPrompt, generateImage } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type DreamImage = {
  id: string;
  url: string;
  prompt: string;
  refinedPrompt: string;
  position: {
    top: number;
    left: number;
    rotate: number;
  };
};

type LayoutMode = 'collage' | 'timeline';
type InputMode = 'speak' | 'type';

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: () => void;
}

declare global {
  interface Window {
    SpeechRecognition: { new (): SpeechRecognition };
    webkitSpeechRecognition: { new (): SpeechRecognition };
  }
}

export default function NanoDreamPage() {
  const [images, setImages] = useState<DreamImage[]>([]);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('collage');
  const [inputMode, setInputMode] = useState<InputMode>('speak');
  const [focusedImageId, setFocusedImageId] = useState<string | null>(null);
  
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [typedPrompt, setTypedPrompt] = useState('');
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const manualStopRef = useRef(false);

  const [isGenerating, startTransition] = useTransition();
  const { toast } = useToast();

  const handleGenerate = useCallback((prompt: string) => {
    if (!prompt.trim()) return;

    startTransition(async () => {
      const parsedResult = await getParsedPrompt(prompt);

      if (!parsedResult.success || !parsedResult.prompt) {
        toast({
          variant: 'destructive',
          title: 'Error Parsing Prompt',
          description: parsedResult.error || 'Could not process the prompt.',
        });
        return;
      }
      
      const imageResult = await generateImage(parsedResult.prompt);
      
      if (!imageResult.success || !imageResult.imageUrl) {
        toast({
          variant: 'destructive',
          title: 'Error Generating Image',
          description: imageResult.error || 'The image could not be created.',
        });
        return;
      }

      const newImage: DreamImage = {
        id: Date.now().toString(),
        url: imageResult.imageUrl,
        prompt: prompt,
        refinedPrompt: parsedResult.prompt,
        position: {
          top: Math.random() * 50 + 10,
          left: Math.random() * 50 + 10,
          rotate: Math.random() * 30 - 15,
        },
      };

      setImages(prev => [...prev, newImage]);
      setFocusedImageId(newImage.id);
      setTypedPrompt('');
    });
  }, [toast]);
  
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (inputMode === 'speak') {
        toast({
            variant: 'destructive',
            title: 'Unsupported Browser',
            description: 'Speech recognition is not supported. Try typing.',
        });
        setInputMode('type');
      }
      return;
    }

    recognitionRef.current = new SpeechRecognition();
    const recognition = recognitionRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      setTranscript(prev => prev + finalTranscript);
    };

    recognition.onerror = (event) => {
        let description = 'An unknown error occurred.';
        switch (event.error) {
          case 'network':
            description = 'Network error. The speech recognition service may be unavailable. Please try again later.';
            break;
          case 'service-not-allowed':
          case 'not-allowed':
            description = 'Microphone access denied. Please enable microphone permissions in your browser settings.';
            break;
          case 'no-speech':
            description = 'No speech was detected. Please try again.';
            break;
          case 'audio-capture':
            description = 'Could not capture audio. Please check your microphone.';
            break;
          case 'aborted':
            description = 'Speech recognition was aborted.';
            break;
        }
      toast({
        variant: 'destructive',
        title: 'Speech Recognition Error',
        description: description,
      });
    };

    recognition.onend = () => {
      setIsListening(false);
      if (!manualStopRef.current && transcript.trim()) {
        handleGenerate(transcript);
      }
      setTranscript('');
    };

    return () => {
      recognition.stop();
    };
  }, [toast, handleGenerate, transcript, inputMode]);

  const handleToggleListen = () => {
    if (isListening) {
      manualStopRef.current = true;
      recognitionRef.current?.stop();
      if (transcript.trim()) {
          handleGenerate(transcript);
      }
    } else {
      manualStopRef.current = false;
      setTranscript('');
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleGenerate(typedPrompt);
  };
  
  const handleClearCanvas = () => setImages([]);
  
  const handleImageClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setFocusedImageId(id);
  };
  
  const focusedImage = images.find(img => img.id === focusedImageId);

  return (
    <div className="flex flex-col h-dvh bg-background text-foreground font-headline overflow-hidden">
      <header className="flex items-center justify-between p-4 border-b shrink-0 z-20 bg-background/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Cloud className="text-primary size-7" />
          <div>
            <h1 className="text-xl font-bold tracking-tight">Nano Dream</h1>
            <p className="text-sm text-muted-foreground -mt-1">Turn your words into wonders</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={layoutMode === 'timeline' ? "secondary" : "ghost"} size="icon" onClick={() => setLayoutMode('timeline')} aria-label="Timeline View">
            <List />
          </Button>
          <Button variant={layoutMode === 'collage' ? "secondary" : "ghost"} size="icon" onClick={() => setLayoutMode('collage')} aria-label="Collage View">
            <LayoutGrid />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleClearCanvas} aria-label="Clear Canvas">
            <Trash2 />
          </Button>
        </div>
      </header>
      
      <main className="flex-1 relative" onDoubleClick={() => setFocusedImageId(null)}>
        {images.length === 0 && !isGenerating && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
            <WandSparkles className="size-16 text-muted-foreground/50 mb-4" />
            <h2 className="text-2xl font-bold">Describe Your Vision</h2>
            <p className="text-muted-foreground max-w-md mt-2">Choose your input method below, speak or type your idea, and an image will appear on the canvas.</p>
          </div>
        )}
        
        {isGenerating && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/50 backdrop-blur-sm z-30">
            <LoaderCircle className="size-12 text-primary animate-spin mb-4" />
            <p className="text-lg font-medium">Dreaming up your image...</p>
            {(transcript || typedPrompt) && <p className="text-muted-foreground mt-2 max-w-md text-center">"{transcript || typedPrompt}"</p>}
          </div>
        )}

        <div className={cn(
          "h-full w-full transition-all duration-500",
          layoutMode === 'timeline' && 'p-4 overflow-y-auto'
        )}>
          <div className={cn(
            "relative h-full w-full",
            layoutMode === 'timeline' && "flex flex-row flex-wrap gap-4 items-start"
          )}>
            {images.map((image, index) => (
              <div
                key={image.id}
                onClick={(e) => handleImageClick(e, image.id)}
                className={cn(
                  "rounded-lg shadow-lg hover:shadow-2xl transition-all duration-300 ease-in-out cursor-pointer group bg-card",
                  layoutMode === 'collage' ? "absolute w-[30vw] max-w-sm aspect-[10/16]" : "relative w-64 aspect-[10/16] shrink-0",
                  focusedImageId === image.id && layoutMode === 'collage' && "z-10",
                  focusedImageId !== image.id && focusedImageId !== null && "opacity-30 blur-sm"
                )}
                style={layoutMode === 'collage' ? {
                  top: `${image.position.top}%`,
                  left: `${image.position.left}%`,
                  transform: `rotate(${image.position.rotate}deg) scale(${focusedImageId === image.id ? 1.1 : 1})`,
                  zIndex: focusedImageId === image.id ? 50 : index,
                } : {}}
              >
                <Image
                  src={image.url}
                  alt={image.refinedPrompt}
                  fill
                  className="object-cover rounded-lg"
                  sizes="(max-width: 768px) 50vw, 30vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                  <p className="text-white/90 text-sm line-clamp-2">{image.refinedPrompt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {focusedImageId && focusedImage && (
          <div 
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center"
            onClick={() => setFocusedImageId(null)}
          >
            <Card 
              className="w-[90vw] max-w-lg shadow-2xl animate-in fade-in zoom-in-95" 
              onClick={e => e.stopPropagation()}
            >
              <CardHeader>
                <CardTitle>Generated Dream</CardTitle>
                <CardDescription>From your words to a visual reality.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="aspect-[10/16] relative rounded-lg overflow-hidden border">
                  <Image src={focusedImage.url} alt={focusedImage.refinedPrompt} fill className="object-cover" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm mb-1 text-primary">Generated Prompt</h4>
                  <p className="text-sm bg-muted/50 p-3 rounded-md">{focusedImage.refinedPrompt}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-sm mb-1 text-muted-foreground">Original Input</h4>
                  <p className="text-sm bg-muted/50 p-3 rounded-md italic">"{focusedImage.prompt}"</p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <footer className="p-4 border-t z-20 bg-background/80 backdrop-blur-sm">
        <Tabs value={inputMode} onValueChange={(value) => setInputMode(value as InputMode)} className="w-full max-w-2xl mx-auto">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="speak"><Speech className="mr-2" />Speak</TabsTrigger>
            <TabsTrigger value="type"><Type className="mr-2" />Type</TabsTrigger>
          </TabsList>
          <TabsContent value="speak" className="mt-4 flex justify-center">
            <Button onClick={handleToggleListen} className="w-48 h-12 text-lg" variant={isListening ? "destructive" : "default"}>
              {isListening ? <MicOff /> : <Mic />}
              <span>{isListening ? 'Stop Listening' : 'Start Dreaming'}</span>
            </Button>
          </TabsContent>
          <TabsContent value="type" className="mt-4">
            <form onSubmit={handleTypedSubmit} className="flex items-center gap-2">
              <Textarea
                placeholder="A futuristic cityscape at sunset, with flying cars..."
                value={typedPrompt}
                onChange={(e) => setTypedPrompt(e.target.value)}
                className="resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleTypedSubmit(e);
                  }
                }}
              />
              <Button type="submit" size="icon" className="h-full" disabled={isGenerating || !typedPrompt.trim()}>
                <Send />
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </footer>
    </div>
  );
}

    
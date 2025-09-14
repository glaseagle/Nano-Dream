'use client';

import React, { useState, useEffect, useRef, useTransition, useCallback } from 'react';
import Image from 'next/image';
import { Cloud, LayoutGrid, List, LoaderCircle, Mic, MicOff, Send, Speech, Trash2, Type, WandSparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { generateImage } from '@/app/actions';
import { transcribeAndExtract } from '@/app/actions-speech';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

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
type ListeningState = 'idle' | 'listening' | 'thinking';


export default function NanoDreamPage() {
  const [images, setImages] = useState<DreamImage[]>([]);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('collage');
  const [inputMode, setInputMode] = useState<InputMode>('speak');
  const [focusedImageId, setFocusedImageId] = useState<string | null>(null);
  
  const [listeningState, setListeningState] = useState<ListeningState>('idle');
  const [typedPrompt, setTypedPrompt] = useState('');
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<any | null>(null);

  const [isGenerating, startTransition] = useTransition();
  const { toast } = useToast();

  useEffect(() => {
    const getMicPermission = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        console.error('getUserMedia not supported on your browser!');
        setHasMicPermission(false);
        toast({
          variant: 'destructive',
          title: 'Unsupported Browser',
          description: 'Your browser does not support the necessary features for audio recording.',
        });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        setHasMicPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Error accessing microphone:', error);
        setHasMicPermission(false);
        toast({
          variant: 'destructive',
          title: 'Microphone Access Denied',
          description: 'Please enable microphone permissions in your browser settings to use the speech feature.',
        });
      }
    };

    getMicPermission();
  }, [toast]);

  const handleGenerate = useCallback((prompt: string) => {
    if (!prompt || !prompt.trim()) {
      // If we get an empty prompt back, just go back to listening without showing an error
      if (inputMode === 'speak') {
        setListeningState('listening');
      }
      return;
    }
    
    setListeningState('thinking');

    startTransition(async () => {
      const imageResult = await generateImage(prompt);
      
      if (!imageResult.success || !imageResult.imageUrl) {
        toast({
          variant: 'destructive',
          title: 'Error Generating Image',
          description: imageResult.error || 'The image could not be created.',
        });
        if (inputMode === 'speak') {
           setListeningState('listening');
        } else {
           setListeningState('idle');
        }
        return;
      }
      
      const newImage: DreamImage = {
        id: Date.now().toString(),
        url: imageResult.imageUrl,
        prompt: prompt,
        refinedPrompt: prompt,
        position: {
          top: Math.random() * 50 + 10,
          left: Math.random() * 50 + 10,
          rotate: Math.random() * 30 - 15,
        },
      };

      setImages(prev => [...prev, newImage]);
      setFocusedImageId(newImage.id);
      setTypedPrompt('');

      if (inputMode === 'speak') {
        // Automatically start listening again for a continuous experience
        handleToggleContinuousListen();
      } else {
        setListeningState('idle');
      }
    });
  }, [toast, inputMode]);

  const processAudio = useCallback(async () => {
    if (audioChunksRef.current.length === 0) {
      if (listeningState === 'thinking') {
        // If we were thinking but captured no audio, go back to listening
        handleToggleContinuousListen();
      }
      return;
    };
    
    // This state is set in stopRecording before this is called
    // setListeningState('thinking'); 
    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
    audioChunksRef.current = [];

    const reader = new FileReader();
    reader.readAsDataURL(audioBlob);
    reader.onloadend = async () => {
      const base64Audio = reader.result as string;
      const result = await transcribeAndExtract(base64Audio);
      if (result.success && result.prompt) {
        handleGenerate(result.prompt);
      } else {
        toast({
          variant: 'destructive',
          title: 'Transcription Failed',
          description: result.error || 'Could not understand audio. Please try again.',
        });
        if(inputMode === 'speak') {
          // Go back to listening if transcription fails
          handleToggleContinuousListen();
        } else {
          setListeningState('idle');
        }
      }
    };
  }, [handleGenerate, toast, inputMode, listeningState]);
  
  const stopRecording = useCallback(() => {
    if (speechRecognitionRef.current) {
      speechRecognitionRef.current.stop();
      speechRecognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop(); // This will trigger the 'onstop' event which calls processAudio
    }
    setListeningState('thinking'); // Move to thinking state while audio is processed
  }, []);

  const startRecording = useCallback(async () => {
    if (!videoRef.current?.srcObject || !hasMicPermission) {
      toast({
        variant: 'destructive',
        title: 'Microphone Not Ready',
        description: 'Please grant microphone permissions and try again.',
      });
      setListeningState('idle');
      return;
    }
    try {
      setListeningState('listening');
      const stream = videoRef.current.srcObject as MediaStream;
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = processAudio;
      
      recorder.start(); 

      // Use Web Speech API for silence detection
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          speechRecognitionRef.current = recognition;
          recognition.interimResults = true;
          recognition.continuous = false; // We only want to capture one utterance at a time

          let silenceTimeout: NodeJS.Timeout;

          recognition.onresult = () => {
            // Reset the silence timer every time speech is detected
            clearTimeout(silenceTimeout);
            silenceTimeout = setTimeout(() => {
              stopRecording();
            }, 1500); // 1.5 seconds of silence
          };

          recognition.onstart = () => {
             // Initial timeout to stop if no speech is detected at all
             silenceTimeout = setTimeout(() => {
              stopRecording();
            }, 5000); // 5 seconds to start speaking
          };

          recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            stopRecording(); // Stop on error
          };

          recognition.start();
      } else {
          // Fallback timer if SpeechRecognition is not available
          setTimeout(stopRecording, 7000);
      }

    } catch (err) {
      console.error("Error starting recording:", err);
      toast({
        variant: 'destructive',
        title: 'Microphone Error',
        description: 'Could not start recording. Please check permissions.',
      });
      setListeningState('idle');
    }
  }, [processAudio, toast, stopRecording, hasMicPermission]);

  const handleToggleContinuousListen = useCallback(() => {
    if (listeningState === 'idle') {
      startRecording();
    } else if (listeningState === 'listening') {
      stopRecording();
    }
    // If 'thinking', do nothing until the current process finishes
  }, [listeningState, startRecording, stopRecording]);
  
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

  const isBusy = isGenerating || listeningState === 'thinking';

  const getButtonState = () => {
    if (listeningState === 'listening') return { text: 'Stop Dreaming', variant: 'destructive', icon: <MicOff /> };
    if (listeningState === 'thinking') return { text: 'Thinking...', variant: 'secondary', icon: <LoaderCircle className="animate-spin" /> };
    return { text: 'Start Dreaming', variant: 'default', icon: <Mic /> };
  }

  const {text: buttonText, variant: buttonVariant, icon: buttonIcon} = getButtonState();

  return (
    <div className="flex flex-col h-dvh bg-background text-foreground font-headline overflow-hidden">
      {/* Hidden video element to keep mic active */}
      <video ref={videoRef} className="w-0 h-0" autoPlay muted playsInline />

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
        {images.length === 0 && !isBusy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
            <WandSparkles className="size-16 text-muted-foreground/50 mb-4" />
            <h2 className="text-2xl font-bold">Describe Your Vision</h2>
            <p className="text-muted-foreground max-w-md mt-2">Choose your input method below, speak or type your idea, and an image will appear on the canvas.</p>
          </div>
        )}
        
        {isBusy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/50 backdrop-blur-sm z-30">
            <LoaderCircle className="size-12 text-primary animate-spin mb-4" />
            <p className="text-lg font-medium">
              {listeningState === 'thinking' ? 'Processing your vision...' : 'Dreaming up your image...'}
            </p>
            {typedPrompt && <p className="text-muted-foreground mt-2 max-w-md text-center">"{typedPrompt}"</p>}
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
                  alt={image.prompt}
                  fill
                  className="object-cover rounded-lg"
                  sizes="(max-width: 768px) 50vw, 30vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                  <p className="text-white/90 text-sm line-clamp-2">{image.prompt}</p>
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
                  <Image src={focusedImage.url} alt={focusedImage.prompt} fill className="object-cover" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm mb-1 text-muted-foreground">Your Input</h4>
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
          <TabsContent value="speak" className="mt-4 flex flex-col items-center justify-center gap-4">
             {!hasMicPermission && (
                <Alert variant="destructive" className="w-full">
                  <AlertTitle>Microphone Access Required</AlertTitle>
                  <AlertDescription>
                    Please allow microphone access in your browser settings to use this feature. Refresh the page after granting permission.
                  </AlertDescription>
                </Alert>
             )}
             <Button
                onClick={handleToggleContinuousListen}
                className="w-48 h-12 text-lg"
                variant={buttonVariant as any}
                disabled={listeningState === 'thinking' || !hasMicPermission}
              >
                {buttonIcon}
                <span>{buttonText}</span>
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

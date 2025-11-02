import React, { useState, useCallback } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useApiKey } from '../contexts/ApiKeyContext';
import { mixImages, mixImagesWithBackground, generateProductPhoto, generateProductPhotoWithBackgroundImage, generateVeoPromptFromImage, generateVideo } from '../services/geminiService';
import type { ImageInput, ImageAspectRatio, VeoModel, AspectRatio } from '../types';
import { ImageUploader } from './ImageUploader';
import SelectInput from './SelectInput';
import TextAreaInput from './TextAreaInput';
import Button from './Button';
import { Spinner } from './Spinner';
import { DownloadIcon, MagnifyingGlassIcon, VideoIcon } from './icons';
import { ImagePreviewModal } from './ImagePreviewModal';
import { VideoPreviewModal } from './VideoPreviewModal';


const fileToImageInput = (file: File): Promise<ImageInput> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const [, dataPart] = result.split(';base64,');
      resolve({ data: dataPart, mimeType: file.type });
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

const SettingsSection: React.FC<{ title: string; number: number; children: React.ReactNode; defaultOpen?: boolean; }> = ({ title, number, children, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div className="bg-slate-900 rounded-lg border border-slate-800">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex justify-between items-center p-3 text-left"
                aria-expanded={isOpen}
            >
                <h2 className="text-sm font-bold tracking-wider text-fuchsia-400 uppercase">
                    {number}. {title}
                </h2>
                <i className={`fa-solid fa-chevron-down text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}></i>
            </button>
            {isOpen && (
                <div className="p-3 pt-2">
                    <div className="border-t border-slate-800 pt-4 space-y-4">
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
};

const OptionButton: React.FC<{ label: string; isSelected: boolean; onClick: () => void; }> = ({ label, isSelected, onClick }) => (
    <button
        onClick={onClick}
        className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors duration-200 border ${
            isSelected
                ? 'bg-fuchsia-600/20 border-fuchsia-500 text-fuchsia-300 font-semibold'
                : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-700/80'
        }`}
    >
        {label}
    </button>
);

const VIBE_STYLES: Record<string, string[]> = {
    'Indonesia Vibes: Tempat Terkenal': [
        'Candi Borobudur dengan sunrise/sunset',
        'Gunung Bromo dengan kabut pagi',
        'Pantai Bali (Uluwatu, Tanah Lot, Seminyak)',
        'Monas Jakarta dengan taman',
        'Raja Ampat underwater/pantai',
        'Danau Toba dengan pemandangan',
        'Kawah Ijen dengan blue fire',
        'Nusa Penida (Kelingking Beach)',
        'Labuan Bajo dengan sunset',
        'Taman Mini Indonesia Indah',
    ],
    'Indonesia Vibes: Pernikahan Modern': [
        'Akad nikah modern minimalis',
        'Resepsi outdoor garden Indonesia',
        'Pernikahan adat Jawa modern',
        'Wedding Bali contemporary',
        'Intimate wedding venue Indonesia',
        'Pernikahan rustic Indonesia',
    ],
    'Indonesia Vibes: Budaya & Tradisional': [
        'Batik fashion modern',
        'Kebaya contemporary',
        'Pasar tradisional Indonesia',
        'Kampung wisata',
        'Festival budaya Indonesia',
        'Tarian tradisional modern',
    ],
    'Studio': ['Soft Daylight Studio', 'Pastel Clean', 'High-Key White', 'Low-Key Moody', 'Colorful Gel', 'Industrial Loft'],
    'Kamar Tidur': ['Linen Morning', 'Nightstand Glow', 'Headboard Neutral', 'Wardrobe Corner', 'Cozy Reading Nook'],
    'Kamar Mandi/Vanity': ['Vanity Clean White', 'Terrazzo Fresh', 'Shower Niche', 'Stone Sink', 'Minimalist Concrete'],
    'Ruang Tamu': ['Scandi-Boho Light', 'Textured Wall', 'Shelf Styling', 'Sofa Corner', 'Modern Fireplace'],
    'Dapur / Dining': ['Marble Countertop', 'Wooden Dining Table', 'Modern Kitchen Island', 'Coffee Shop Corner'],
    'Workspace / Belajar': ['Minimalist Desk Setup', 'Cozy Library', 'Tech Workspace', 'Art Studio'],
    'Entryway / Laundry': ['Clean Entryway', 'Modern Laundry Room', 'Shoe Rack Detail'],
    'Urban Clean': ['Rooftop Golden Hour', 'Concrete Wall', 'Parking Lot Lines', 'Stairwell Light', 'Clean Sidewalk'],
    'Kafe': ['Coffee Shop Window', 'Barista Counter', 'Outdoor Cafe Seating', 'Cozy Armchair Corner'],
    'Outdoor Alam': ['Forest Path', 'Beach Sunset', 'Mountain Overlook', 'Field of Flowers'],
};

const MODEL_FACES = ['Random', 'Indonesia', 'Vietnam', 'Korea', 'Jepang', 'Eropa', 'Amerika Latin', 'Timur Tengah'];
const LIGHTING_OPTIONS = ['Random', 'Cahaya Pagi Lembut', 'Sinar Matahari Terbenam Dramatis', 'Siluet Backlight', 'Pencahayaan Studio Profesional', 'Neon Malam Hari', 'Bayangan Tajam Siang Bolong', 'Lampu Gantung Remang'];
const CAMERA_OPTIONS = ['Random', 'Dutch Angle Sinematik', 'Lensa Wide Angle Dinamis', 'Candid dari Jauh (Telephoto)', 'Shot Setengah Badan (Medium)', 'Close-up Wajah Emosional', 'Eye-Level Natural', 'Sudut Rendah (Low Angle) Dramatis'];

interface ImageResult {
  id: number;
  status: 'idle' | 'generating' | 'done' | 'error';
  url?: string;
  error?: string;
  // VEO2 Feature
  base64?: string;
  mimeType?: string;
  videoStatus?: 'idle' | 'generating-prompt' | 'generating-video' | 'done' | 'error';
  videoUrl?: string;
  videoError?: string;
}

const EAImageMixer: React.FC = () => {
    const { t } = useLanguage();
    const { apiKey, isApiKeySet } = useApiKey();
    
    const [imProductImageFile, setImProductImageFile] = useState<File[]>([]);
    const [imProductImage, setImProductImage] = useState<ImageInput | null>(null);
    const [imModelImageFile, setImModelImageFile] = useState<File[]>([]);
    const [imModelImage, setImModelImage] = useState<ImageInput | null>(null);
    const [imBackgroundImageFile, setImBackgroundImageFile] = useState<File[]>([]);
    const [imBackgroundImage, setImBackgroundImage] = useState<ImageInput | null>(null);
    const [modelGender, setModelGender] = useState<'Wanita' | 'Pria'>('Wanita');
    const [modelFace, setModelFace] = useState('Random');
    const [lighting, setLighting] = useState('Random');
    const [camera, setCamera] = useState('Random');
    const [imAspectRatio, setImAspectRatio] = useState<ImageAspectRatio>('9:16');
    const [customPose, setCustomPose] = useState('');
    const [vibeSetting, setVibeSetting] = useState('Indonesia Vibes: Tempat Terkenal');
    const [vibeStyle, setVibeStyle] = useState('Candi Borobudur dengan sunrise/sunset');
    const [customVibe, setCustomVibe] = useState('');
    const [aiCreativity, setAiCreativity] = useState(50);
    const [additionalInstructions, setAdditionalInstructions] = useState('');
    const [isImGenerating, setIsImGenerating] = useState(false);
    const [imResults, setImResults] = useState<ImageResult[]>(
        Array.from({ length: 6 }, (_, i) => ({ id: i, status: 'idle', videoStatus: 'idle' }))
    );
    const [imError, setImError] = useState<string | null>(null);
    const [imPreviewUrl, setImPreviewUrl] = useState<string | null>(null);
    const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

    const handleImProductImageChange = useCallback(async (files: File[]) => {
        setImProductImageFile(files);
        if (files.length > 0) setImProductImage(await fileToImageInput(files[0]));
        else setImProductImage(null);
    }, []);

    const handleImModelImageChange = useCallback(async (files: File[]) => {
        setImModelImageFile(files);
        if (files.length > 0) setImModelImage(await fileToImageInput(files[0]));
        else setImModelImage(null);
    }, []);

    const handleImBackgroundImageChange = useCallback(async (files: File[]) => {
        setImBackgroundImageFile(files);
        if (files.length > 0) setImBackgroundImage(await fileToImageInput(files[0]));
        else setImBackgroundImage(null);
    }, []);

    const handleGenerateVideo = async (resultId: number) => {
        const result = imResults.find(r => r.id === resultId);
        if (!result || !result.url || !result.base64 || !result.mimeType) return;

        setImResults(prev => prev.map(r => r.id === resultId ? { ...r, videoStatus: 'generating-prompt', videoUrl: undefined, videoError: undefined } : r));

        try {
            const imageInput: ImageInput = { data: result.base64, mimeType: result.mimeType };

            // Step 1: Generate VEO prompt
            const veoPrompt = await generateVeoPromptFromImage(apiKey, imageInput);

            setImResults(prev => prev.map(r => r.id === resultId ? { ...r, videoStatus: 'generating-video' } : r));

            // Step 2: Generate Video
            const videoUrl = await generateVideo(
                apiKey,
                {
                    prompt: veoPrompt,
                    imageBase64: imageInput.data,
                    imageMimeType: imageInput.mimeType,
                    model: 'veo-3.1-fast-generate-preview'
                },
                imAspectRatio as AspectRatio,
                true, // enableSound
                '720p', // resolution
                'none', // characterVoice
                'Cinematic' // visualStyle
            );

            setImResults(prev => prev.map(r => r.id === resultId ? { ...r, videoStatus: 'done', videoUrl: videoUrl } : r));

        } catch (err: any) {
            console.error(`Video generation failed for result ${resultId}:`, err);
            const errorMessage = err instanceof Error ? err.message : 'Video generation failed.';
            setImResults(prev => prev.map(r => r.id === resultId ? { ...r, videoStatus: 'error', videoError: errorMessage } : r));
        }
    };
    
    const handleGenerateMix = async () => {
        if (!isApiKeySet || !imProductImage) {
            setImError(!isApiKeySet ? t('apiKeyMissingError') : "Silakan unggah gambar produk.");
            return;
        }
        setIsImGenerating(true);
        setImError(null);
        setImResults(Array.from({ length: 6 }, (_, i) => ({ id: i, status: 'generating', videoStatus: 'idle' })));

        try {
            const promptParts: string[] = [];
            
            if (imModelImage) {
                promptParts.push(`A high-end photorealistic image of a model, whose appearance must be identical to the uploaded model image.`);
                promptParts.push(`The model is wearing the uploaded product.`);
            } else {
                promptParts.push(`A high-end photorealistic image of a ${modelFace !== 'Random' ? modelFace : ''} ${modelGender} model wearing the uploaded product.`);
            }

            if (!imBackgroundImage) {
                const finalVibe = customVibe.trim() || vibeStyle;
                promptParts.push(`The setting is ${finalVibe}, within a ${vibeSetting.replace('Indonesia Vibes: ','')} environment.`);
            } else {
                promptParts.push(`The setting is the provided background image.`);
            }
            
            if (camera !== 'Random' && !customPose) promptParts.push(`Default camera shot: ${camera}.`);
            if (lighting !== 'Random') promptParts.push(`Lighting: ${lighting}.`);

            const temperature = 0.7 + (aiCreativity / 100) * 0.6;
            promptParts.push(`Artistic interpretation temperature should be around ${temperature.toFixed(2)}.`);
            
            if (additionalInstructions.trim()) {
                promptParts.push(`Additional instructions: ${additionalInstructions.trim()}`);
            }
            
            const basePrompt = promptParts.join(' ');

            const poseVariations = [
                "Full body shot, professional model standing pose, looking at the camera with a slight smile.",
                "Medium shot, model with a natural walking motion, candid style, looking slightly away from the camera.",
                "Close-up shot focusing on the product's details and texture, model is interacting with the product naturally (e.g., touching the fabric).",
                "Candid lifestyle shot, model leaning against a textured wall, relaxed expression, one hand in pocket.",
                "Dynamic shot, model doing a gentle twirl or mid-stride, capturing the movement of the clothing.",
                "Sitting pose on a minimalist stool or step, looking thoughtful and elegant, three-quarter view.",
            ];

            const generationPromises = poseVariations.map(poseVariation => {
                const finalPrompt = `${basePrompt} Specific instruction for this image: ${customPose.trim() || poseVariation}`;

                if (imBackgroundImage) {
                    if (imModelImage) {
                        return mixImagesWithBackground(apiKey, imModelImage, imProductImage!, imBackgroundImage, finalPrompt, imAspectRatio);
                    } else {
                        return generateProductPhotoWithBackgroundImage(apiKey, imProductImage!, imBackgroundImage, finalPrompt, imAspectRatio);
                    }
                } else {
                    if (imModelImage) {
                        return mixImages(apiKey, imModelImage, imProductImage!, finalPrompt, imAspectRatio);
                    } else {
                        return generateProductPhoto(apiKey, imProductImage!, finalPrompt, imAspectRatio);
                    }
                }
            });

            const results = await Promise.allSettled(generationPromises);

            const newResults: ImageResult[] = results.map((result, index) => {
                if (result.status === 'fulfilled') {
                    return {
                        id: index,
                        status: 'done',
                        url: `data:${result.value.mimeType};base64,${result.value.data}`,
                        base64: result.value.data,
                        mimeType: result.value.mimeType,
                        videoStatus: 'idle',
                    };
                } else {
                    console.error(`Generation failed for variation ${index + 1}:`, result.reason);
                    return {
                        id: index,
                        status: 'error',
                        error: result.reason instanceof Error ? result.reason.message : 'Generation failed.',
                        videoStatus: 'idle',
                    };
                }
            });

            setImResults(newResults);

        } catch (err: any) {
            setImError(err.message || 'An unknown error occurred during generation setup.');
            setImResults(Array.from({ length: 6 }, (_, i) => ({ id: i, status: 'error', error: 'Setup failed', videoStatus: 'idle' })));
        } finally {
            setIsImGenerating(false);
        }
    };
    
    return (
        <div className="h-full flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <aside className="lg:col-span-5 xl:col-span-4 space-y-4 lg:h-full lg:overflow-y-auto lg:pr-4">
                        <SettingsSection title="Aset & Model" number={1} defaultOpen>
                            <div className="grid grid-cols-2 gap-4">
                                <ImageUploader files={imProductImageFile} onFilesChange={handleImProductImageChange} label="Unggah Produk" />
                                <ImageUploader files={imModelImageFile} onFilesChange={handleImModelImageChange} label="Unggah Model (Opsional)" />
                            </div>
                            {!imModelImage && (
                                <div className="flex items-center gap-2 p-1 bg-slate-800/70 rounded-lg">
                                    {(['Wanita', 'Pria'] as const).map(g => (
                                        <button key={g} onClick={() => setModelGender(g)} className={`w-full py-1.5 text-sm font-semibold rounded-md transition-colors ${modelGender === g ? 'bg-slate-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>
                                            {g}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </SettingsSection>

                        <SettingsSection title="Wajah Model" number={2}>
                            <div className="grid grid-cols-2 gap-2">
                                {MODEL_FACES.map(face => <OptionButton key={face} label={face} isSelected={modelFace === face} onClick={() => setModelFace(face)} />)}
                            </div>
                        </SettingsSection>
                        
                        <SettingsSection title="Latar Belakang (Opsional)" number={3}>
                            <ImageUploader files={imBackgroundImageFile} onFilesChange={handleImBackgroundImageChange} label={t('imBackgroundImageLabel')} />
                        </SettingsSection>
                        
                        <SettingsSection title="Vibe Konten" number={4}>
                            <fieldset disabled={!!imBackgroundImage} className="space-y-3">
                                <SelectInput
                                    label="Kategori Vibe"
                                    value={vibeSetting}
                                    onChange={(val) => { setVibeSetting(val); setVibeStyle(VIBE_STYLES[val][0]); }}
                                    options={Object.keys(VIBE_STYLES).map(key => ({ value: key, label: key }))}
                                />
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                                    {VIBE_STYLES[vibeSetting].map(style => <OptionButton key={style} label={style} isSelected={vibeStyle === style && !customVibe} onClick={() => { setVibeStyle(style); setCustomVibe(''); }} />)}
                                </div>
                                <TextAreaInput id="custom-vibe-input" label="" value={customVibe} onChange={setCustomVibe} placeholder="Atau ketik vibe kustom di sini..." rows={2} />
                            </fieldset>
                        </SettingsSection>
                        
                        <SettingsSection title="Pencahayaan" number={5}>
                            <div className="grid grid-cols-2 gap-2">
                                {LIGHTING_OPTIONS.map(opt => <OptionButton key={opt} label={opt} isSelected={lighting === opt} onClick={() => setLighting(opt)} />)}
                            </div>
                        </SettingsSection>
                        
                        <SettingsSection title="Kamera & Lensa" number={6}>
                            <div className="grid grid-cols-2 gap-2">
                                {CAMERA_OPTIONS.map(opt => <OptionButton key={opt} label={opt} isSelected={camera === opt} onClick={() => setCamera(opt)} />)}
                            </div>
                        </SettingsSection>

                        <SettingsSection title="Pengaturan Lanjutan" number={7}>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-2">Rasio Aspek</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <OptionButton label="9:16 (TikTok)" isSelected={imAspectRatio === '9:16'} onClick={() => setImAspectRatio('9:16')} />
                                        <OptionButton label="16:9 (YouTube)" isSelected={imAspectRatio === '16:9'} onClick={() => setImAspectRatio('16:9')} />
                                    </div>
                                </div>
                                <TextAreaInput id="custom-pose-input" label="Pose Kustom (Opsional)" value={customPose} onChange={setCustomPose} placeholder="Override pose AI, mis: 'model duduk di tangga'" rows={2} />

                                <div className="bg-slate-800/60 p-4 rounded-lg">
                                    <label className="block text-sm font-medium text-slate-400 mb-2">Kreativitas AI</label>
                                    <input type="range" min="0" max="100" value={aiCreativity} onChange={e => setAiCreativity(parseInt(e.target.value, 10))} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-fuchsia-500" />
                                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                                        <span>Setia pada Instruksi</span>
                                        <span>Sangat Kreatif</span>
                                    </div>
                                </div>
                                <TextAreaInput id="additional-instructions-input" label="Instruksi Tambahan" value={additionalInstructions} onChange={setAdditionalInstructions} placeholder="e.g., tambahkan tas belanja di tangan model..." rows={3} />
                            </div>
                        </SettingsSection>

                    </aside>
                    <main className="lg:col-span-7 xl:col-span-8 space-y-4">
                        {imError && <div className="text-sm text-red-400 bg-red-900/20 p-3 rounded-md border border-red-500/30">{imError}</div>}
                        <Button onClick={handleGenerateMix} disabled={isImGenerating || !imProductImage} className="w-full !text-lg !py-3">
                            {isImGenerating ? <><Spinner /> Menghasilkan...</> : 'Generate 6 Gambar'}
                        </Button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                            {imResults.map(result => (
                                <div key={result.id} className="bg-slate-900 rounded-lg flex flex-col gap-2 p-2 border border-slate-800 shadow-lg transition-all duration-300 hover:shadow-2xl hover:shadow-fuchsia-500/10 hover:border-fuchsia-500/30">
                                    <div className="aspect-square w-full bg-black rounded-md flex items-center justify-center relative group overflow-hidden">
                                        {result.status === 'generating' && <Spinner className="w-8 h-8" />}
                                        {result.status === 'error' && <p className="text-xs text-red-400 text-center p-2">{result.error}</p>}
                                        {result.status === 'done' && result.url && (
                                            <>
                                                <img src={result.url} alt={`Generated image ${result.id + 1}`} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                                                    <Button onClick={() => setImPreviewUrl(result.url!)} size="sm"><MagnifyingGlassIcon className="w-4 h-4" /></Button>
                                                    <a href={result.url} download={`generated_image_${result.id}_${Date.now()}.png`}><Button size="sm" variant="secondary"><DownloadIcon className="w-4 h-4" /></Button></a>
                                                </div>
                                            </>
                                        )}
                                        {result.status === 'idle' && (
                                            <div className="text-center text-slate-700 p-2">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M19 14.5v5.25c0 .621-.504 1.125-1.125 1.125H6.125c-.621 0-1.125-.504-1.125-1.125V14.5m14-11.396c.251.023.501.05.75.082M4.5 5.438a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L14.25 14.5" /></svg>
                                            </div>
                                        )}
                                    </div>

                                    {/* Video Section */}
                                    {result.status === 'done' && (
                                        <div className="w-full">
                                            {result.videoStatus === 'idle' && (
                                                <Button onClick={() => handleGenerateVideo(result.id)} size="sm" className="w-full justify-center" disabled={isImGenerating}>
                                                    <VideoIcon className="w-4 h-4" /> Generate Video VEO2
                                                </Button>
                                            )}
                                            { (result.videoStatus === 'generating-prompt' || result.videoStatus === 'generating-video') && (
                                                <Button size="sm" className="w-full justify-center" disabled>
                                                    <Spinner className="w-4 h-4" /> {result.videoStatus === 'generating-prompt' ? 'Buat Prompt...' : 'Render Video...'}
                                                </Button>
                                            )}
                                            {result.videoStatus === 'done' && result.videoUrl && (
                                                <div className="grid grid-cols-2 gap-2">
                                                    <Button onClick={() => setVideoPreviewUrl(result.videoUrl!)} size="sm" variant="secondary" className="w-full justify-center">
                                                        <MagnifyingGlassIcon className="w-4 h-4" /> Preview Video
                                                    </Button>
                                                     <a href={result.videoUrl} download={`generated_video_${result.id}_${Date.now()}.mp4`} className="w-full">
                                                        <Button size="sm" variant="secondary" className="w-full justify-center"><DownloadIcon className="w-4 h-4" /> Download MP4</Button>
                                                    </a>
                                                </div>
                                            )}
                                            {result.videoStatus === 'error' && (
                                                <div className="text-xs text-red-400 text-center p-1 bg-red-900/20 rounded">
                                                   Video Gagal: {result.videoError}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </main>
                </div>
            </div>
            <ImagePreviewModal isOpen={!!imPreviewUrl} onClose={() => setImPreviewUrl(null)} imageUrl={imPreviewUrl} />
            <VideoPreviewModal isOpen={!!videoPreviewUrl} onClose={() => setVideoPreviewUrl(null)} videoUrl={videoPreviewUrl} />
        </div>
    );
};

export default EAImageMixer;

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Image as ImageIcon, Loader2, Sparkles, X, Globe, Video, Camera, StopCircle, FileText, LogOut, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from './supabaseClient';
import Auth from './components/Auth';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || (typeof process !== 'undefined' ? process.env.GEMINI_API_KEY : '');
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const resizeImage = async (base64: string, maxWidth: number = 1024): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = (height / width) * maxWidth;
          width = maxWidth;
        } else {
          width = (width / height) * maxWidth;
          height = maxWidth;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
    };
    img.src = `data:image/jpeg;base64,${base64}`;
  });
};

const formatError = (err: any): string => {
  let msg = err.message || "";
  
  try {
    if (msg.includes('{')) {
      const start = msg.indexOf('{');
      const end = msg.lastIndexOf('}') + 1;
      const jsonStr = msg.substring(start, end);
      const parsed = JSON.parse(jsonStr);
      if (parsed.error && parsed.error.message) {
        msg = parsed.error.message;
      }
    }
  } catch (e) {
    // Ignore parse error
  }

  if (msg.includes("limit: 0")) {
    return "This AI feature is currently restricted by Google in your region (Jordan) for the free tier. To enable this, you may need to use a VPN or upgrade to a paid Gemini API key.";
  }

  return msg || "An unexpected error occurred.";
};

const DualText = ({ ar, en, className = "", arClass = "text-[1.5em] leading-relaxed", enClass = "text-[0.85em] opacity-80 mt-1 font-sans block", direction = "col" }: { ar: string, en: string, className?: string, arClass?: string, enClass?: string, direction?: "col" | "row" | "row-between" }) => (
  <span className={`flex ${direction === 'col' ? 'flex-col' : direction === 'row-between' ? 'flex-row items-center justify-between w-full flex-wrap gap-4' : 'flex-row items-baseline gap-x-3 flex-wrap'} ${className}`}>
    <span className={arClass} dir="rtl">{ar}</span>
    <span className={`${enClass} ${direction !== 'col' ? '!mt-0' : ''}`} dir="ltr">{en}</span>
  </span>
);

const t = {
  title: { ar: "المنير للبصريات", en: "Al Moneer Opticals" },
  subtitle: { ar: "مستشار أزياء الذكاء الاصطناعي", en: "AI Fashion Consultant" },
  heading: { ar: "اكتشف إطارك المثالي", en: "Discover Your Perfect Frame" },
  description: {
    ar: "سجل مقطع فيديو تنظر فيه إلى الكاميرا ثم تدير رأسك إلى اليمين وتعود ثم إلى اليسار للحصول على قياسات دقيقة للوجه. لن تتمكن من رؤية ما تقوم بتسجيله حتى تنتهي، ثم يمكنك رؤية الفيديو بأكمله.",
    en: "Record a video looking at the camera then turning your head to the right and back then to the left for precise facial measurements (IPD & Face Width). You will not be able to see what you are recording till you finish, then you can see the whole video."
  },
  privacyNotice: {
    ar: "تنبيه الخصوصية: نحن لا نحفظ مقطع الفيديو الخاص بوجهك. يبقى الفيديو على جهازك فقط ولن يتم حفظه في أي مكان آخر لأسباب تتعلق بالخصوصية. يمكنك اختيار حفظ التوصيات الناتجة فقط إذا رغبت في ذلك.",
    en: "Privacy Notice: We do not save the video of your face. It remains on your device only and will not be saved anywhere for privacy reasons. You can choose to save the resulting recommendations only if you wish."
  },
  dragDrop: { ar: "اسحب وأفلت مقطع الفيديو", en: "Drag and drop your video" },
  browse: { ar: "أو انقر للتصفح من جهازك", en: "or click to browse from your device" },
  selectVideo: { ar: "اختر فيديو", en: "Select Video" },
  captureVideo: { ar: "تسجيل فيديو", en: "Record Video" },
  stopRecording: { ar: "إيقاف التسجيل", en: "Stop Recording" },
  consulting: { ar: "جاري تحليل الفيديو...", en: "Analyzing Video..." },
  analyze: { ar: "تحليل وتنظيم", en: "Analyze & Curate" },
  analyzing: { ar: "جاري تحليل بنية الوجه...", en: "Analyzing facial architecture..." },
  waiting: {
    ar: "ستظهر استشارتك المخصصة أو قياساتك هنا بمجرد تحليل الفيديو.",
    en: "Your bespoke consultation or measurements will appear here once your video is analyzed."
  },
  errorVideo: { ar: "فشلت معالجة الفيديو. يرجى محاولة تسجيل فيديو أقصر (أقل من 50 ميغابايت).", en: "Failed to process video. Please try a shorter video (under 50MB)." },
  errorAnalysis: { ar: "حدث خطأ أثناء التحليل.", en: "An error occurred during analysis." },
  noAnalysis: { ar: "لم يتم تقديم تحليل.", en: "No analysis provided." },
  cameraError: { ar: "تعذر الوصول إلى الكاميرا. يرجى التحقق من الأذونات.", en: "Could not access camera. Please check permissions." },
  measurements: { ar: "قياسات الوجه", en: "Facial Measurements" },
  ipd: { ar: "المسافة بين الحدقتين", en: "Pupillary Distance (IPD)" },
  faceWidth: { ar: "عرض الوجه", en: "Face Width" },
  keyframes: { ar: "الإطارات الرئيسية", en: "Key Frames" },
  frontView: { ar: "العرض الأمامي", en: "Front View" },
  leftProfile: { ar: "الجانب الأيسر", en: "Left Profile" },
  rightProfile: { ar: "الجانب الأيمن", en: "Right Profile" },
  optionalInfo: { ar: "معلومات إضافية (اختياري)", en: "Optional Information" },
  selectRx: { ar: "اختر ملف الوصفة", en: "Select Prescription File" },
  manualIpd: { ar: "مسافة حدقة العين (IPD) - إذا كنت تعرفها", en: "Pupillary Distance (IPD) - If known" },
  ipdLabel: { ar: "المسافة بين الحدقتين (IPD)", en: "Known IPD (mm)" },
  prescriptionLabel: { ar: "الوصفة الطبية", en: "Prescription" },
  analysisSummary: { ar: "تحليل الوجه التفصيلي", en: "Detailed Facial Architecture Analysis" },
  recommendedFrames: { ar: "مجموعة النظارات المختارة لك بعناية", en: "Your Curated Eyewear Collection" },
  shopVisitRemark: { 
    ar: "تفضل بزيارة فرعنا لتجربة هذه النظارات الرائعة على أرض الواقع! ما عليك سوى تزويد موظفينا ببريدك الإلكتروني المستخدم لتسجيل الدخول، وسيقوم فريقنا بمساعدتك في تجربة جميع الموديلات الموصى بها.",
    en: "Visit our shop to experience these stunning frames in person! Simply provide our staff with your login email address, and our team will assist you in trying on all your recommended models."
  },
  discountBonus: {
    ar: "تهانينا! لقد حصلت على خصم 5% لاستخدامك مستشار الذكاء الاصطناعي الخاص بنا. أظهر هذه الصفحة في المحل للمطالبة بخصمك.",
    en: "Congratulations! You've earned a 5% discount for using our AI Stylist. Show this page at the shop to claim your bonus."
  },
  logout: { ar: "تسجيل الخروج", en: "Log Out" },
  tryOnInstruction: {
    ar: "قم بتحميل الصور الموصى بها واضغط على هذا الرابط للقيام بتجربة افتراضية:",
    en: "Upload the recommended images and click on this link to do a try on:"
  },
  downloadFrame: { ar: "تحميل صورة الإطار", en: "Download Frame Image" }
};

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [videoResult, setVideoResult] = useState<any>(null);
  const [error, setError] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  
  // Optional info state
  const [manualIpd, setManualIpd] = useState<string>('');
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  
  // Camera state
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15 }
        }, 
        audio: false 
      });
      setStream(mediaStream);
      setIsCapturing(true);
      setError(null);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError(t.cameraError);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
    setIsRecording(false);
  };

  const startRecording = () => {
    if (!stream) return;
    
    chunksRef.current = [];
    const mediaRecorder = new MediaRecorder(stream, { 
      mimeType: 'video/webm',
      videoBitsPerSecond: 250000 // 250 kbps to keep file size small and processing fast
    });
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const recordedFile = new File([blob], 'recorded-video.webm', { type: 'video/webm' });
      setFile(recordedFile);
      setPreviewUrl(URL.createObjectURL(recordedFile));
      setIsVideo(true);
      setResult(null);
      setVideoResult(null);
      stopCamera();
    };

    mediaRecorderRef.current = mediaRecorder;
    mediaRecorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setIsVideo(selectedFile.type.startsWith('video/'));
      setResult(null);
      setVideoResult(null);
      setError(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const selectedFile = e.dataTransfer.files?.[0];
    if (selectedFile && (selectedFile.type.startsWith('image/') || selectedFile.type.startsWith('video/'))) {
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setIsVideo(selectedFile.type.startsWith('video/'));
      setResult(null);
      setVideoResult(null);
      setError(null);
    }
  };

  const clearVideo = () => {
    setFile(null);
    setPreviewUrl(null);
    setIsVideo(false);
    setResult(null);
    setVideoResult(null);
    setError(null);
    setSaveSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const saveFaceAnalysis = async () => {
    if (!session?.user?.id || !videoResult) return;
    
    const ipd = videoResult.measurements?.estimated_mm?.ipd || null;
    
    const { error } = await supabase
      .from('profiles')
      .upsert({ 
        id: session.user.id,
        face_analysis_raw: videoResult,
        ipd_measurement: ipd ? parseFloat(ipd) : null
      });
      
    if (error) throw error;
  };

  const saveRecommendations = async () => {
    if (!session?.user?.id || !videoResult?.recommendations) return;
    
    const recommendations = videoResult.recommendations.map((rec: any) => ({
      user_id: session.user.id,
      frame_name: rec.model_name || 'Unknown Frame',
      reasoning: `English:\n${rec.pitch_en}\n\nArabic:\n${rec.pitch_ar}`,
      image_url: rec.image_url || null
    }));
    
    const { error } = await supabase
      .from('recommendations')
      .insert(recommendations);
      
    if (error) throw error;
  };

  const handleSaveResults = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await saveFaceAnalysis();
      await saveRecommendations();
      setSaveSuccess(true);
    } catch (err: any) {
      console.error('Failed to save results:', err);
      setError(err.message || 'Failed to save results.');
    } finally {
      setIsSaving(false);
    }
  };

  const downloadImage = async (url: string, filename: string) => {
    try {
      const response = await fetch(url, { referrerPolicy: 'no-referrer' });
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Failed to download image:", err);
      // Fallback to opening in new tab if fetch fails
      window.open(url, '_blank');
    }
  };

  const extractFramesFromVideo = async (videoFile: File, frameCount: number = 8): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(videoFile);
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      
      video.onloadedmetadata = async () => {
        try {
          const duration = video.duration;
          if (!duration || isNaN(duration) || duration === Infinity) {
            URL.revokeObjectURL(url);
            reject(new Error("Invalid video duration"));
            return;
          }

          const frames: any[] = [];
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          const targetWidth = 640;
          const targetHeight = (video.videoHeight / video.videoWidth) * targetWidth;
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const safeFrameCount = Math.max(2, frameCount);

          for (let i = 0; i < safeFrameCount; i++) {
            const time = (duration / (safeFrameCount - 1)) * i;
            video.currentTime = Math.min(time, duration - 0.1);
            
            await new Promise((r, rej) => {
              const timeout = setTimeout(() => {
                video.removeEventListener('seeked', onSeeked);
                rej(new Error(`Frame extraction timed out at ${time}s`));
              }, 5000); // 5 second timeout per frame

              const onSeeked = () => {
                clearTimeout(timeout);
                video.removeEventListener('seeked', onSeeked);
                ctx?.drawImage(video, 0, 0, targetWidth, targetHeight);
                frames.push({
                  inlineData: {
                    data: canvas.toDataURL('image/jpeg', 0.7).split(',')[1],
                    mimeType: 'image/jpeg'
                  }
                });
                r(null);
              };
              video.addEventListener('seeked', onSeeked);
            });
          }
          URL.revokeObjectURL(url);
          resolve(frames);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Failed to load video for frame extraction"));
      };
    });
  };

  const analyzeVideo = async () => {
    if (!file) return;
    
    // Check file size (limit to 50MB)
    if (file.size > 50 * 1024 * 1024) {
      setError(t.errorVideo);
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      if (!ai) {
        setError("AI configuration is missing. Please check your API key.");
        return;
      }
      // Fetch inventory data directly before analysis
      let inventoryCsv = '';
      const { data: inventoryData, error: inventoryError } = await supabase.from('inventory').select('*');
      
      if (inventoryError) {
        console.error("Failed to fetch inventory:", inventoryError);
        throw new Error("Failed to load inventory data.");
      } else if (inventoryData && inventoryData.length > 0) {
        const headers = Object.keys(inventoryData[0]).join(',');
        const rows = inventoryData.map((row: any) => Object.values(row).map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        inventoryCsv = `${headers}\n${rows}`;
      } else {
        throw new Error("Inventory is empty.");
      }

      let videoParts: any[] = [];
      
      // If video is large, extract frames instead of sending the whole video
      if (isVideo && file.size > 15 * 1024 * 1024) {
        setProcessingStatus("Extracting frames for analysis...");
        videoParts = await extractFramesFromVideo(file);
      } else {
        setProcessingStatus("Reading file data...");
        const base64String = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            if (result) resolve(result.split(',')[1]);
            else reject(new Error("Failed to read file"));
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        videoParts = [{
          inlineData: {
            data: base64String,
            mimeType: file.type,
          },
        }];
      }

      let prescriptionPart = null;
      if (prescriptionFile) {
        try {
          const rxBase64 = await new Promise<string>((resolve, reject) => {
            const rxReader = new FileReader();
            rxReader.onloadend = () => resolve((rxReader.result as string).split(',')[1]);
            rxReader.onerror = reject;
            rxReader.readAsDataURL(prescriptionFile);
          });
          prescriptionPart = {
            inlineData: {
              data: rxBase64,
              mimeType: prescriptionFile.type,
            }
          };
        } catch (e) {
          console.warn("Failed to read prescription file", e);
        }
      }

      let prompt = '';
      let config: any = {};

      const inventorySource = `Inventory Source\n- Live Inventory Data:\n\`\`\`csv\n${inventoryCsv}\n\`\`\``;

      const extraInfo = [];
      if (manualIpd) {
        extraInfo.push(`User's Known IPD: ${manualIpd}mm. IMPORTANT: You MUST use this exact value for the IPD measurement instead of estimating it from the face scan.`);
      }
      if (prescriptionFile) {
        extraInfo.push(`User's Prescription is attached. 
        - Analyze the prescription for IPD (Pupillary Distance). If found, use it as the primary measurement.
        - Analyze the lens strength (Sphere/SPH and Cylinder/CYL). 
        - If the prescription is high (e.g., SPH > +/- 4.00 or CYL > +/- 2.00), you MUST prioritize thicker frames (like acetate) and avoid thin metal frames or oversized lenses, as the lenses will be too thick and heavy. Explain this choice in your analysis summary.`);
      }
      const extraInfoText = extraInfo.length > 0 ? `\n\nAdditional User Information:\n${extraInfo.join('\n')}` : '';

      if (isVideo) {
        const isFrameSequence = videoParts.length > 1;
        const videoContext = isFrameSequence 
          ? "The attached images are 12 frames evenly sampled from a video of the user's face."
          : "Analyze the attached video to identify key facial landmarks for the user.";

        prompt = `You are an elite Luxury Fashion Consultant and Computer Vision expert at "Al Moneer Opticals". 
            
${videoContext}

Task:
1. Perform a deep, multi-dimensional "Facial Architecture Scan". Analyze bone structure, symmetry, skin undertones, and precise dimensions (Face Width & IPD).
2. Prescription Analysis (if attached): Extract the IPD and lens strength (SPH/CYL). If the prescription is high (SPH > +/- 4.00 or CYL > +/- 2.00), prioritize thicker acetate frames and avoid thin metal or oversized lenses to manage lens thickness and weight.
3. Identify and extract the specific timestamps (or frame indices if frames are provided) for three clear views: Front View, Left Profile, Right Profile.
4. Curate a bespoke eyewear collection from the live inventory. Your recommendations must be persuasive, sales-oriented, and deeply rooted in the user's unique facial geometry and optical needs.

CRITICAL SELECTION CRITERIA:
- PROPORTION: Match frame width to face width for a balanced, high-end look.
- OPTICAL PRECISION: Ensure the IPD aligns with the frame's optical center for maximum comfort.
- AESTHETIC HARMONY: Contrast face shape with frame shape (e.g., angular frames for soft features).
- MATERIAL LUXURY: Recommend materials (Acetate, Titanium, etc.) based on the user's perceived style and skin tone.
- OPTICAL FEASIBILITY: Ensure the frame can accommodate the user's prescription strength.

${inventorySource}${extraInfoText}

Technical Requirements:
- Calculate IPD and Face Width with scientific precision.
- If a reference object is present, use it. Otherwise, use standard biometric averages.

Output Format (JSON):
{
  "measurements": {
    "ipd_pixels": "number",
    "face_width_pixels": "number",
    "estimated_mm": { "ipd": "number", "face_width": "number" }
  },
  "extracted_frames": {
    "front_view_timestamp": "string",
    "left_side_timestamp": "string",
    "right_side_timestamp": "string"
  },
  "analysis_summary": {
    "en": "A sophisticated, elaborate, and sales-focused analysis of the user's facial architecture, highlighting their best features and explaining the logic behind the upcoming recommendations in a luxury boutique tone.",
    "ar": "تحليل متطور ومفصل ومركز على المبيعات لبنية وجه المستخدم، يسلط الضوء على أفضل ميزاته ويشرح المنطق وراء التوصيات القادمة بأسلوب بوتيك فاخر."
  },
  "recommendations": [
    {
      "model_name": "string",
      "pitch_en": "An elaborate, persuasive, and expert pitch explaining why this specific frame is a masterpiece for the user's face. Focus on style, fit, and the 'wow' factor.",
      "pitch_ar": "عرض مفصل ومقنع وخبير يشرح لماذا يعتبر هذا الإطار المحدد تحفة فنية لوجه المستخدم. ركز على الأسلوب والملاءمة وعامل الإبهار.",
      "image_url": "string"
    }
  ]
}

IMPORTANT: The analysis_summary and pitch MUST be elaborate (at least 3-4 sentences each). Use a luxury, expert, and highly persuasive tone. Output in BOTH English and Arabic. Do NOT mention the specific IPD (Pupillary Distance) measurement value in the text; use it only for your internal selection logic.`;
        config.responseMimeType = "application/json";
      } else {
        prompt = `You are the elite "Al Moneer Opticals" AI Fashion Stylist. Your goal is to perform a deep facial analysis and curate a high-end eyewear collection from the live inventory.

${inventorySource}${extraInfoText}

Process:
1. Deep Analysis: Identify face shape (Oval, Round, Square, Heart, Diamond), skin undertones, and facial architecture.
2. Prescription Analysis (if attached): Extract the IPD and lens strength (SPH/CYL). If the prescription is high (SPH > +/- 4.00 or CYL > +/- 2.00), prioritize thicker acetate frames and avoid thin metal or oversized lenses to manage lens thickness and weight.
3. Strategic Curation: Reason which frame shapes, colors, and materials provide the ultimate aesthetic balance and luxury appeal, ensuring optical feasibility for the user's prescription.
4. Expert Selection: Choose the 3 most stunning matches.

Output Format:
- Face Analysis: A sophisticated, elaborate, and flattering description of the user's facial architecture and features in BOTH English and Arabic (at least 2 paragraphs each). Use a luxury boutique tone.
- Top 3 Recommendations: For each, provide:
  - [Model Name/ID]
  - The Pitch: An elaborate, persuasive, and expert explanation of why this specific frame is a masterpiece for the user. Focus on style, fit, and the 'wow' factor in BOTH English and Arabic (at least 2 paragraphs each).
  - Image: Include the image of the frame using Markdown image syntax \`![Model Name](Image URL)\`.

Tone:
Expert, luxury-boutique, persuasive, and highly professional.

IMPORTANT: You MUST provide all descriptive text, analysis, and pitches in BOTH English and Arabic within your Markdown output. Make the content elaborate and sales-focused. Do NOT mention the specific IPD (Pupillary Distance) measurement value in the text; use it only for your internal selection logic.`;
      }

      const parts: any[] = [
        { text: prompt },
        ...videoParts,
      ];

      if (prescriptionPart) {
        parts.push({ text: "Prescription Document:" });
        parts.push(prescriptionPart);
      }

      setProcessingStatus("Consulting AI expert...");
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-preview',
        contents: [
          {
            role: 'user',
            parts: parts,
          },
        ],
        config,
      });

      if (isVideo) {
        try {
          const parsedResult = JSON.parse(response.text || '{}');
          setVideoResult(parsedResult);
        } catch (e) {
          setVideoResult(null);
          setResult(response.text || t.noAnalysis);
        }
      } else {
        setResult(response.text || t.noAnalysis);
      }
    } catch (err: any) {
      console.error(err);
      const errorMessage = formatError(err);
      const isQuotaError = err.status === 429 || 
                          errorMessage.toLowerCase().includes('quota') || 
                          errorMessage.toLowerCase().includes('exhausted') ||
                          errorMessage.toLowerCase().includes('rate limit');

      if (isQuotaError) {
        setError(`AI Limit Reached: ${errorMessage || "Please wait 60 seconds and try again."}`);
      } else {
        setError(`Error: ${errorMessage || t.errorAnalysis}`);
      }
    } finally {
      setIsAnalyzing(false);
      setProcessingStatus(null);
    }
  };

  return (
    <div className="min-h-screen bg-tech-bg text-white font-sans selection:bg-tech-cyan/30 dot-grid" dir="rtl">
      {!ai && (
        <div className="bg-amber-950/30 border-b border-amber-500/30 p-4 text-amber-400 text-center font-medium">
          <div className="max-w-4xl mx-auto flex items-center justify-center gap-3">
            <X className="w-5 h-5 rotate-45" />
            <DualText 
              ar="تنبيه: مفتاح Gemini API مفقود. يرجى ضبط VITE_GEMINI_API_KEY في إعدادات Netlify." 
              en="Warning: Gemini API key is missing. Please set VITE_GEMINI_API_KEY in Netlify settings." 
              arClass="text-sm"
              enClass="text-xs opacity-80 block"
            />
          </div>
        </div>
      )}
      <header className="border-b border-white/10 bg-black/40 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <img src="https://i.imgur.com/zpJPuWC.png" alt="Al Moneer Opticals" className="h-[100px] sm:h-[120px] w-auto object-contain drop-shadow-[0_0_15px_rgba(0,242,255,0.3)]" referrerPolicy="no-referrer" />
            <h1 className="text-2xl sm:text-3xl font-bold font-display glow-text">
              <DualText ar={t.title.ar} en={t.title.en} />
            </h1>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-sm font-medium text-slate-400 hidden sm:block">
              <DualText ar={t.subtitle.ar} en={t.subtitle.en} />
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-red-400 hover:text-white bg-red-950/20 hover:bg-red-600 border border-red-500/20 rounded-xl transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">
                <DualText ar={t.logout.ar} en={t.logout.en} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 flex flex-col gap-12">
        <div className="space-y-8">
          <div className="relative w-full h-64 sm:h-80 rounded-[2.5rem] overflow-hidden shadow-[0_0_50px_rgba(0,242,255,0.1)] mb-10 border border-white/10">
            <img 
              src="https://images.unsplash.com/photo-1577803645773-f96470509666?auto=format&fit=crop&q=80&w=1200" 
              alt="Stylish eyewear" 
              className="w-full h-full object-cover opacity-80"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-tech-bg via-tech-bg/40 to-transparent flex items-end p-10">
              <div className="text-white">
                <h3 className="text-4xl font-bold mb-2 font-display glow-text">رؤية جديدة، أناقة فريدة</h3>
                <p className="text-xl opacity-70 font-sans tracking-wide">A new vision, unique elegance</p>
              </div>
            </div>
          </div>

          <div className="tech-panel p-8 md:p-10">
            <h2 className="text-4xl font-bold mb-6 text-white leading-tight font-display">
              <DualText ar={t.heading.ar} en={t.heading.en} direction="row-between" enClass="text-[0.85em] text-tech-cyan font-sans font-bold" />
            </h2>
            <div className="text-slate-300 leading-relaxed whitespace-pre-wrap text-lg mb-6">
              <DualText ar={t.description.ar} en={t.description.en} />
            </div>
            <div className="text-red-400 font-bold leading-relaxed whitespace-pre-wrap text-base mb-8 p-4 bg-red-950/20 border border-red-500/20 rounded-2xl">
              <DualText ar={t.privacyNotice.ar} en={t.privacyNotice.en} arClass="text-[1.1em]" enClass="text-[0.85em] opacity-90 mt-1 font-sans block" />
            </div>
            <div className="w-full max-w-2xl mx-auto rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-black/60 aspect-video">
              <iframe 
                src="https://drive.google.com/file/d/1oPsgAM-sX7-cDpCWxZlGbWms5jTkZFrv/preview" 
                className="w-full h-full border-0 opacity-90" 
                allow="autoplay"
                title="Guide Video"
              ></iframe>
            </div>
          </div>

          <div
            className={`relative border-2 border-dashed rounded-[2.5rem] p-10 transition-all duration-500 ease-in-out text-center
              ${!file && !isCapturing ? 'border-tech-border bg-tech-cyan/5 hover:bg-tech-cyan/10' : 'border-transparent bg-black/40'}
            `}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            {isCapturing ? (
              <div className="relative rounded-3xl overflow-hidden shadow-2xl bg-black border border-tech-border">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-auto max-h-[400px] object-cover scale-x-[-1]" 
                />
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4">
                  {isRecording ? (
                    <button
                      onClick={stopRecording}
                      className="flex items-center gap-2 px-8 py-3 bg-red-600 hover:bg-red-700 text-white rounded-full font-bold transition-all text-sm shadow-[0_0_20px_rgba(220,38,38,0.4)]"
                    >
                      <StopCircle className="w-5 h-5" />
                      <DualText ar={t.stopRecording.ar} en={t.stopRecording.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                    </button>
                  ) : (
                    <button
                      onClick={startRecording}
                      className="flex items-center gap-2 px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold transition-all text-sm shadow-[0_0_20px_rgba(5,150,105,0.4)]"
                    >
                      <Video className="w-5 h-5" />
                      <DualText ar={t.captureVideo.ar} en={t.captureVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                    </button>
                  )}
                  <button
                    onClick={stopCamera}
                    className="p-3 bg-black/60 hover:bg-black/80 text-white rounded-full transition-all backdrop-blur-md border border-white/10"
                    aria-label="Close camera"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {isRecording && (
                  <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-red-500/30">
                    <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
                    <span className="text-white text-xs font-bold tracking-wider">REC</span>
                  </div>
                )}
              </div>
            ) : previewUrl ? (
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-tech-border">
                {isVideo ? (
                  <video src={previewUrl} controls playsInline preload="auto" className="w-full h-auto max-h-[400px] bg-black" />
                ) : (
                  <img src={previewUrl} alt="Preview" className="w-full h-auto object-cover max-h-[400px]" referrerPolicy="no-referrer" />
                )}
                <button
                  onClick={clearVideo}
                  className="absolute top-4 left-4 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full transition-all backdrop-blur-md z-10 border border-white/10"
                  aria-label="Clear video"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="py-8 flex flex-col items-center justify-center">
                <div className="flex justify-center gap-4 mb-10 opacity-60">
                  <img src="https://images.unsplash.com/photo-1509695507497-903c140c43b0?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-20 h-20 rounded-full object-cover shadow-2xl border-2 border-tech-cyan/30 transform -rotate-6" referrerPolicy="no-referrer" />
                  <img src="https://images.unsplash.com/photo-1589828135891-8848413b41d2?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-24 h-24 rounded-full object-cover shadow-2xl border-2 border-tech-cyan/50 z-10" referrerPolicy="no-referrer" />
                  <img src="https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-20 h-20 rounded-full object-cover shadow-2xl border-2 border-tech-cyan/30 transform rotate-6" referrerPolicy="no-referrer" />
                </div>
                <div className="text-white font-bold mb-2 text-xl font-display glow-text">
                  <DualText ar={t.dragDrop.ar} en={t.dragDrop.en} />
                </div>
                <div className="text-slate-400 text-sm mb-8">
                  <DualText ar={t.browse.ar} en={t.browse.en} />
                </div>
                
                <div className="flex flex-wrap justify-center gap-4">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,video/*"
                    className="hidden"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer tech-button-primary px-10 py-4 flex items-center gap-2"
                  >
                    <Upload className="w-5 h-5" />
                    <DualText ar={t.selectVideo.ar} en={t.selectVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                  </label>
                  
                  <button
                    onClick={startCamera}
                    className="tech-button-secondary px-10 py-4 flex items-center gap-2"
                  >
                    <Camera className="w-5 h-5" />
                    <DualText ar={t.captureVideo.ar} en={t.captureVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="tech-panel p-8 md:p-10 space-y-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-tech-cyan/10 rounded-xl flex items-center justify-center border border-tech-cyan/30">
                <FileText className="w-5 h-5 text-tech-cyan" />
              </div>
              <h3 className="text-2xl font-bold text-white font-display">
                <DualText ar={t.optionalInfo.ar} en={t.optionalInfo.en} />
              </h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-300 tracking-wider uppercase">
                  <DualText ar={t.prescriptionLabel.ar} en={t.prescriptionLabel.en} />
                </label>
                <div className="relative group">
                  <input
                    type="file"
                    onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                    accept="image/*,application/pdf"
                    className="hidden"
                    id="rx-upload"
                  />
                  <label
                    htmlFor="rx-upload"
                    className={`cursor-pointer flex items-center gap-3 px-6 py-4 rounded-2xl border-2 border-dashed transition-all
                      ${prescriptionFile ? 'border-tech-cyan bg-tech-cyan/10 text-tech-cyan shadow-[0_0_15px_rgba(0,242,255,0.2)]' : 'border-tech-border bg-black/40 text-slate-400 hover:border-tech-cyan/50 hover:bg-tech-cyan/5'}
                    `}
                  >
                    <FileText className="w-5 h-5" />
                    <span className="font-bold truncate">
                      {prescriptionFile ? prescriptionFile.name : <DualText ar={t.selectRx.ar} en={t.selectRx.en} />}
                    </span>
                    {prescriptionFile && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setPrescriptionFile(null);
                        }}
                        className="mr-auto p-1 hover:bg-tech-cyan/20 rounded-full transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </label>
                </div>
                <p className="text-xs text-slate-500 italic">
                  <DualText ar="سنقوم بتحليل الوصفة الطبية لتقديم توصيات أدق." en="We will analyze the prescription for more precise recommendations." />
                </p>
              </div>

              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-300 tracking-wider uppercase">
                  <DualText ar={t.manualIpd.ar} en={t.manualIpd.en} />
                </label>
                <div className="relative group">
                  <input
                    type="number"
                    placeholder="e.g. 64"
                    value={manualIpd}
                    onChange={(e) => setManualIpd(e.target.value)}
                    className="tech-input w-full pl-12"
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-tech-cyan transition-colors font-bold">
                    mm
                  </div>
                </div>
                <p className="text-xs text-slate-500 italic">
                  <DualText ar="اختياري: إذا كنت تعرف مسافة حدقة العين (IPD) الخاصة بك." en="Optional: If you know your Pupillary Distance (IPD)." />
                </p>
              </div>
            </div>

            <div className="pt-6">
              <button
                onClick={analyzeVideo}
                disabled={isAnalyzing || (!file && !previewUrl)}
                className={`w-full tech-button-primary py-5 text-xl flex items-center justify-center gap-4 group
                  ${isAnalyzing ? 'opacity-70 cursor-not-allowed' : ''}
                `}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <DualText ar={t.consulting.ar} en={t.consulting.en} enClass="text-[0.6em] opacity-80 mt-0.5 font-sans block" />
                  </>
                ) : (
                  <>
                    <Sparkles className="w-6 h-6 group-hover:animate-pulse" />
                    <DualText ar={t.analyze.ar} en={t.analyze.en} enClass="text-[0.6em] opacity-80 mt-0.5 font-sans block" />
                  </>
                )}
              </button>
              {!file && !previewUrl && (
                <p className="text-center text-red-400 mt-4 text-sm font-bold animate-pulse">
                  <DualText ar="يرجى التقاط فيديو أو اختيار صورة أولاً" en="Please capture a video or select an image first" />
                </p>
              )}
            </div>
          </div>

          {error && (
            <div className="p-5 bg-red-950/30 text-red-400 rounded-2xl text-sm border border-red-500/30 flex items-center gap-3 font-medium">
              <X className="w-5 h-5 flex-shrink-0" />
              <DualText ar={typeof error === 'string' ? error : error.ar} en={typeof error === 'string' ? '' : error.en} />
            </div>
          )}
        </div>

        <div className="tech-panel p-8 md:p-10 min-h-[400px] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-tech-cyan/5 to-transparent pointer-events-none" />
          
          <div className="relative z-10 h-full">
            {isAnalyzing ? (
              <div className="h-full flex flex-col items-center justify-center text-tech-cyan space-y-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-tech-cyan blur-2xl opacity-20 rounded-full animate-pulse" />
                  <Loader2 className="w-16 h-16 animate-spin relative z-10" />
                </div>
                <div className="animate-pulse font-bold text-xl text-tech-cyan text-center font-display tracking-widest">
                  <DualText ar={processingStatus || t.analyzing.ar} en={processingStatus || t.analyzing.en} />
                </div>
              </div>
            ) : videoResult ? (
              <div className="space-y-10">
                <div className="tech-panel bg-black/40 p-8 border-tech-cyan/20">
                  <h4 className="font-bold text-xl mb-6 text-white font-display glow-text flex items-center gap-3">
                    <Camera className="w-5 h-5 text-tech-cyan" />
                    <DualText ar={t.keyframes.ar} en={t.keyframes.en} />
                  </h4>
                  <ul className="space-y-4 text-sm text-slate-300">
                    <li className="flex justify-between items-center border-b border-white/5 pb-4">
                      <span className="font-medium"><DualText ar={t.frontView.ar} en={t.frontView.en} /></span>
                      <span className="font-mono bg-tech-cyan/10 px-4 py-1.5 rounded-lg border border-tech-cyan/30 text-tech-cyan font-bold" dir="ltr">{videoResult.extracted_frames?.front_view_timestamp || 'N/A'}</span>
                    </li>
                    <li className="flex justify-between items-center border-b border-white/5 pb-4">
                      <span className="font-medium"><DualText ar={t.leftProfile.ar} en={t.leftProfile.en} /></span>
                      <span className="font-mono bg-tech-cyan/10 px-4 py-1.5 rounded-lg border border-tech-cyan/30 text-tech-cyan font-bold" dir="ltr">{videoResult.extracted_frames?.left_side_timestamp || 'N/A'}</span>
                    </li>
                    <li className="flex justify-between items-center">
                      <span className="font-medium"><DualText ar={t.rightProfile.ar} en={t.rightProfile.en} /></span>
                      <span className="font-mono bg-tech-cyan/10 px-4 py-1.5 rounded-lg border border-tech-cyan/30 text-tech-cyan font-bold" dir="ltr">{videoResult.extracted_frames?.right_side_timestamp || 'N/A'}</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-6">
                  <h4 className="font-bold text-2xl text-white font-display glow-text flex items-center gap-3">
                    <Sparkles className="w-6 h-6 text-tech-cyan" />
                    <DualText ar={t.analysisSummary.ar} en={t.analysisSummary.en} />
                  </h4>
                  <div className="tech-panel bg-tech-cyan/5 p-8 border-tech-cyan/30">
                    <p className="text-slate-200 leading-relaxed text-xl sm:text-2xl font-medium">
                      {videoResult.analysis_summary?.ar || "لم يتم تقديم تحليل."}
                    </p>
                  </div>
                  <div className="tech-panel bg-black/40 p-8 border-white/5" dir="ltr">
                    <p className="text-slate-400 leading-relaxed text-lg sm:text-xl font-sans">
                      {videoResult.analysis_summary?.en || videoResult.analysis_summary}
                    </p>
                  </div>
                </div>

                {videoResult.recommendations && videoResult.recommendations.length > 0 && (
                  <div className="pt-6">
                    <h4 className="font-bold mb-8 text-3xl text-white font-display glow-text flex items-center gap-4">
                      <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/30">
                        <Sparkles className="w-6 h-6 text-amber-500" />
                      </div>
                      <DualText ar={t.recommendedFrames.ar} en={t.recommendedFrames.en} />
                    </h4>
                    <div className="space-y-8">
                      {videoResult.recommendations.map((rec: any, idx: number) => (
                        <div key={idx} className="tech-panel bg-black/40 p-8 border-white/5 flex flex-col gap-8 hover:border-tech-cyan/30 transition-all group">
                          {rec.image_url && (
                            <div className="w-full bg-white/5 rounded-2xl overflow-hidden flex items-center justify-center p-8 border border-white/10">
                              <img src={rec.image_url} alt={rec.model_name} className="w-full max-w-md h-auto object-contain group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                            </div>
                          )}
                          <div className="flex flex-col justify-center">
                            <h5 className="font-bold text-3xl mb-6 text-tech-cyan font-display glow-text text-center uppercase tracking-wider">{rec.model_name}</h5>
                            <div className="space-y-6">
                              <p className="text-slate-200 text-xl sm:text-2xl leading-relaxed font-medium">{rec.pitch_ar}</p>
                              <p className="text-slate-400 text-lg sm:text-xl leading-relaxed border-t border-white/10 pt-6 font-sans" dir="ltr">{rec.pitch_en}</p>
                            </div>
                            {rec.image_url && (
                              <button
                                onClick={() => downloadImage(rec.image_url, `${rec.model_name}.jpg`)}
                                className="mt-8 flex items-center justify-center gap-2 px-6 py-4 bg-tech-cyan/10 text-tech-cyan border border-tech-cyan/30 rounded-2xl hover:bg-tech-cyan/20 transition-all text-sm font-bold group/dl"
                              >
                                <Download className="w-5 h-5 group-hover/dl:scale-110 transition-transform" />
                                <DualText ar={t.downloadFrame.ar} en={t.downloadFrame.en} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-12 p-8 tech-panel bg-tech-cyan/5 border-tech-cyan/30 space-y-8">
                  <div className="flex items-start gap-5">
                    <div className="w-12 h-12 bg-tech-cyan/10 rounded-xl flex items-center justify-center border border-tech-cyan/30 shrink-0 mt-1">
                      <Globe className="w-6 h-6 text-tech-cyan" />
                    </div>
                    <div className="flex-1">
                      <DualText ar={t.shopVisitRemark.ar} en={t.shopVisitRemark.en} arClass="text-xl leading-relaxed text-white font-medium" enClass="text-lg text-slate-400 mt-2 font-sans block" />
                      <div className="mt-4 font-bold text-2xl text-tech-cyan font-mono break-all bg-black/40 px-6 py-3 rounded-xl border border-tech-cyan/20 inline-block" dir="ltr">
                        {session?.user?.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-5 pt-8 border-t border-white/10">
                    <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/30 shrink-0 mt-1">
                      <Sparkles className="w-6 h-6 text-amber-500" />
                    </div>
                    <div className="flex-1">
                      <DualText ar={t.discountBonus.ar} en={t.discountBonus.en} arClass="text-2xl font-bold text-amber-500" enClass="text-lg text-amber-500/70 font-sans" />
                    </div>
                  </div>
                </div>

                <div className="pt-8 flex flex-col items-center gap-6">
                  <button
                    onClick={handleSaveResults}
                    disabled={isSaving || saveSuccess}
                    className={`px-10 py-5 rounded-2xl font-bold transition-all flex items-center gap-4 shadow-xl text-lg uppercase tracking-widest ${
                      saveSuccess 
                        ? 'bg-emerald-500/20 text-emerald-400 border-2 border-emerald-500/50 shadow-emerald-500/10' 
                        : 'tech-button-primary'
                    }`}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <DualText ar="جاري الحفظ..." en="Saving..." enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    ) : saveSuccess ? (
                      <>
                        <Sparkles className="w-6 h-6" />
                        <DualText ar="تم حفظ النتائج" en="Saved Results" enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    ) : (
                      <>
                        <FileText className="w-6 h-6" />
                        <DualText ar="حفظ النتائج" en="Save Results" enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    )}
                  </button>

                  {(isVideo ? videoResult?.extracted_frames : file) && (
                    <div className="text-center space-y-4 p-6 tech-panel bg-tech-cyan/5 border-tech-cyan/30">
                      <DualText 
                        ar={t.tryOnInstruction.ar} 
                        en={t.tryOnInstruction.en} 
                        arClass="text-xl font-bold text-tech-cyan"
                        enClass="text-sm text-slate-400 mt-1 font-sans block"
                      />
                      <a 
                        href="https://gemini.google.com/gem/1fH1PQi7yydwFGYpeyN7sdgOf0uiIa2o8?usp=sharing" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-block text-tech-cyan hover:underline font-mono break-all text-sm"
                      >
                        https://gemini.google.com/gem/1fH1PQi7yydwFGYpeyN7sdgOf0uiIa2o8?usp=sharing
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ) : result ? (
              <div className="prose prose-invert prose-p:leading-relaxed prose-headings:font-bold prose-a:text-tech-cyan max-w-none prose-lg md:prose-xl prose-p:text-slate-300">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    img: ({node, ...props}) => (
                      <img {...props} referrerPolicy="no-referrer" className="rounded-3xl shadow-2xl max-w-full h-auto border border-white/10" />
                    )
                  }}
                >
                  {typeof result === 'string' ? result : result.ar + '\n\n' + result.en}
                </ReactMarkdown>

                {file && (
                  <div className="mt-12 flex justify-center">
                    <div className="text-center space-y-4 p-6 tech-panel bg-tech-cyan/5 border-tech-cyan/30 w-full">
                      <DualText 
                        ar={t.tryOnInstruction.ar} 
                        en={t.tryOnInstruction.en} 
                        arClass="text-xl font-bold text-tech-cyan"
                        enClass="text-sm text-slate-400 mt-1 font-sans block"
                      />
                      <a 
                        href="https://gemini.google.com/gem/1fH1PQi7yydwFGYpeyN7sdgOf0uiIa2o8?usp=sharing" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-block text-tech-cyan hover:underline font-mono break-all text-sm"
                      >
                        https://gemini.google.com/gem/1fH1PQi7yydwFGYpeyN7sdgOf0uiIa2o8?usp=sharing
                      </a>
                    </div>
                  </div>
                )}

                <div className="mt-12 p-8 tech-panel bg-tech-cyan/5 border-tech-cyan/30 space-y-8">
                  <div className="flex items-start gap-5">
                    <div className="w-12 h-12 bg-tech-cyan/10 rounded-xl flex items-center justify-center border border-tech-cyan/30 shrink-0 mt-1">
                      <Globe className="w-6 h-6 text-tech-cyan" />
                    </div>
                    <div className="flex-1">
                      <DualText ar={t.shopVisitRemark.ar} en={t.shopVisitRemark.en} arClass="text-xl leading-relaxed text-white font-medium" enClass="text-lg text-slate-400 mt-2 font-sans block" />
                      <div className="mt-4 font-bold text-2xl text-tech-cyan font-mono break-all bg-black/40 px-6 py-3 rounded-xl border border-tech-cyan/20 inline-block" dir="ltr">
                        {session?.user?.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-5 pt-8 border-t border-white/10">
                    <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/30 shrink-0 mt-1">
                      <Sparkles className="w-6 h-6 text-amber-500" />
                    </div>
                    <div className="flex-1">
                      <DualText ar={t.discountBonus.ar} en={t.discountBonus.en} arClass="text-2xl font-bold text-amber-500" enClass="text-lg text-amber-500/70 font-sans" />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center px-8">
                <div className="w-24 h-24 bg-white/5 rounded-3xl flex items-center justify-center mb-8 border border-white/10 rotate-3">
                  <Sparkles className="w-12 h-12 text-tech-cyan/40" />
                </div>
                <div className="whitespace-pre-wrap text-xl font-bold tracking-widest uppercase font-display text-slate-600">
                  <DualText ar={t.waiting.ar} en={t.waiting.en} />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10 py-16 mt-16 bg-black/40">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-8">
          <img src="https://i.imgur.com/zpJPuWC.png" alt="Al Moneer Opticals" className="h-[80px] w-auto mx-auto opacity-70 grayscale hover:grayscale-0 transition-all drop-shadow-[0_0_15px_rgba(0,242,255,0.2)]" referrerPolicy="no-referrer" />
          <div className="text-slate-500 font-sans tracking-widest uppercase text-xs">
            <DualText ar="© 2026 المنير للبصريات. جميع الحقوق محفوظة." en="© 2026 Al Moneer Opticals. All rights reserved." />
          </div>
        </div>
      </footer>
    </div>
  );
}

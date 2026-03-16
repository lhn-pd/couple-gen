/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Camera, Upload, Image as ImageIcon, Download, Loader2, Sparkles, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [model1, setModel1] = useState<{ preview: string; base64: string } | null>(null);
  const [model2, setModel2] = useState<{ preview: string; base64: string } | null>(null);
  const [background, setBackground] = useState('');
  const [pose, setPose] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('');
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [appliedPrompt, setAppliedPrompt] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, modelNum: 1 | 2) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      const preview = reader.result as string;
      if (modelNum === 1) setModel1({ preview, base64 });
      else setModel2({ preview, base64 });
    };
    reader.readAsDataURL(file);
  };

  const generateImage = async () => {
    if (!model1 || !model2) {
      showToast("두 모델의 이미지를 모두 업로드해 주세요!");
      return;
    }

    setIsGenerating(true);
    setResultImage(null);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

    try {
      // Step 1: Enhance Prompt
      setStatus("의상 데이터를 보존하며 프롬프트를 설계 중...");
      const textModel = "gemini-3-flash-preview";
      const promptEnhancement = await ai.models.generateContent({
        model: textModel,
        contents: `배경: ${background || "세련된 도심 배경"}, 포즈: ${pose || "자연스러운 정면 포즈"}`,
        config: {
          systemInstruction: "당신은 전문 패션 사진작가이자 프롬프트 엔지니어입니다. 한국어로 된 배경과 포즈 설명을 바탕으로, 극사실주의 4K 패션 화보를 위한 상세 영어 프롬프트를 작성하세요. 가장 중요한 규칙은 '업로드된 모델이 입고 있는 옷(착장)의 디자인, 색상, 패턴, 질감, 액세서리를 절대로 변경하지 않고 100% 그대로 유지해야 한다'는 점입니다. 프롬프트에 'The models must wear the exact same clothes as in the reference images'와 같은 강력한 문구를 포함하세요. 프롬프트만 출력하세요."
        }
      });
      const enhancedPrompt = promptEnhancement.text || "";
      setAppliedPrompt(enhancedPrompt);

      // Step 2: Generate Image
      setStatus("의상 유지 정밀 합성 중 (잠시만 기다려주세요)...");
      const imageModel = "gemini-2.5-flash-image";
      
      const synthesisInstruction = `Synthesize a high-fashion 4K resolution image featuring these two people together in one frame. 
      ENVIRONMENT: ${enhancedPrompt}. 
      CRITICAL REQUIREMENT: The facial features AND the EXACT CLOTHING (outfits, colors, patterns, materials, and textures) of both models MUST be preserved from the original images. DO NOT CHANGE THEIR CLOTHES. Copy the clothing exactly as it appears in the source images. The final output should look like a professional photoshoot of these two people in their original outfits.`;

      const response = await ai.models.generateContent({
        model: imageModel,
        contents: {
          parts: [
            { text: synthesisInstruction },
            { inlineData: { mimeType: "image/png", data: model1.base64 } },
            { inlineData: { mimeType: "image/png", data: model2.base64 } }
          ]
        },
        config: {
          // @ts-ignore - responseModalities is supported but might not be in the types yet
          responseModalities: ['IMAGE']
        }
      });

      const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      if (imagePart?.inlineData) {
        setResultImage(`data:image/png;base64,${imagePart.inlineData.data}`);
        showToast("의상을 완벽하게 유지한 합성이 완료되었습니다!");
      } else {
        throw new Error("이미지 생성 결과가 없습니다.");
      }

    } catch (error) {
      console.error(error);
      showToast("생성 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setIsGenerating(false);
      setStatus('');
    }
  };

  const downloadImage = () => {
    if (!resultImage) return;
    const link = document.createElement('a');
    link.href = resultImage;
    link.download = `fashion-studio-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans selection:bg-blue-100">
      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Header */}
        <header className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-5xl font-bold tracking-tight text-slate-900 mb-3 flex items-center justify-center gap-3">
              <Sparkles className="text-blue-500 w-8 h-8" />
              AI Fashion Studio
            </h1>
            <p className="text-slate-500 text-lg max-w-2xl mx-auto">
              의상 착장은 그대로 유지하며 배경과 포즈만 자연스럽게 합성합니다.
              <span className="block text-sm mt-1 text-slate-400">정밀 AI 기술로 패션 화보를 완성하세요.</span>
            </p>
          </motion.div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Panel: Inputs */}
          <div className="lg:col-span-4 space-y-6">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white/80 backdrop-blur-md border border-white/30 p-6 rounded-3xl shadow-xl shadow-slate-200/50 space-y-6"
            >
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-500" />
                모델 이미지 업로드
              </h2>
              
              <div className="grid grid-cols-2 gap-4">
                {[1, 2].map((num) => (
                  <div key={num} className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      모델 {num} <span className="text-blue-500">(의상 유지)</span>
                    </label>
                    <div 
                      onClick={() => (num === 1 ? fileInputRef1 : fileInputRef2).current?.click()}
                      className={`group relative cursor-pointer border-2 border-dashed rounded-2xl overflow-hidden transition-all duration-300 aspect-[3/4] flex flex-col items-center justify-center bg-slate-50 hover:bg-white ${
                        (num === 1 ? model1 : model2) ? 'border-blue-400' : 'border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      {(num === 1 ? model1 : model2) ? (
                        <img 
                          src={(num === 1 ? model1 : model2)?.preview} 
                          className="w-full h-full object-cover"
                          alt={`Model ${num}`}
                        />
                      ) : (
                        <div className="text-center p-4">
                          <UserPlus className="w-8 h-8 mx-auto text-slate-300 group-hover:text-blue-400 transition-colors mb-2" />
                          <p className="text-[10px] text-slate-400 font-medium">클릭하여 업로드</p>
                        </div>
                      )}
                      <input 
                        type="file" 
                        ref={num === 1 ? fileInputRef1 : fileInputRef2}
                        className="hidden" 
                        accept="image/*" 
                        onChange={(e) => handleFileChange(e, num as 1 | 2)} 
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-5 pt-4 border-t border-slate-100">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">배경 설정</label>
                  <input 
                    type="text" 
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    placeholder="예: 햇살이 비치는 유럽풍 거리" 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">포즈/분위기</label>
                  <input 
                    type="text" 
                    value={pose}
                    onChange={(e) => setPose(e.target.value)}
                    placeholder="예: 서로 마주보고 웃고 있는 전신 샷" 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-sm"
                  />
                </div>
                <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
                  <p className="text-[11px] text-blue-700 font-medium leading-relaxed">
                    ※ 업로드된 사진 속의 옷과 액세서리는 변형 없이 그대로 유지되도록 정밀 합성됩니다.
                  </p>
                </div>
              </div>

              <button 
                onClick={generateImage}
                disabled={isGenerating || !model1 || !model2}
                className={`w-full py-4 rounded-2xl font-bold text-white shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-3 ${
                  isGenerating || !model1 || !model2 
                    ? 'bg-slate-300 cursor-not-allowed' 
                    : 'bg-slate-900 hover:bg-slate-800 active:scale-[0.98]'
                }`}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>생성 중...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>의상 유지 정밀 생성</span>
                  </>
                )}
              </button>
            </motion.div>
          </div>

          {/* Right Panel: Result */}
          <div className="lg:col-span-8">
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white/80 backdrop-blur-md border border-white/30 rounded-3xl shadow-xl shadow-slate-200/50 min-h-[650px] flex flex-col relative overflow-hidden"
            >
              <AnimatePresence mode="wait">
                {!resultImage && !isGenerating ? (
                  <motion.div 
                    key="welcome"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex-1 flex flex-col items-center justify-center p-12 text-center"
                  >
                    <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                      <ImageIcon className="w-12 h-12 text-slate-200" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2">스튜디오가 준비되었습니다</h3>
                    <p className="text-slate-400 max-w-xs">모델 이미지를 업로드하고 배경과 포즈를 설정하여 생성을 시작하세요.</p>
                  </motion.div>
                ) : isGenerating ? (
                  <motion.div 
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-white/50"
                  >
                    <div className="relative mb-8">
                      <div className="w-20 h-20 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin"></div>
                      <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-blue-500 animate-pulse" />
                    </div>
                    <p className="text-lg font-bold text-slate-800 mb-2">{status}</p>
                    <p className="text-sm text-slate-400">정밀 합성을 위해 평소보다 조금 더 시간이 소요될 수 있습니다.</p>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="result"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex-1 flex flex-col p-6"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-blue-500" />
                        생성된 결과물
                      </h3>
                      <button 
                        onClick={downloadImage}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-bold hover:bg-blue-100 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        이미지 저장
                      </button>
                    </div>
                    
                    <div className="flex-1 flex items-center justify-center bg-slate-50 rounded-2xl overflow-hidden border border-slate-100 shadow-inner">
                      <img 
                        src={resultImage!} 
                        className="max-h-[500px] w-auto shadow-2xl rounded-lg" 
                        alt="Generated Fashion Result"
                      />
                    </div>

                    <div className="mt-6 p-5 bg-slate-900 rounded-2xl text-white">
                      <p className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-bold mb-2">적용된 정밀 프롬프트</p>
                      <p className="text-sm text-slate-200 italic leading-relaxed font-light">
                        "{appliedPrompt}"
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-8 left-1/2 px-8 py-4 bg-slate-900 text-white rounded-2xl shadow-2xl z-50 font-bold text-sm"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

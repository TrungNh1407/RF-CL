import { useState, useMemo } from 'react';
import {
  Activity,
  Droplet,
  Wind,
  HeartPulse,
  Info,
  AlertCircle,
  FileText,
  User,
  Heart,
  Syringe,
  Pill,
  Baby,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  calculateRfCl,
  calculateCacsCl,
  adjustLikelihoodForTestResults,
} from './utils/calculations';
import { getRecommendations, Recommendation } from './utils/recommendations';
import { Tests } from './utils/likelihoodRatios';

export default function App() {
  // Patient Characteristics
  const [age, setAge] = useState<number>(60);
  const [sexBinary, setSexBinary] = useState<number>(1);
  
  const [symptomType, setSymptomType] = useState<'chest_pain' | 'dyspnea'>('chest_pain');
  
  const [chestPainCriteria, setChestPainCriteria] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const [exertionalDyspnea, setExertionalDyspnea] = useState<boolean>(false);

  const symptoms = useMemo(() => {
    if (symptomType === 'chest_pain') {
      const criteriaCount = chestPainCriteria.filter(Boolean).length;
      if (criteriaCount === 3) return 'typical';
      if (criteriaCount === 2) return 'atypical';
      return 'non_anginal';
    } else {
      if (exertionalDyspnea) return 'atypical';
      return 'non_anginal';
    }
  }, [symptomType, chestPainCriteria, exertionalDyspnea]);

  // Risk Factors
  const [riskFactors, setRiskFactors] = useState<Record<string, boolean>>({
    Diabetes: false,
    'Current/Past Smoking': false,
    Dyslipidemia: false,
    Hypertension: false,
    'Family History of Early CAD': false,
  });

  // Manual Adjustment
  const [isManualAdjusted, setIsManualAdjusted] = useState(false);
  const [manualAdjustmentResult, setManualAdjustmentResult] = useState<number>(0);

  // CACS
  const [isCacsDone, setIsCacsDone] = useState(false);
  const [cacsScore, setCacsScore] = useState<number>(0);

  // Test Results
  const [completedTests, setCompletedTests] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, string>>({});
  const [useFfr, setUseFfr] = useState(false);

  const resetForm = () => {
    setAge(60);
    setSexBinary(1);
    setSymptomType('chest_pain');
    setChestPainCriteria([true, true, true]);
    setExertionalDyspnea(false);
    setRiskFactors({
      Diabetes: false,
      'Current/Past Smoking': false,
      Dyslipidemia: false,
      Hypertension: false,
      'Family History of Early CAD': false,
    });
    setIsManualAdjusted(false);
    setManualAdjustmentResult(0);
    setIsCacsDone(false);
    setCacsScore(0);
    setCompletedTests({});
    setTestResults({});
    setUseFfr(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Calculated properties
  const baseRfCl = useMemo(() => {
    return calculateRfCl(age, sexBinary, symptoms, riskFactors);
  }, [age, sexBinary, symptoms, riskFactors]);

  const recommendedProbRFCL = isManualAdjusted ? manualAdjustmentResult : baseRfCl;

  const currentCacsCl = useMemo(() => {
    if (isCacsDone) {
      return calculateCacsCl(recommendedProbRFCL, cacsScore);
    }
    return null;
  }, [isCacsDone, cacsScore, recommendedProbRFCL]);

  const postTestProbability = useMemo(() => {
    let base = currentCacsCl !== null ? currentCacsCl : recommendedProbRFCL;
    const testRes: Record<Tests, string | undefined> = {
      ccta: completedTests['ccta_done'] ? testResults['ccta'] : undefined,
      stress_ecg: completedTests['stress_ecg_done'] ? testResults['stress_ecg'] : undefined,
      stress_echo: completedTests['stress_echo_done'] ? testResults['stress_echo'] : undefined,
      spect: completedTests['spect_done'] ? testResults['spect'] : undefined,
      pet: completedTests['pet_done'] ? testResults['pet'] : undefined,
      stress_cmr: completedTests['stress_cmr_done'] ? testResults['stress_cmr'] : undefined,
    };
    
    // Only adjust if there are test results
    if (Object.values(testRes).some(v => v !== undefined && v !== 'Non-diagnostic' && v !== '')) {
       base = adjustLikelihoodForTestResults(base, testRes as Record<Tests, string | undefined>, useFfr ? 'functional' : 'anatomical');
    }
    return base;
  }, [currentCacsCl, recommendedProbRFCL, completedTests, testResults, useFfr]);

  const availableScores = useMemo(() => {
    const scores = ['RF-CL'];
    if (isManualAdjusted) scores.push('**Adjusted** RF-CL');
    if (currentCacsCl !== null) {
      scores.push(isManualAdjusted ? '**Adjusted** CACS-CL' : 'CACS-CL');
    }
    
    const hasAnyTestRun = Object.keys(completedTests).some(k => k !== 'ccta_done' && completedTests[k]);
    const hasCctaRun = completedTests['ccta_done'];
    const hasTestsDone = hasCctaRun || hasAnyTestRun;

    if (hasTestsDone) {
      if (currentCacsCl !== null) {
        scores.push(isManualAdjusted ? 'Post-Test **Adjusted** CACS-CL' : 'Post-Test CACS-CL');
      } else {
        scores.push(isManualAdjusted ? 'Post-Test **Adjusted** RF-CL' : 'Post-Test RF-CL');
      }
    }
    return scores;
  }, [isManualAdjusted, currentCacsCl, completedTests]);

  const [selectedScore, setSelectedScore] = useState<string>(availableScores[availableScores.length - 1]);

  const uiRecommendationProb = useMemo(() => {
    let s = selectedScore || availableScores[availableScores.length - 1];
    if (s === 'RF-CL') return baseRfCl;
    if (s === '**Adjusted** RF-CL') return manualAdjustmentResult;
    if (s === 'CACS-CL' || s === '**Adjusted** CACS-CL') return currentCacsCl || baseRfCl;
    return postTestProbability;
  }, [selectedScore, availableScores, baseRfCl, manualAdjustmentResult, currentCacsCl, postTestProbability]);

  const recommendations = useMemo(() => {
    return getRecommendations(
      uiRecommendationProb,
      { ...completedTests, cacs_done: isCacsDone },
      testResults as Record<Tests, string | undefined>
    );
  }, [uiRecommendationProb, completedTests, isCacsDone, testResults]);

  const handleRiskFactorChange = (name: string) => {
    setRiskFactors(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const testsList = [
    { 
      id: 'ccta', 
      label: 'CCTA (Chụp cắt lớp vi tính động mạch vành)',
      helpText: 'Các đặc điểm rủi ro cao: Hẹp thân chung trái ≥50%; Hẹp 3 nhánh ≥70%; Hẹp 2 nhánh ≥70% có kèm LAD đoạn gần; Hẹp đoạn gần LAD ≥70% và FFR-CT ≤0.8.' 
    },
    { 
      id: 'stress_ecg', 
      label: 'Điện tâm đồ gắng sức',
      helpText: 'Đặc điểm rủi ro cao: Điểm Duke Treadmill < −10.' 
    },
    { 
      id: 'stress_echo', 
      label: 'Siêu âm tim gắng sức',
      helpText: 'Đặc điểm rủi ro cao: ≥3/16 vùng cơ tim bị giảm động/vô động do gắng sức.' 
    },
    { 
      id: 'spect', 
      label: 'SPECT',
      helpText: 'Đặc điểm rủi ro cao: Vùng thiếu máu cơ tim ≥10% diện tích thất trái.' 
    },
    { 
      id: 'pet', 
      label: 'PET',
      helpText: 'Đặc điểm rủi ro cao: Vùng thiếu máu cơ tim ≥10% diện tích thất trái.' 
    },
    { 
      id: 'stress_cmr', 
      label: 'CMR gắng sức (Cộng hưởng từ tim)',
      helpText: 'Đặc điểm rủi ro cao: ≥2/16 vùng có khiếm khuyết tưới máu cơ tim do gắng sức hoặc ≥3 vùng rối loạn chức năng do dobutamine.' 
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-50/60 via-slate-50 to-slate-100 text-slate-900 font-sans pb-20">
      <div className="max-w-[1400px] w-full mx-auto px-4 lg:px-8 py-8">
        <header className="mb-10 relative">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 pb-8 border-b border-slate-200/50">
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
              <div className="bg-gradient-to-tr from-rose-500 to-pink-500 p-3.5 rounded-2xl shadow-lg shadow-rose-500/20 text-white">
                <HeartPulse className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 to-slate-700">CADence</h1>
                <p className="text-blue-600 font-semibold text-sm drop-shadow-sm flex items-center gap-1.5"><Sparkles className="w-4 h-4"/> ESC CCS Guideline 2024</p>
              </div>
            </motion.div>
            
            <motion.button 
              initial={{ opacity: 0, scale: 0.9 }} 
              animate={{ opacity: 1, scale: 1 }}
              onClick={resetForm}
              className="mt-4 md:mt-0 flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-slate-700 shadow-sm border border-slate-200/70 rounded-xl hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-all font-semibold text-sm hover:shadow-md active:scale-95"
            >
              <RefreshCw className="w-4 h-4" /> Bệnh nhân mới
            </motion.button>
          </div>
          
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white/60 backdrop-blur-md border border-white p-5 rounded-2xl text-sm max-w-full text-left shadow-[0_8px_30px_rgb(0,0,0,0.04)] text-slate-600 leading-relaxed flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
            <p className="font-medium text-slate-700">Công cụ hỗ trợ chẩn đoán Bệnh mạch vành (CAD) dựa trên bằng chứng, tích hợp hướng dẫn mới nhất của ESC, phân tích yếu tố rủi ro và đưa ra khuyến nghị cận lâm sàng vào trong một quy trình đánh giá liền mạch.</p>
          </motion.div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[1.4fr_300px_380px] 2xl:grid-cols-[1.5fr_320px_420px] gap-6 xl:gap-8 items-start">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="space-y-6 lg:col-span-2 xl:col-span-1">
            {/* Characteristics */}
            <section className="bg-white/80 backdrop-blur-sm p-6 rounded-[1.75rem] shadow-[0_4px_25px_rgb(0,0,0,0.03)] border border-white ring-1 ring-slate-100">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-800 border-b border-slate-100 pb-3">
                <User className="w-5 h-5 text-blue-600" /> Đặc điểm bệnh nhân
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <label className="block text-sm font-semibold mb-2 text-slate-700">Tuổi</label>
                  <input
                    type="number"
                    min="18"
                    max="100"
                    className="w-full border-slate-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5 transition-colors"
                    value={age}
                    onChange={(e) => setAge(parseInt(e.target.value) || 0)}
                  />
                  {(age < 30 || age > 79) && <p className="text-xs text-rose-600 mt-2 font-medium flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Nằm ngoài dải kiểm chứng (30-79)</p>}
                </div>
                
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <label className="block text-sm font-semibold mb-2 text-slate-700">Giới tính</label>
                  <div className="flex bg-white rounded-lg border border-slate-200 overflow-hidden">
                    <button 
                      className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${sexBinary === 1 ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                      onClick={() => setSexBinary(1)}
                    >
                      Nam
                    </button>
                    <button 
                      className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${sexBinary === 0 ? 'bg-rose-500 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                      onClick={() => setSexBinary(0)}
                    >
                      Nữ
                    </button>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-semibold mb-2 text-slate-700">Loại triệu chứng chính</label>
                <div className="flex bg-slate-100 p-1.5 rounded-xl gap-1 border border-slate-200">
                  <button 
                    className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${symptomType === 'chest_pain' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => setSymptomType('chest_pain')}
                  >
                    Đau ngực
                  </button>
                  <button 
                    className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${symptomType === 'dyspnea' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => setSymptomType('dyspnea')}
                  >
                    Khó thở
                  </button>
                </div>
              </div>

              {symptomType === 'chest_pain' ? (
                <div className="space-y-3 mt-4 border border-slate-200 rounded-lg p-4 bg-slate-50">
                  <p className="text-sm font-medium text-slate-700 mb-2">Đặc điểm đau ngực (chọn tất cả những điểm phù hợp):</p>
                  {[
                    "Đau tức hoặc khó chịu sau xương ức",
                    "Bị kích phát bởi gắng sức hoặc căng thẳng tâm lý",
                    "Thuyên giảm khi nghỉ ngơi hoặc dùng nitroglycerin"
                  ].map((label, idx) => (
                    <label key={idx} className={`flex items-start gap-3 cursor-pointer p-4 rounded-xl transition-all duration-300 border ${chestPainCriteria[idx] ? 'bg-indigo-50/80 border-indigo-200 ring-1 ring-indigo-200 shadow-sm' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                      <div className={`mt-0.5 w-5 h-5 rounded border flex shrink-0 items-center justify-center transition-colors ${chestPainCriteria[idx] ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300'}`}>
                         {chestPainCriteria[idx] && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                      </div>
                      <input 
                        type="checkbox" 
                        checked={chestPainCriteria[idx]}
                        onChange={(e) => {
                          const newCriteria = [...chestPainCriteria] as [boolean, boolean, boolean];
                          newCriteria[idx] = e.target.checked;
                          setChestPainCriteria(newCriteria);
                        }}
                        className="sr-only"
                      />
                      <span className={`text-sm ${chestPainCriteria[idx] ? 'font-medium text-indigo-900' : 'text-slate-700'}`}>{label}</span>
                    </label>
                  ))}
                  
                  <div className="mt-4 pt-3 border-t border-slate-200">
                    {chestPainCriteria.filter(Boolean).length === 3 && (
                      <div className="bg-red-50 text-red-700 p-2 rounded text-sm font-bold">
                        Đau thắt ngực điển hình (Typical Angina) - Đủ 3 đặc điểm
                      </div>
                    )}
                    {chestPainCriteria.filter(Boolean).length === 2 && (
                      <div className="bg-amber-50 text-amber-700 p-2 rounded text-sm font-bold">
                        Đau thắt ngực không điển hình (Atypical Angina) - Có 2/3 đặc điểm
                      </div>
                    )}
                    {chestPainCriteria.filter(Boolean).length <= 1 && (
                      <div className="bg-green-50 text-green-700 p-2 rounded text-sm font-bold">
                        Đau ngực không do mạch vành (Non-anginal) - Có 0-1 đặc điểm
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 mt-4">
                  <label className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 cursor-pointer ${exertionalDyspnea ? 'bg-purple-50/80 border-purple-200 ring-1 ring-purple-200 shadow-sm' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                    <span className={`text-sm pr-4 ${exertionalDyspnea ? 'font-medium text-purple-900' : 'text-slate-700'}`}>Tình trạng khó thở/khó bắt hơi trầm trọng thêm đáng kể khi hoạt động thể lực (gắng sức)</span>
                    <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${exertionalDyspnea ? 'bg-purple-600' : 'bg-slate-200'}`}>
                       <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${exertionalDyspnea ? 'translate-x-6' : 'translate-x-1'}`} />
                    </div>
                    <input 
                      type="checkbox" 
                      checked={exertionalDyspnea}
                      onChange={(e) => setExertionalDyspnea(e.target.checked)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </section>

            {/* Risk Factors */}
            <section className="bg-white/80 backdrop-blur-sm p-6 rounded-[1.75rem] shadow-[0_4px_25px_rgb(0,0,0,0.03)] border border-white ring-1 ring-slate-100 mt-6">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-800 border-b border-slate-100 pb-3">
                <AlertCircle className="w-5 h-5 text-rose-500" /> Yếu tố nguy cơ
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { id: 'Diabetes', label: 'Đái tháo đường' },
                  { id: 'Current/Past Smoking', label: 'Đang/Đã từng hút thuốc lá' },
                  { id: 'Dyslipidemia', label: 'Rối loạn mỡ máu' },
                  { id: 'Hypertension', label: 'Tăng huyết áp' },
                  { id: 'Family History of Early CAD', label: 'Tiền sử gia đình mắc bệnh mạch vành sớm' }
                ].map((rf) => {
                  const isChecked = riskFactors[rf.id as keyof typeof riskFactors];
                  return (
                    <label key={rf.id} className={`flex items-center gap-3 cursor-pointer p-3 rounded-xl border transition-all duration-300 ${isChecked ? 'bg-blue-50/80 border-blue-200 shadow-sm ring-1 ring-blue-200' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                      <div className={`w-5 h-5 rounded border flex shrink-0 items-center justify-center transition-colors ${isChecked ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                         {isChecked && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleRiskFactorChange(rf.id as keyof typeof riskFactors)}
                        className="sr-only"
                      />
                      <span className={`text-sm ${isChecked ? 'font-medium text-blue-900' : 'text-slate-700'}`}>{rf.label}</span>
                    </label>
                  );
                })}
              </div>
              
              <details className="mt-4 bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm">
                <summary className="font-semibold text-slate-700 cursor-pointer outline-none hover:text-blue-600 transition-colors flex items-center gap-2">
                  <Info className="w-4 h-4" /> Định nghĩa Yếu tố Rủi ro
                </summary>
                <div className="mt-3 space-y-4 text-slate-600 border-t pt-3 border-slate-200">
                  <div className="space-y-1">
                    <strong className="text-slate-800 flex items-center gap-2"><Syringe className="w-4 h-4 text-blue-500" /> Đái tháo đường (Diabetes)</strong>
                    <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                      <li><span className="font-medium text-slate-700">Chẩn đoán:</span> Đái tháo đường Type 1 hoặc Type 2</li>
                      <li><span className="font-medium text-slate-700">Điều trị:</span> Đang dùng thuốc hoặc kiểm soát bằng chế độ ăn</li>
                      <li><span className="font-medium text-slate-700">Chỉ số xét nghiệm:</span> HbA1c ≥ 6.5% (≥48 mmol/mol) HOẶC Glucose máu bất kỳ ≥ 11.1 mmol/L</li>
                    </ul>
                  </div>

                  <div className="space-y-1 mt-3 pt-3 border-t border-slate-100">
                    <strong className="text-slate-800 flex items-center gap-2"><Wind className="w-4 h-4 text-slate-500" /> Tiền sử/Hiện đang hút thuốc lá (Current/Past Smoking)</strong>
                    <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                      <li><span className="font-medium text-slate-700">Đang hút thuốc:</span> Hút thuốc chủ động trong vòng 1 năm qua</li>
                      <li><span className="font-medium text-slate-700">Đã từng hút thuốc:</span> Đã bỏ thuốc &gt; 1 năm</li>
                      <li><span className="font-medium text-slate-700">Các loại thuốc lá:</span> Bao gồm cả thuốc lá điện tử và vape</li>
                    </ul>
                  </div>

                  <div className="space-y-1 mt-3 pt-3 border-t border-slate-100">
                    <strong className="text-slate-800 flex items-center gap-2"><Droplet className="w-4 h-4 text-amber-500" /> Rối loạn lipid máu (Dyslipidemia)</strong>
                    <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                      <li><span className="font-medium text-slate-700">Cholesterol toàn phần:</span> &gt; 5.2 mmol/L</li>
                      <li><span className="font-medium text-slate-700">LDL:</span> &gt; 3.4 mmol/L</li>
                      <li><span className="font-medium text-slate-700">HDL:</span> &lt; 1.0 mmol/L</li>
                      <li><span className="font-medium text-slate-700">Điều trị:</span> Đang sử dụng thuốc hạ lipid máu</li>
                    </ul>
                  </div>

                  <div className="space-y-1 mt-3 pt-3 border-t border-slate-100">
                    <strong className="text-slate-800 flex items-center gap-2"><Activity className="w-4 h-4 text-rose-500" /> Tăng huyết áp (Hypertension)</strong>
                    <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                      <li><span className="font-medium text-slate-700">Huyết áp:</span> ≥ 140/90 mmHg đo được trong ≥ 2 lần khám</li>
                      <li><span className="font-medium text-slate-700">Điều trị:</span> Đang sử dụng thuốc hạ huyết áp</li>
                      <li><span className="font-medium text-slate-700">Tiền sử:</span> Đã được ghi nhận chẩn đoán tăng huyết áp</li>
                    </ul>
                  </div>

                  <div className="space-y-1 mt-3 pt-3 border-t border-slate-100">
                    <strong className="text-slate-800 flex items-center gap-2"><Baby className="w-4 h-4 text-indigo-500" /> Tiền sử gia đình mắc bệnh ĐMV sớm (Family History of Early CAD)</strong>
                    <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                      <li><span className="font-medium text-slate-700">Mối quan hệ:</span> Người thân ruột thịt (thế hệ thứ nhất) mắc CAD sớm</li>
                      <li><span className="font-medium text-slate-700">Nam giới:</span> &lt; 55 tuổi</li>
                      <li><span className="font-medium text-slate-700">Nữ giới:</span> &lt; 65 tuổi</li>
                    </ul>
                  </div>
                </div>
              </details>
            </section>

            {/* Manual Adjustment */}
            <section className="bg-white/80 backdrop-blur-sm p-6 rounded-[1.75rem] shadow-[0_4px_25px_rgb(0,0,0,0.03)] border border-white ring-1 ring-slate-100 mt-6">
              <label className={`flex items-center justify-between mb-4 cursor-pointer p-4 rounded-xl border transition-all duration-300 ${isManualAdjusted ? 'bg-amber-50/80 border-amber-200 ring-1 ring-amber-200 shadow-sm' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                <span className={`font-semibold ${isManualAdjusted ? 'text-amber-900' : 'text-slate-800'}`}>Điều chỉnh thủ công khả năng lâm sàng</span>
                <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isManualAdjusted ? 'bg-amber-500' : 'bg-slate-200'}`}>
                   <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isManualAdjusted ? 'translate-x-6' : 'translate-x-1'}`} />
                </div>
                <input
                  type="checkbox"
                  checked={isManualAdjusted}
                  onChange={(e) => setIsManualAdjusted(e.target.checked)}
                  className="sr-only"
                />
              </label>
              
              {isManualAdjusted && (
                <div className="pl-2">
                  <label className="block text-sm mb-1 text-slate-600">Xác suất RF-CL sau khi được bác sĩ đánh giá (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    className="w-full md:w-1/2 border-slate-300 rounded-md shadow-sm focus:border-amber-500 focus:ring-amber-500 border p-2 mb-4"
                    value={manualAdjustmentResult}
                    onChange={(e) => setManualAdjustmentResult(parseFloat(e.target.value) || 0)}
                  />
                  
                  <details className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm">
                    <summary className="font-semibold text-blue-800 cursor-pointer outline-none hover:text-blue-600 transition-colors flex items-center gap-2">
                      <Info className="w-4 h-4" /> Xem xét các Điều chỉnh Lâm sàng
                    </summary>
                    <div className="mt-3 space-y-4 text-slate-700 border-t pt-3 border-blue-100 max-h-96 overflow-y-auto pr-2">
                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">⚡ Tình trạng ECG (ECG Changes)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Bất thường ECG khi nghỉ</strong> - Sóng Q hoặc thay đổi đoạn ST/T</li>
                          <li><strong>Phát hiện từ ECG gắng sức</strong> - Ngay cả khi chưa thể chẩn đoán rõ</li>
                          <li><strong>Bất thường dẫn truyền</strong> - LBBB/RBBB</li>
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">❤️ Chức năng Tim (Cardiac Function)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Rối loạn chức năng Thất trái</strong> - Nặng hoặc từng vùng</li>
                          <li><strong>Bất thường nhịp thất</strong> - Rối loạn nhịp nguy hiểm</li>
                          <li><strong>Triệu chứng suy tim</strong> - Khó thở khi gắng sức, giảm khả năng gắng sức</li>
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">🫀 Bệnh Mạch máu (Vascular Disease)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Bệnh mô động mạch ngoại biên</strong> - Đã được xác nhận hoặc có triệu chứng</li>
                          <li><strong>Vôi hóa có từ trước</strong> - Ghi nhận trên hình ảnh học ngực trước đó</li>
                          <li><strong>Bệnh động mạch cảnh</strong> - Hẹp động mạch cảnh đã biết</li>
                          <li><strong>Bệnh động mạch chủ</strong> - Xơ vữa động mạch chủ</li>
                        </ul>
                      </div>
                      
                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">🏥 Bệnh đồng mắc (Comorbidities)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Bệnh thận mạn</strong> - Đặc biệt nếu eGFR &lt; 60</li>
                          <li><strong>Tình trạng viêm</strong> - Viêm khớp dạng thấp, lupus</li>
                          <li><strong>Rối loạn chuyển hóa</strong> - Bệnh tuyến giáp, béo phì</li>
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">📋 Đánh giá Yếu tố Nguy cơ (Risk Factor Assessment)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Nhiều yếu tố nguy cơ</strong> - Ngoài các yếu tố được thu thập trong phần cơ bản</li>
                          <li><strong>Độ nặng yếu tố nguy cơ</strong> - Điển hình như tiểu đường không kiểm soát, tăng huyết áp nặng</li>
                          <li><strong>Thời gian phơi nhiễm</strong> - Phơi nhiễm kéo dài với các yếu tố rủi ro</li>
                          <li><strong>Đa yếu tố nguy cơ tập trung</strong> - Đặc biệt là ở bệnh nhân trẻ (&lt; 50 tuổi)</li>
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <strong className="text-slate-800 flex items-center gap-2">👥 Các nhóm bệnh nhân đặc thù (Specific Patient Groups)</strong>
                        <ul className="list-disc pl-8 text-sm text-slate-600 space-y-1">
                          <li><strong>Phụ nữ sau mãn kinh</strong> - Đặc biệt với đối tượng có thêm yếu tố rủi ro</li>
                          <li><strong>Người sống sót sau ung thư</strong> - Đặc biệt sau thời gian xạ trị vùng ngực</li>
                          <li><strong>Bệnh nhân cấy ghép tâm tạng</strong> - Tác động của quá trình dùng thuốc giảm miễn dịch</li>
                          <li><strong>Bệnh nhân HIV</strong> - Xơ vữa động mạch diễn ra nhanh</li>
                        </ul>
                      </div>
                      
                      <p className="italic text-slate-500 text-xs mt-3 bg-blue-100/50 p-2 rounded">
                        💡 Các yếu tố trên nên được cân nhắc vào quyết định đánh giá và điều chỉnh mức xác suất lâm sàng trước xét nghiệm 👨‍⚕️
                      </p>
                    </div>
                  </details>
                </div>
              )}
            </section>

             {/* CACS */}
             <section className="bg-white/80 backdrop-blur-sm p-6 rounded-[1.75rem] shadow-[0_4px_25px_rgb(0,0,0,0.03)] border border-white ring-1 ring-slate-100 mt-6">
              <label className={`flex items-center justify-between mb-4 cursor-pointer p-4 rounded-xl border transition-all duration-300 ${isCacsDone ? 'bg-emerald-50/80 border-emerald-200 ring-1 ring-emerald-200 shadow-sm' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                <span className={`font-semibold ${isCacsDone ? 'text-emerald-900' : 'text-slate-800'}`}>Có kết quả điểm vôi hoá (CACS)?</span>
                <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isCacsDone ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                   <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isCacsDone ? 'translate-x-6' : 'translate-x-1'}`} />
                </div>
                <input
                  type="checkbox"
                  checked={isCacsDone}
                  onChange={(e) => setIsCacsDone(e.target.checked)}
                  className="sr-only"
                />
              </label>
              
              {isCacsDone && (
                <div className="pl-7 mt-3">
                  <div className="flex items-center gap-2 mb-2 relative group w-max">
                    <label className="block text-sm font-semibold text-slate-700">Điểm CACS (Agatston score)</label>
                    <Info className="w-4 h-4 text-slate-400 cursor-help" />
                    
                    <div className="absolute left-0 bottom-full mb-2 w-72 p-3 bg-slate-800 text-white text-xs rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 border border-slate-700">
                      <div className="absolute -bottom-1.5 left-6 w-3 h-3 bg-slate-800 border-b border-r border-slate-700 transform rotate-45"></div>
                      <p className="font-bold text-sm mb-2 text-slate-200 border-b border-slate-700 pb-1">Phân loại điểm CACS (Agatston):</p>
                      <ul className="space-y-1.5">
                        <li className="flex justify-between"><span className="text-emerald-400 font-medium">0:</span> <span>Không có vôi hoá (Minimal/None)</span></li>
                        <li className="flex justify-between"><span className="text-blue-400 font-medium">1 - 99:</span> <span>Vôi hoá nhẹ (Mild)</span></li>
                        <li className="flex justify-between"><span className="text-yellow-400 font-medium">100 - 399:</span> <span>Vôi hoá trung bình (Moderate)</span></li>
                        <li className="flex justify-between"><span className="text-orange-400 font-medium">400 - 999:</span> <span>Vôi hoá nặng (Severe)</span></li>
                        <li className="flex justify-between"><span className="text-red-400 font-medium">≥ 1000:</span> <span>Vôi hoá rất nặng (Extensive)</span></li>
                      </ul>
                    </div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    className="w-full md:w-1/2 border-slate-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5 transition-colors"
                    value={cacsScore}
                    onChange={(e) => setCacsScore(parseInt(e.target.value) || 0)}
                  />
                  
                  {cacsScore > 0 && (
                    <div className="mt-2 text-sm font-medium">
                      Phân loại: {' '}
                      {cacsScore === 0 ? <span className="text-emerald-600">Không có vôi hoá</span> :
                       cacsScore < 100 ? <span className="text-blue-600">Vôi hoá nhẹ</span> :
                       cacsScore < 400 ? <span className="text-yellow-600">Vôi hoá trung bình</span> :
                       cacsScore < 1000 ? <span className="text-orange-600">Vôi hoá nặng</span> :
                       <span className="text-red-600">Vôi hoá rất nặng</span>}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Test Results */}
            <section className="bg-white/80 backdrop-blur-sm p-6 rounded-[1.75rem] shadow-[0_4px_25px_rgb(0,0,0,0.03)] border border-white ring-1 ring-slate-100 mt-6">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-800 border-b border-slate-100 pb-3">
                <FileText className="w-5 h-5 text-indigo-500" /> Kết quả cận lâm sàng (Tuỳ chọn)
              </h2>
              <div className="mb-4">
                <label className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 cursor-pointer ${useFfr ? 'bg-fuchsia-50/80 border-fuchsia-200 ring-1 ring-fuchsia-200 shadow-sm' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'}`}>
                  <span className={`text-sm ${useFfr ? 'font-medium text-fuchsia-900' : 'text-slate-700'}`}>Thay đổi tỷ số khả dĩ (Likelihood Ratios) sử dụng FFR làm tiêu chuẩn tham chiếu</span>
                  <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${useFfr ? 'bg-fuchsia-600' : 'bg-slate-200'}`}>
                     <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${useFfr ? 'translate-x-6' : 'translate-x-1'}`} />
                  </div>
                  <input
                    type="checkbox"
                    checked={useFfr}
                    onChange={(e) => setUseFfr(e.target.checked)}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-4">
                {testsList.map(test => {
                  const isTestDone = completedTests[`${test.id}_done`] || false;
                  return (
                   <div key={test.id} className={`border p-4 rounded-2xl transition-all duration-300 ${isTestDone ? 'bg-white shadow-sm ring-1 ring-slate-200 border-white' : 'bg-slate-50/50 border-slate-200'}`}>
                     <label className={`flex items-center gap-3 cursor-pointer p-2 -m-2 rounded-xl transition-all ${isTestDone ? 'mb-2' : ''}`}>
                        <div className={`w-5 h-5 rounded border flex shrink-0 items-center justify-center transition-colors ${isTestDone ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300'}`}>
                           {isTestDone && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                        </div>
                        <input
                          type="checkbox"
                          checked={isTestDone}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setCompletedTests(prev => ({ ...prev, [`${test.id}_done`]: checked }));
                            if (checked && !testResults[test.id]) {
                              setTestResults(prev => ({ ...prev, [test.id]: 'Negative' }));
                            }
                          }}
                          className="sr-only"
                        />
                        <span className={`font-medium ${isTestDone ? 'text-indigo-900' : 'text-slate-700'}`}>{test.label}</span>
                     </label>

                     {isTestDone && (
                       <div className="pl-8 mt-4">
                         <div className="flex flex-wrap gap-2.5">
                           {['Positive', 'Negative', 'Non-diagnostic'].map((res, i) => {
                             const isChecked = testResults[test.id] === res;
                             const bgMap = {
                               'Positive': 'bg-rose-50 border border-rose-200 text-rose-800 ring-1 ring-rose-200',
                               'Negative': 'bg-emerald-50 border border-emerald-200 text-emerald-800 ring-1 ring-emerald-200',
                               'Non-diagnostic': 'bg-slate-100 border border-slate-300 text-slate-800 ring-1 ring-slate-200'
                             };
                             const activeClass = bgMap[res as keyof typeof bgMap];
                             
                             return (
                               <label key={res} className={`flex items-center justify-center text-sm px-4 py-2.5 rounded-xl cursor-pointer transition-all duration-300 font-medium ${isChecked ? activeClass : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                                 <input
                                   type="radio"
                                   name={`result_${test.id}`}
                                   checked={isChecked}
                                   onChange={() => setTestResults(prev => ({ ...prev, [test.id]: res }))}
                                   className="sr-only"
                                 />
                                 {res === 'Positive' ? 'Dương tính' : res === 'Negative' ? 'Âm tính' : 'Không kết luận được'}
                               </label>
                             );
                           })}
                         </div>
                         <div className="mt-3 text-xs text-slate-500 bg-white border border-slate-200 p-2 rounded italic">
                           💡 {test.helpText}
                         </div>
                       </div>
                     )}
                   </div>
                  );
                })}
              </div>
            </section>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }} className="space-y-6 lg:col-span-1 xl:col-span-1 lg:sticky lg:top-6 z-10">
            {/* Results Fixed Sidebar */}
            <div>
              <div className="bg-slate-900 text-white p-6 rounded-[1.75rem] shadow-[0_15px_40px_rgba(0,0,0,0.15)] border border-slate-700/50 relative overflow-hidden">
                <div className="absolute top-[-30%] right-[-10%] w-64 h-64 bg-blue-500/20 blur-[80px] rounded-full pointer-events-none"></div>
                <h2 className="text-2xl font-bold mb-6 flex items-center gap-2 border-b border-slate-800 pb-4 relative z-10">
                  <Activity className="w-6 h-6 text-blue-400" /> Đánh giá nguy cơ
                </h2>
                
                <div className="space-y-4 relative z-10">
                  <div className="bg-slate-800/60 p-5 rounded-2xl border border-slate-700/50 relative overflow-hidden backdrop-blur-md">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 shadow-[0_0_10px_rgb(59,130,246)]"></div>
                    <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">RF-CL Cơ bản</p>
                    <div className="flex items-baseline gap-1">
                      <p className="text-4xl font-extrabold text-blue-400">{baseRfCl.toFixed(1)}</p>
                      <span className="text-blue-500/80 font-bold">%</span>
                    </div>
                  </div>
                  
                  <AnimatePresence>
                    {isManualAdjusted && (
                       <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-slate-800/60 p-5 rounded-2xl border border-amber-600/30 relative overflow-hidden backdrop-blur-md">
                        <div className="absolute top-0 left-0 w-1 h-full bg-amber-500 shadow-[0_0_10px_rgb(245,158,11)]"></div>
                        <p className="text-amber-500/80 text-xs font-semibold uppercase tracking-wider mb-2">RF-CL Đã điều chỉnh</p>
                        <div className="flex items-baseline gap-1">
                          <p className="text-4xl font-extrabold text-amber-500">{manualAdjustmentResult.toFixed(1)}</p>
                          <span className="text-amber-600/80 font-bold">%</span>
                        </div>
                      </motion.div>
                    )}

                    {isCacsDone && currentCacsCl !== null && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-slate-800/60 p-5 rounded-2xl border border-emerald-600/30 relative overflow-hidden backdrop-blur-md">
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500 shadow-[0_0_10px_rgb(16,185,129)]"></div>
                        <p className="text-emerald-500/80 text-xs font-semibold uppercase tracking-wider mb-2">Khả năng sau CACS</p>
                        <div className="flex items-baseline gap-1">
                          <p className="text-4xl font-extrabold text-emerald-500">{currentCacsCl.toFixed(1)}</p>
                          <span className="text-emerald-600/80 font-bold">%</span>
                        </div>
                      </motion.div>
                    )}

                    {Object.values(completedTests).some(Boolean) && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-slate-800/60 p-5 rounded-2xl border border-purple-600/30 relative overflow-hidden backdrop-blur-md">
                        <div className="absolute top-0 left-0 w-1 h-full bg-purple-500 shadow-[0_0_10px_rgb(168,85,247)]"></div>
                        <p className="text-purple-500/80 text-xs font-semibold uppercase tracking-wider mb-2">Xác suất sau thử nghiệm</p>
                        <div className="flex items-baseline gap-1">
                          <p className="text-4xl font-extrabold text-purple-500">{postTestProbability.toFixed(1)}</p>
                          <span className="text-purple-600/80 font-bold">%</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Recommendations Fixed Sidebar */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 }} className="space-y-6 lg:col-span-1 xl:col-span-1 lg:sticky lg:top-6 z-10">
            <div>
              <div className="bg-gradient-to-b from-blue-50/80 to-white/80 backdrop-blur-md border border-blue-200/60 p-6 rounded-[1.75rem] shadow-[0_8px_30px_rgb(0,0,0,0.06)]">
                <h2 className="text-2xl font-black mb-6 text-blue-900 border-b border-blue-200/60 pb-4 flex items-center gap-3">
                  <span className="bg-blue-600 text-white w-7 h-7 rounded-full flex items-center justify-center text-sm shadow-md shadow-blue-600/30">✓</span>
                  Khuyến nghị
                </h2>
                
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1 text-slate-700">Cơ sở tính toán dựa trên</label>
                  <select
                    value={selectedScore || (availableScores.length > 0 ? availableScores[availableScores.length - 1] : '')}
                    onChange={(e) => setSelectedScore(e.target.value)}
                    className="w-full border-slate-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2 bg-white text-sm font-semibold"
                  >
                    {availableScores.map(score => (
                      <option key={score} value={score}>{score.replace(/\*\*/g, '')}</option>
                    ))}
                  </select>
                </div>

                <div className="mb-5 bg-white p-4 rounded-xl border border-blue-100/60 shadow-sm text-center flex items-center justify-center gap-2">
                  <span className="text-slate-600 font-medium">Xác suất được chọn:</span> 
                  <span className="font-extrabold text-2xl text-blue-600 drop-shadow-sm">{uiRecommendationProb.toFixed(1)}%</span>
                </div>

                {recommendations.length === 0 ? (
                  <p className="text-slate-500 italic bg-white p-4 rounded-xl text-center shadow-sm border border-slate-100">Không có khuyến cáo y tế nào cho tỷ lệ này.</p>
                ) : (
                  <div className="space-y-5">
                    <AnimatePresence>
                    {recommendations.map((rec, idx) => (
                      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-600"></div>
                        <h3 className="font-bold text-lg text-slate-800 mb-3">{rec.test}</h3>
                        
                        {rec.class_ && rec.level && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 border border-blue-100 text-xs font-bold rounded-lg mb-3 shadow-[inset_0_1px_rgba(255,255,255,0.4)]">
                            <Info className="w-4 h-4 text-blue-500" /> Khuyến cáo ESC (Mức độ {rec.class_}, Bằng chứng {rec.level})
                          </div>
                        )}
                        
                        <div className="text-sm text-slate-700/90 mb-4 prose prose-sm prose-blue italic" dangerouslySetInnerHTML={{__html: rec.recommendation_quote.replace(/\n\n>/g, '<br/><br/><strong className="text-blue-500">></strong> ').replace(/\n/g, '<br/>')}}></div>
                        
                        <div className="text-sm space-y-2 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                          <p><strong className="text-slate-800 font-semibold block mb-0.5">Lý do chỉ định:</strong> <span className="text-slate-600">{rec.reason}</span></p>
                          {rec.performance && <p><strong className="text-slate-800 font-semibold block mb-0.5">Mức độ ưu tiên:</strong> <span className="text-slate-600">{rec.performance}</span></p>}
                        </div>
                      </motion.div>
                    ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </main>
        
        <footer className="mt-20 pt-10 border-t border-slate-200/60 text-slate-500 text-sm flex flex-col md:flex-row justify-between gap-8 md:items-end">
           <div className="max-w-xl">
             <h3 className="font-bold mb-3 text-slate-700">Tài liệu tham khảo Y khoa</h3>
             <ol className="list-decimal pl-5 space-y-1.5 mb-6 text-slate-500 border-l border-slate-200 ml-2">
               <li className="pl-2">Winther et al. JACC 2020 - Phương pháp đánh giá rủi ro từ vôi hoá.</li>
               <li className="pl-2">Knuuti et al. European Heart Journal 2018.</li>
               <li className="pl-2 font-semibold text-slate-600">Hướng dẫn ESC 2024 về Xử trí Hội chứng Động mạch vành Mạn.</li>
             </ol>
             <p className="italic mb-4 text-slate-600 bg-amber-50/80 p-4 rounded-xl border border-amber-200 shadow-sm leading-relaxed">
              <strong className="text-amber-800 block mb-1">⚠️ Cảnh báo lâm sàng</strong>
              Cơ sở dữ liệu hỗ trợ tư vấn phương hướng xử lý lâm sàng. Mọi quyết định chẩn đoán phụ thuộc hoàn toàn vào đánh giá đánh giá từ bác sĩ chuyên khoa điều trị trực tiếp 👩‍⚕️
             </p>
           </div>
           
           <div className="bg-slate-100/50 p-4 rounded-xl border border-slate-200/50 shrink-0 text-center md:text-right">
             <p className="text-xs mb-1">Dựa trên nền tảng CADence bởi</p>
             <p><a href="https://x.com/cardioshades" target="_blank" rel="noreferrer" className="text-blue-600 font-bold hover:underline flex items-center justify-center md:justify-end gap-1.5">Dr. U Bhalraam <span className="font-normal text-xs text-slate-500">MBChB, MRCP</span></a></p>
           </div>
        </footer>
      </div>
    </div>
  );
}


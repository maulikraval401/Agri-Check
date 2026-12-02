import { useEffect, useState, useMemo } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Bell, X, Loader2, Trash2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { fetchMandiPrices, getMandiState, setMandiState, MANDI_STATES, type MandiPrice } from '@/lib/mandi';
import { translateCommodity } from '@/lib/commodity-translations';
import { supabase } from '@/lib/supabase';

type GroupedPrice = {
  commodity: string;
  category: string;
  date: string;
  avgModal: number;
  avgMin: number;
  avgMax: number;
  marketCount: number;
};

export default function MandiPage() {
  const { copy, language } = useLanguage();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  
  const [prices, setPrices] = useState<MandiPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<string>(() => getMandiState());
  const [viewMode, setViewMode] = useState<'grouped' | 'all'>('grouped');

  const [alerts, setAlerts] = useState<Record<string, number>>({});
  const [alertCrop, setAlertCrop] = useState<string | null>(null);
  const [alertPrice, setAlertPrice] = useState('');
  const [savingAlert, setSavingAlert] = useState(false);

  const lang = ['en', 'gu', 'hi', 'mr', 'pa', 'ta'].includes(language) ? language : 'en';

  const t = {
    setAlert: { en: 'Set Price Alert', gu: 'ભાવ એલર્ટ સેટ કરો', hi: 'भाव अलर्ट सेट करें', mr: 'दर अलर्ट सेट करा', pa: 'ਭਾਅ ਅਲਰਟ ਸੈੱਟ ਕਰੋ', ta: 'விலை எச்சரிக்கையை அமை' },
    targetPrice: { en: 'Target Price (₹)', gu: 'ટાર્ગેટ ભાવ (₹)', hi: 'लक्ष्य भाव (₹)', mr: 'लक्ष्य दर (₹)', pa: 'ਟਾਰਗੇਟ ਭਾਅ (₹)', ta: 'இலக்கு விலை (₹)' },
    save: { en: 'Save', gu: 'સેવ કરો', hi: 'सेव करें', mr: 'जतन करा', pa: 'ਸੇਵ ਕਰੋ', ta: 'சேமி' },
    cancel: { en: 'Cancel', gu: 'કેન્સલ', hi: 'कैंसिल', mr: 'रद्द करा', pa: 'ਰੱਦ ਕਰੋ', ta: 'ரத்து' },
    title: {
      en: (s: string) => `Today's mandi prices — ${s}`,
      gu: (s: string) => `આજના મંડી ભાવ — ${s}`,
      hi: (s: string) => `आज के मंडी भाव — ${s}`,
      mr: (s: string) => `आजचे बाजारभाव — ${s}`,
      pa: (s: string) => `ਅੱਜ ਦੇ ਮੰਡੀ ਭਾਅ — ${s}`,
      ta: (s: string) => `இன்றைய மண்டி விலை — ${s}`,
    },
    chooseState: { en: 'Choose your state', gu: 'તમારું રાજ્ય પસંદ કરો', hi: 'अपना राज्य चुनें', mr: 'तुमचे राज्य निवडा', pa: 'ਆਪਣਾ ਰਾਜ ਚੁਣੋ', ta: 'உங்கள் மாநிலத்தைத் தேர்வு செய்க' },
    noData: {
      en: 'No prices found for this state right now (holiday, or data not updated yet). Try again later.',
      gu: 'આ રાજ્યના ભાવ હમણાં મળ્યા નથી (રજા અથવા ડેટા અપડેટ થયો નથી). થોડી વાર પછી જુઓ.',
      hi: 'इस राज्य के भाव अभी नहीं मिले (छुट्टी या डेटा अपडेट नहीं हुआ)। थोड़ी देर बाद देखें।',
      mr: 'या राज्याचे भाव सध्या मिळाले नाहीत (सुट्टी किंवा डेटा अपडेट नाही). थोड्या वेळाने पहा.',
      pa: 'ਇਸ ਰਾਜ ਦੇ ਭਾਅ ਹੁਣ ਨਹੀਂ ਮਿਲੇ (ਛੁੱਟੀ ਜਾਂ ਡੇਟਾ ਅੱਪਡੇਟ ਨਹੀਂ)। ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਦੇਖੋ।',
      ta: 'இந்த மாநிலத்தின் விலைகள் இப்போது கிடைக்கவில்லை. பிறகு முயற்சிக்கவும்.',
    },
    removeAlert: { en: 'Remove Alert', gu: 'એલર્ટ હટાવો', hi: 'अलर्ट हटाएं', mr: 'अलर्ट काढा', pa: 'ਅਲਰਟ ਹਟਾਓ', ta: 'எச்சரிக்கையை நீக்கு' },
    alertActive: { en: 'Alert set at ₹', gu: 'એલર્ટ સેટ છે ₹', hi: 'अलर्ट सेट है ₹', mr: 'अलर्ट सेट आहे ₹', pa: 'ਅਲਰਟ ਸੈੱਟ ਹੈ ₹', ta: 'எச்சரிக்கை அமைக்கப்பட்டது ₹' },
    // Translations for Nav Cards & Labels
    sellCrop: { en: 'Sell Crop', gu: 'ફસલ વેચો', hi: 'फसल बेचें', mr: 'पीक विका', pa: 'ਫਸਲ ਵੇਚੋ', ta: 'பயிரை விற்க' },
    sellSub: { en: 'List your crop and share on WhatsApp', gu: 'તમારી ફસલની યાદી બનાવો — WhatsApp પર શેર કરો', hi: 'अपनी फसल की लिस्टिंग करें — WhatsApp पर शेयर करें', mr: 'तुमचे पीक लिस्ट करा — WhatsApp वर शेअर करा', pa: 'ਆਪਣੀ ਫ਼ਸਲ ਦੀ ਲਿਸਟਿੰਗ ਕਰੋ — WhatsApp \'ਤੇ ਸ਼ੇਅਰ ਕਰੋ', ta: 'உங்கள் பயிரைப் பட்டியலிடுங்கள் — WhatsApp இல் பகிருங்கள்' },
    browseCrop: { en: 'Browse Crops', gu: 'બધાની ફસલ જુઓ', hi: 'सबकी फसल देखें', mr: 'सर्वांचे पीक पहा', pa: 'ਸਭ ਦੀ ਫ਼ਸਲ ਦੇਖੋ', ta: 'அனைவரின் பயிர்களைப் பார்க்க' },
    browseSub: { en: 'Contact buyers and purchase', gu: 'ખરીદનારનો સંપર્ક કરો અને ખરીદો', hi: 'खरीदारों से संपर्क करें और खरीदें', mr: 'खरेदीदारांशी संपर्क करा आणि खरेदी करा', pa: 'ਖਰੀਦਦਾਰਾਂ ਨਾਲ ਸੰਪਰਕ ਕਰੋ ਅਤੇ ਖਰੀਦੋ', ta: 'வாங்குபவர்களைத் தொடர்பு கொண்டு வாங்குங்கள்' },
    myListings: { en: 'My Listings', gu: 'મારી લિસ્ટિંગ', hi: 'मेरी लिस्टिंग', mr: 'माझ्या लिस्टिंग', pa: 'ਮੇਰੀ ਲਿਸਟਿੰਗ', ta: 'எனது பட்டியல்கள்' },
    myListingsSub: { en: 'Manage, edit, or delete your listings', gu: 'તમારી લિસ્ટિંગ મેનેજ કરો, એડિટ કરો અથવા ડિલીટ કરો', hi: 'अपनी लिस्टिंग मैनेज करें, एडिट करें या डिलीट करें', mr: 'तुमच्या लिस्टिंग व्यवस्थापित करा, संपादित करा किंवा हटवा', pa: 'ਆਪਣੀ ਲਿਸਟਿੰਗ ਪ੍ਰਬੰਧਿਤ ਕਰੋ, ਸੋਧੋ ਜਾਂ ਮਿਟਾਓ', ta: 'உங்கள் பட்டியல்களை நிர்வகிக்கவும், திருத்தவும் அல்லது நீக்கவும்' },
    latestDate: { en: 'Latest', gu: 'તાજેતરના', hi: 'नवीनतम', mr: 'अद्ययावत', pa: 'ਤਾਜ਼ਾ', ta: 'சமீபத்திய' },
    avgModal: { en: 'Avg Modal', gu: 'સરેરાશ ભાવ', hi: 'औसत भाव', mr: 'सरासरी दर', pa: 'ਔਸਤ ਭਾਅ', ta: 'சராசரி விலை' },
    avgMin: { en: 'Avg Min', gu: 'સરેરાશ ન્યૂનતમ', hi: 'औसत न्यूनतम', mr: 'सरासरी किमान', pa: 'ਔਸਤ ਘੱਟੋ-ਘੱਟ', ta: 'சராசரி குறைந்தபட்சம்' },
    avgMax: { en: 'Avg Max', gu: 'સરેરાશ મહત્તમ', hi: 'औसत अधिकतम', mr: 'सरासरी कमाल', pa: 'ਔਸਤ ਵੱਧ ਤੋਂ ਵੱਧ', ta: 'சராசரி அதிகபட்சம்' },
    groupBy: { en: 'Group by Crop (Average)', gu: 'ફસલ પ્રમાણે જુઓ (સરેરાશ)', hi: 'फसल के अनुसार देखें (औसत)', mr: 'पिकानुसार पहा (सरासरी)', pa: 'ਫ਼ਸਲ ਅਨੁਸਾਰ ਦੇਖੋ (ਔਸਤ)', ta: 'பயிர் வாரியாகப் பார்க்க (சராசரி)' },
    showAll: { en: 'Show All Mandis', gu: 'બધી મંડીઓ જુઓ', hi: 'सभी मंडियां देखें', mr: 'सर्व मंड्या पहा', pa: 'ਸਾਰੀਆਂ ਮੰਡੀਆਂ ਦੇਖੋ', ta: 'அனைத்து மண்டிகளையும் காட்டு' },
  } as const;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchMandiPrices(state)
      .then((d) => { if (!cancelled) setPrices(d); })
      .catch(() => { if (!cancelled) setPrices([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [state]);

  const handleStateChange = (value: string) => {
    setMandiState(value);
    setState(value);
  };

  const stateLabel = MANDI_STATES.find((x) => x.value === state)?.label ?? state;

  useEffect(() => {
    if (!user) return;
    supabase.from('mandi_alerts').select('crop, target_price').eq('user_id', user.id).then(({ data }) => {
      if (data) {
        const alertMap: Record<string, number> = {};
        data.forEach(a => { alertMap[a.crop] = a.target_price; });
        setAlerts(alertMap);
      }
    });
  }, [user]);

  const handleSaveAlert = async () => {
    if (!user) { navigate('/login'); return; }
    if (!alertCrop || !alertPrice) return;

    setSavingAlert(true);
    try {
      const { error } = await supabase.from('mandi_alerts').upsert({
        user_id: user.id,
        crop: alertCrop,
        target_price: Number(alertPrice)
      }, { onConflict: 'user_id,crop' });

      if (error) throw error;
      
      setAlerts(prev => ({ ...prev, [alertCrop]: Number(alertPrice) }));
      setAlertCrop(null);
      setAlertPrice('');
    } catch (err) {
      alert('Alert save nahi hua. Dobara try karein.');
    } finally {
      setSavingAlert(false);
    }
  };

  const handleRemoveAlert = async () => {
    if (!user || !alertCrop) return;
    setSavingAlert(true);
    try {
      const { error } = await supabase.from('mandi_alerts').delete().eq('user_id', user.id).eq('crop', alertCrop);
      if (error) throw error;

      setAlerts(prev => {
        const newAlerts = { ...prev };
        delete newAlerts[alertCrop];
        return newAlerts;
      });
      setAlertCrop(null);
      setAlertPrice('');
    } catch (err) {
      alert('Alert remove nahi hua.');
    } finally {
      setSavingAlert(false);
    }
  };

  // --- SMART GROUPING LOGIC (Only latest date) ---
  const groupedPrices = useMemo(() => {
    if (prices.length === 0) return [];

    // 1. Find the latest date in the dataset
    const validDates = prices.map(p => p.date).filter(Boolean);
    if (validDates.length === 0) return [];
    const latestDate = validDates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

    // 2. Filter only prices from the latest date
    const latestPrices = prices.filter(p => p.date === latestDate);

    // 3. Group by commodity
    const map = new Map<string, { commodity: string; category: string; date: string; modalSum: number; minSum: number; maxSum: number; count: number }>();

    latestPrices.forEach(p => {
      const existing = map.get(p.commodity);
      if (existing) {
        existing.modalSum += p.modalPrice;
        existing.minSum += p.minPrice;
        existing.maxSum += p.maxPrice;
        existing.count += 1;
      } else {
        map.set(p.commodity, {
          commodity: p.commodity,
          category: p.category,
          date: latestDate,
          modalSum: p.modalPrice,
          minSum: p.minPrice,
          maxSum: p.maxPrice,
          count: 1,
        });
      }
    });

    return Array.from(map.values()).map(g => ({
      commodity: g.commodity,
      category: g.category,
      date: g.date,
      avgModal: Math.round(g.modalSum / g.count),
      avgMin: Math.round(g.minSum / g.count),
      avgMax: Math.round(g.maxSum / g.count),
      marketCount: g.count
    })).sort((a, b) => a.commodity.localeCompare(b.commodity));
  }, [prices]);

  return (
    <div className="page-enter pb-24 relative">
      <p className="eyebrow">06 / mandi</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-.05em]">{copy.mandi}</h1>
      <p className="mt-2 text-sm text-[hsl(var(--muted-foreground))]">
        {t.title[lang](stateLabel)}
      </p>

      <label className="mt-3 block text-xs font-bold text-[hsl(var(--muted-foreground))]">
        {t.chooseState[lang]}
        <select
          value={state}
          onChange={(e) => handleStateChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 text-base font-bold text-[hsl(var(--foreground))] outline-none"
        >
          {MANDI_STATES.map((x) => (
            <option key={x.value} value={x.value}>{x.label}</option>
          ))}
        </select>
      </label>

      {/* Nav Cards (Translated) */}
      <Link href="/sell" className="mt-4 flex items-center gap-3 rounded-[1.35rem] border border-[hsl(var(--primary)/.3)] bg-[hsl(var(--primary)/.08)] p-4 no-underline">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] text-xl">🌾</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[hsl(var(--foreground))]">{t.sellCrop[lang]}</p>
          <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">{t.sellSub[lang]}</p>
        </div>
        <ArrowRight size={18} className="shrink-0 text-[hsl(var(--primary))]" />
      </Link>

      <Link href="/listings" className="mt-3 flex items-center gap-3 rounded-[1.35rem] border border-[hsl(var(--primary)/.3)] bg-[hsl(var(--primary)/.08)] p-4 no-underline">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] text-xl">🛒</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[hsl(var(--foreground))]">{t.browseCrop[lang]}</p>
          <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">{t.browseSub[lang]}</p>
        </div>
        <ArrowRight size={18} className="shrink-0 text-[hsl(var(--primary))]" />
      </Link>

      <Link href="/my-listings" className="mt-3 flex items-center gap-3 rounded-[1.35rem] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 no-underline">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[hsl(var(--muted))] text-xl">📋</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[hsl(var(--foreground))]">{t.myListings[lang]}</p>
          <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">{t.myListingsSub[lang]}</p>
        </div>
        <ArrowRight size={18} className="shrink-0 text-[hsl(var(--primary))]" />
      </Link>

      {loading ? (
        <div className="mt-6 flex justify-center"><Loader2 className="animate-spin text-gray-500" /></div>
      ) : prices.length === 0 ? (
        <p className="mt-6 text-sm text-[hsl(var(--muted-foreground))]">{t.noData[lang]}</p>
      ) : (
        <>
          <div className="mt-6 flex rounded-lg bg-[hsl(var(--muted))] p-1">
            <button onClick={() => setViewMode('grouped')} className={`flex-1 rounded-md py-1.5 text-xs font-bold transition-colors ${viewMode === 'grouped' ? 'bg-white shadow-sm text-[hsl(var(--foreground))]' : 'text-[hsl(var(--muted-foreground))]'}`}>
              {t.groupBy[lang]}
            </button>
            <button onClick={() => setViewMode('all')} className={`flex-1 rounded-md py-1.5 text-xs font-bold transition-colors ${viewMode === 'all' ? 'bg-white shadow-sm text-[hsl(var(--foreground))]' : 'text-[hsl(var(--muted-foreground))]'}`}>
              {t.showAll[lang]}
            </button>
          </div>

          <div className="mt-4 grid gap-3">
            {viewMode === 'grouped' ? (
              groupedPrices.map((p) => {
                const activeAlert = alerts[p.commodity];
                return (
                  <div key={p.commodity} className="rounded-xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] p-4">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold">{translateCommodity(p.commodity, language)}</h3>
                          <span className={`rounded-md px-2 py-0.5 text-[.6rem] font-bold ${p.category === 'vegetable' ? 'bg-orange-100 text-orange-800' : 'bg-green-100 text-green-800'}`}>
                            {p.category === 'vegetable' ? '🥬' : '🌾'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">{p.marketCount} {language === 'gu' ? 'મંડીઓ' : 'mandiyo'} · {p.date}</p>
                      </div>
                      <div className="ml-3 text-right">
                        <p className="text-xl font-bold">₹{p.avgModal}</p>
                        <p className="text-[10px] text-[hsl(var(--muted-foreground))]">{t.avgModal[lang]}</p>
                      </div>
                    </div>
                    
                    <div className="mt-3 flex items-center justify-between border-t border-[hsl(var(--border))] pt-2">
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">{t.avgMin[lang]} ₹{p.avgMin} · {t.avgMax[lang]} ₹{p.avgMax}</p>
                      
                      <button 
                        onClick={() => { setAlertCrop(p.commodity); setAlertPrice(activeAlert ? String(activeAlert) : ''); }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition-colors ${activeAlert ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                      >
                        <Bell size={12} className={activeAlert ? 'fill-orange-500' : ''} />
                        {activeAlert ? `${t.alertActive[lang]}${activeAlert}` : t.setAlert[lang]}
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              prices.map((p, i) => (
                <div key={`${p.commodity}-${p.market}-${i}`} className="rounded-xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] p-4">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold">{translateCommodity(p.commodity, language)}</h3>
                        <span className={`rounded-md px-2 py-0.5 text-[.6rem] font-bold ${p.category === 'vegetable' ? 'bg-orange-100 text-orange-800' : 'bg-green-100 text-green-800'}`}>
                          {p.category === 'vegetable' ? '🥬' : '🌾'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">{p.market} · {p.date}</p>
                    </div>
                    <p className="ml-3 text-xl font-bold">₹{p.modalPrice}</p>
                  </div>
                  <p className="mt-2 text-xs text-[hsl(var(--muted-foreground))]">{t.avgMin[lang]} ₹{p.minPrice} · {t.avgMax[lang]} ₹{p.maxPrice}</p>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* ALERT MODAL */}
      {alertCrop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[hsl(var(--card))] p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2"><Bell size={18} /> {t.setAlert[lang]}</h3>
              <button onClick={() => setAlertCrop(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            
            <p className="text-sm font-bold text-[hsl(var(--primary))] mb-3 text-center">
              {translateCommodity(alertCrop, language)}
            </p>
            
            <div>
              <label className="text-xs font-bold text-gray-500">{t.targetPrice[lang]}</label>
              <input 
                type="number" 
                value={alertPrice} 
                onChange={e => setAlertPrice(e.target.value)} 
                placeholder="e.g. 7500"
                className="w-full rounded-xl border border-[hsl(var(--border))] bg-transparent p-3 text-lg font-bold outline-none mt-1" 
              />
            </div>

            <div className="mt-5 flex gap-2">
              {alerts[alertCrop] ? (
                <button onClick={handleRemoveAlert} disabled={savingAlert} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-red-50 py-3 text-sm font-bold text-red-600 disabled:opacity-50">
                  <Trash2 size={16} /> {t.removeAlert[lang]}
                </button>
              ) : (
                <button onClick={() => setAlertCrop(null)} className="flex-1 rounded-xl border border-[hsl(var(--border))] py-3 text-sm font-bold text-gray-600">{t.cancel[lang]}</button>
              )}
              
              <button onClick={handleSaveAlert} disabled={savingAlert || !alertPrice} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] py-3 text-sm font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-50">
                {savingAlert && <Loader2 className="animate-spin" size={16} />} {t.save[lang]}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
  }

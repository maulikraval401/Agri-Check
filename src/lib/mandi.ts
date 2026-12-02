// API key ab Vercel ke environment variable se aayegi (VITE_DATA_GOV_KEY)
const API_KEY = (import.meta as any).env?.VITE_DATA_GOV_KEY || '';
const RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';

export type MandiPrice = {
  market: string;
  commodity: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  date: string;
  category: 'crop' | 'vegetable' | 'other';
};

export const MANDI_STATES: { value: string; label: string }[] = [
  { value: 'Andhra Pradesh', label: 'Andhra Pradesh' },
  { value: 'Assam', label: 'Assam' },
  { value: 'Bihar', label: 'Bihar' },
  { value: 'Chattisgarh', label: 'Chhattisgarh' },
  { value: 'NCT of Delhi', label: 'Delhi' },
  { value: 'Goa', label: 'Goa' },
  { value: 'Gujarat', label: 'Gujarat' },
  { value: 'Haryana', label: 'Haryana' },
  { value: 'Himachal Pradesh', label: 'Himachal Pradesh' },
  { value: 'Jammu and Kashmir', label: 'Jammu & Kashmir' },
  { value: 'Jharkhand', label: 'Jharkhand' },
  { value: 'Karnataka', label: 'Karnataka' },
  { value: 'Kerala', label: 'Kerala' },
  { value: 'Madhya Pradesh', label: 'Madhya Pradesh' },
  { value: 'Maharashtra', label: 'Maharashtra' },
  { value: 'Odisha', label: 'Odisha' },
  { value: 'Punjab', label: 'Punjab' },
  { value: 'Rajasthan', label: 'Rajasthan' },
  { value: 'Tamil Nadu', label: 'Tamil Nadu' },
  { value: 'Telangana', label: 'Telangana' },
  { value: 'Uttar Pradesh', label: 'Uttar Pradesh' },
  { value: 'Uttrakhand', label: 'Uttarakhand' },
  { value: 'West Bengal', label: 'West Bengal' },
];

export const DEFAULT_MANDI_STATE = 'Gujarat';
const STATE_KEY = 'agri_mandi_state';

export function getMandiState(): string {
  try {
    const s = localStorage.getItem(STATE_KEY);
    if (s && MANDI_STATES.some((x) => x.value === s)) return s;
  } catch {}
  return DEFAULT_MANDI_STATE;
}

export function setMandiState(state: string) {
  try {
    localStorage.setItem(STATE_KEY, state);
  } catch {}
}

const CROPS = ['Cotton', 'Groundnut', 'Wheat', 'Bajra', 'Cumin', 'Castor', 'Sesamum', 'Mustard', 'Bengal Gram', 'Soyabean', 'Paddy', 'Rice', 'Maize', 'Jowar', 'Tur', 'Arhar', 'Moong', 'Green Gram', 'Black Gram', 'Urad', 'Gram', 'Rapeseed', 'Sunflower', 'Barley', 'Masoor', 'Lentil', 'Ragi', 'Sugarcane', 'Jute', 'Coconut', 'Arecanut', 'Turmeric', 'Dry Chillies', 'Coriander Seed', 'Fenugreek'];
const VEGETABLES = ['Tomato', 'Potato', 'Onion', 'Cabbage', 'Cauliflower', 'Brinjal', 'Bhindi', 'Ladies Finger', 'Cucumber', 'Kheera', 'Green Chilli', 'Capsicum', 'Carrot', 'Radish', 'Spinach', 'Palak', 'Bottle Gourd', 'Bitter Gourd', 'Ridge Gourd', 'Snake Gourd', 'Pumpkin', 'Drumstick', 'Beans', 'Peas', 'Methi', 'Coriander', 'Garlic', 'Ginger', 'Lemon', 'Banana', 'Mango'];

function getCategory(commodity: string): 'crop' | 'vegetable' | 'other' {
  const c = commodity.toLowerCase();
  if (CROPS.some((crop) => c.includes(crop.toLowerCase()))) return 'crop';
  if (VEGETABLES.some((veg) => c.includes(veg.toLowerCase()))) return 'vegetable';
  return 'other';
}

const CACHE_TIME = 30 * 60 * 1000; // 30 minutes
const cacheKey = (state: string) => `agri_mandi_cache_${state}`;

function readCache(state: string): { timestamp: number; data: MandiPrice[] } | null {
  try {
    const raw = localStorage.getItem(cacheKey(state));
    if (!raw) return null;
    const c = JSON.parse(raw);
    return Array.isArray(c?.data) ? c : null;
  } catch {
    return null;
  }
}

export async function fetchMandiPrices(state: string = getMandiState()): Promise<MandiPrice[]> {
  const cached = readCache(state);
  if (cached && Date.now() - cached.timestamp < CACHE_TIME) return cached.data;

  try {
    if (!API_KEY) {
      console.warn("Mandi API key missing. Please add VITE_DATA_GOV_KEY to Vercel.");
      return cached?.data ?? [];
    }

    const url = `https://api.data.gov.in/resource/${RESOURCE_ID}?api-key=${API_KEY}&format=json&limit=2000&filters[state.keyword]=${encodeURIComponent(state)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`API ${res.status}`);

    const json = await res.json();
    const records: any[] = json.records || [];

    const mapped: MandiPrice[] = records
      .map((r) => {
        let name: string = r.commodity || 'Unknown';
        if (name === 'Paddy' || name.startsWith('Paddy(')) name = 'Rice';
        if (name === 'Soyabean') name = 'Soybean';
        return {
          market: r.market || r.district || 'Unknown',
          commodity: name,
          minPrice: parseInt(r.min_price) || 0,
          maxPrice: parseInt(r.max_price) || 0,
          modalPrice: parseInt(r.modal_price) || 0,
          date: r.arrival_date || '',
          category: getCategory(name),
        };
      })
      .filter((r) => r.modalPrice > 0);

    if (mapped.length > 0) {
      try {
        localStorage.setItem(cacheKey(state), JSON.stringify({ timestamp: Date.now(), data: mapped }));
      } catch {}
      return mapped;
    }
    return cached?.data ?? [];
  } catch (err) {
    console.error('Mandi fetch error:', err);
    return cached?.data ?? [];
  }
  }

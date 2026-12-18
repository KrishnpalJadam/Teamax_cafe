// Client & Server API utility for TeaMax Cafe website

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://185.158.66.148.host.secureserver.net/teamax-api/api/v1';
export const FALLBACK_API_BASE_URL = 'https://185.158.66.148.host.secureserver.net/teamax-api/api/v1';

async function fetchFromApi<T>(endpoint: string, options: RequestInit = {}): Promise<T | null> {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const isServer = typeof window === 'undefined';
  const hasExplicitCache = 'cache' in options || 'next' in options;
  const fetchOptions: RequestInit = isServer
    ? hasExplicitCache
      ? { ...options, headers }
      : { next: { revalidate: 60 }, ...options, headers }
    : { cache: 'no-store', ...options, headers };

  try {
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);
    } catch (networkErr) {
      if (API_BASE_URL !== FALLBACK_API_BASE_URL) {
        res = await fetch(`${FALLBACK_API_BASE_URL}${endpoint}`, fetchOptions);
      } else {
        throw networkErr;
      }
    }

    if (!res.ok) {
      console.warn(`[API] Failed to fetch ${endpoint}: ${res.status} ${res.statusText}`);
      return null;
    }

    const json = await res.json();
    return json.data !== undefined ? json.data : json;
  } catch (err: any) {
    console.warn(`[API Network Error] ${endpoint}:`, err.message);
    return null;
  }
}

// 1. Featured products logic:
// Returns up to 6 eligible featured items (exactly 6 if 6+ available, or available count if < 6)
export async function getFeaturedProducts(limit = 6) {
  const data = await fetchFromApi<any[]>(`/menu-items/featured?limit=${limit}`);
  if (Array.isArray(data) && data.length > 0) {
    return data.slice(0, 6);
  }
  return null;
}

// 2. Common Menu logic:
// Common menu items & categories shared across all franchises
export async function getCommonMenu(categoryId?: string, limit: number = 200, page?: number) {
  const params = new URLSearchParams();
  if (categoryId) params.append('categoryId', categoryId);
  if (limit) params.append('limit', String(limit));
  if (page) params.append('page', String(page));
  const query = params.toString() ? `?${params.toString()}` : '';
  const data = await fetchFromApi<any[]>(`/menu-items${query}`);
  return Array.isArray(data) ? data : [];
}

export async function getCommonCategories() {
  const data = await fetchFromApi<any[]>('/categories?status=active');
  return Array.isArray(data) ? data : [];
}

// 3. Common Offer logic:
// Returns the single active central offer displayed on all franchise pages
export async function getPrimaryOffer() {
  return fetchFromApi<any>('/offers/primary');
}

// 4. All active offers for /offers page
export async function getAllOffers() {
  const data = await fetchFromApi<any[]>('/offers?activeOnly=true');
  return Array.isArray(data) ? data : [];
}

// 5. Centres / Franchises
export async function getCentres(status = 'active') {
  const data = await fetchFromApi<any[]>(`/centres?status=${status}`);
  return Array.isArray(data) ? data : [];
}

export async function getCentreBySlugOrId(idOrSlug: string) {
  const cleaned = idOrSlug.trim();
  const direct = await fetchFromApi<any>(`/centres/${encodeURIComponent(cleaned)}`);
  if (direct) return direct;

  // Fallback when a stored centre slug in the DB has accidental leading/trailing spaces
  const centres = await getCentres('active');
  if (Array.isArray(centres)) {
    const target = cleaned.toLowerCase();
    const match = centres.find((c: any) => {
      const storedSlug = typeof c?.slug === 'string' ? c.slug.trim().toLowerCase() : '';
      const storedId = c?.id != null ? String(c.id).trim().toLowerCase() : '';
      return storedSlug === target || storedId === target;
    });
    if (match) {
      if (match.id != null) {
        const byId = await fetchFromApi<any>(`/centres/${encodeURIComponent(String(match.id))}`);
        if (byId) return byId;
      }
      if (typeof match.slug === 'string' && match.slug !== cleaned) {
        const byRawSlug = await fetchFromApi<any>(`/centres/${encodeURIComponent(match.slug)}`);
        if (byRawSlug) return byRawSlug;
      }
      return match;
    }
  }

  return null;
}

// 6. Lead Generation
export async function submitFranchisePabblyInquiry(payload: {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  startDate: string;
  hasSpace: string;
  source?: string;
}) {
  const url = `${API_BASE_URL}/franchise/inquiry`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    let errorMsg = json.message || 'Unable to submit your enquiry. Please try again.';
    if (Array.isArray(json.error)) {
      errorMsg = json.error.map((e: any) => e.message).join(', ');
    }
    throw new Error(errorMsg);
  }
  return json;
}

export async function submitFranchiseEnquiry(payload: {
  fullName: string;
  mobile?: string;
  phone?: string;
  email: string;
  city: string;
  state: string;
  budget: string;
  space?: string;
  notes?: string;
  consent?: boolean;
}) {
  const res = await fetch(`${API_BASE_URL}/enquiries/franchise`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || 'Failed to submit franchise application');
  }
  return json;
}

// 7. Blogs
function normalizeSlugValue(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/^\/+|\/+$/g, '') : '';
}

const SERVER_BLOGS_CACHE_TTL_MS = 60_000;
const serverBlogsCache = new Map<string, { data: any[]; expiresAt: number }>();

export async function getBlogs(category?: string) {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  const cacheKey = query || '__all__';
  const isServer = typeof window === 'undefined';

  if (isServer) {
    const cached = serverBlogsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  // /blogs response exceeds Next.js's 2MB fetch data-cache limit; skip Next data-cache via cache: 'default' + in-memory TTL on server
  const data = await fetchFromApi<any[]>(`/blogs${query}`, isServer ? { cache: 'default' } : {});
  const list = Array.isArray(data) ? data : [];

  if (isServer && list.length > 0) {
    serverBlogsCache.set(cacheKey, {
      data: list,
      expiresAt: Date.now() + SERVER_BLOGS_CACHE_TTL_MS,
    });
  }

  return list;
}

export async function getBlogBySlug(idOrSlug: string) {
  const cleaned = normalizeSlugValue(idOrSlug);
  if (!cleaned) return null;

  const direct = await fetchFromApi<any>(`/blogs/${encodeURIComponent(cleaned)}`);
  if (direct) return direct;

  // Fallback when a stored blog slug in the DB has accidental leading/trailing slashes or whitespace
  const blogs = await getBlogs();
  if (Array.isArray(blogs)) {
    const target = cleaned.toLowerCase();
    const match = blogs.find((b: any) => {
      const storedSlug = normalizeSlugValue(b?.slug).toLowerCase();
      const storedId = b?.id != null ? String(b.id).trim().toLowerCase() : '';
      return storedSlug === target || storedId === target;
    });
    if (match) {
      if (match.id != null) {
        const byId = await fetchFromApi<any>(`/blogs/${encodeURIComponent(String(match.id))}`);
        if (byId) return byId;
      }
      return match;
    }
  }

  return null;
}

// 8. Reviews & Testimonials
export async function getReviews(params: {
  displayOn?: string;
  reviewType?: string;
  categoryId?: string;
  relatedCentreId?: string;
  isFeatured?: boolean;
  status?: string;
} = {}) {
  const query = new URLSearchParams(
    Object.entries(params).reduce((acc, [k, v]) => {
      if (v !== undefined && v !== null && v !== '') acc[k] = String(v);
      return acc;
    }, {} as Record<string, string>)
  ).toString();
  const data = await fetchFromApi<any[]>(`/reviews${query ? `?${query}` : ''}`);
  return Array.isArray(data) ? data : [];
}

export async function getReviewCategories(): Promise<any[]> {
  const data = await fetchFromApi<any>('/settings/review_categories');
  const list = Array.isArray(data?.value) ? data.value : (Array.isArray(data) ? data : []);
  if (list.length > 0) return list;
  return [
    { id: "all", name: "All Reviews", icon: "all" },
    { id: "franchise", name: "Franchise Partner Reviews", icon: "franchise" },
    { id: "staff", name: "Staff Reviews", icon: "staff" },
    { id: "customer", name: "Customer Reviews", icon: "customer" },
  ];
}

// 9. Moments (A Little Look Inside)
export async function getMoments(): Promise<string[]> {
  const data = await fetchFromApi<any>('/settings/moments');
  if (!data) return [];
  const raw = data?.images || (Array.isArray(data) ? data : []);
  return Array.isArray(raw) ? raw.filter((s: any) => typeof s === 'string' && s.trim()) : [];
}

// 10. Franchise Opportunities (Dynamic CMS)
export type DynamicFranchiseOpportunity = {
  id: string | number;
  franchiseName: string;
  slug: string;
  country: string;
  state: string;
  city: string;
  status?: string;
  isFeatured?: boolean;
  minBudget?: string;
  spaceRequired?: string;
  timelineDays?: string;
  royalty?: string;
  margins?: string;
  primaryImage: string;
  shortDescription: string;
  description: string;
  editorialLead?: string;
  editorialBody?: string;
  primeLocations?: Array<{ name: string; desc: string }>;
  faqs?: Array<{ q: string; a: string }>;
  seoTitle?: string;
  metaDescription?: string;
  seoKeywords?: string;
  applicantCount?: number;
  createdAt?: string;
  updatedAt?: string;
};

const DEFAULT_FRANCHISE_OPPORTUNITIES: DynamicFranchiseOpportunity[] = [
  {
    id: 'teamax-kompally',
    franchiseName: 'TeaMax Cafe – Kompally',
    slug: 'teamax-kompally',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    status: 'active',
    minBudget: '₹3.69 Lakhs*',
    spaceRequired: '100 – 200 sq.ft',
    timelineDays: '25 – 30 Days',
    royalty: 'Zero Royalty (100% Profits to You)',
    margins: '55% – 65% Gross Margins',
    shortDescription: 'Bring the TeaMax café experience to Kompally, Hyderabad.',
    description: '<p>Become a part of the <strong>TeaMax</strong> franchise network and build a memorable café experience.</p>',
    primaryImage: 'https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg',
  },
  {
    id: 'teamax-gachibowli',
    franchiseName: 'TeaMax Cafe – Gachibowli',
    slug: 'teamax-gachibowli',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    status: 'active',
    minBudget: '₹3.69 Lakhs*',
    spaceRequired: '100 – 200 sq.ft',
    timelineDays: '25 – 30 Days',
    royalty: 'Zero Royalty (100% Profits to You)',
    margins: '55% – 65% Gross Margins',
    shortDescription: 'Explore a TeaMax franchise opportunity in Gachibowli.',
    description: '<p>Partner with TeaMax and create a welcoming destination for tea lovers.</p>',
    primaryImage: 'https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg',
  },
  {
    id: 'teamax-indore',
    franchiseName: 'TeaMax Cafe – Indore',
    slug: 'teamax-indore',
    country: 'India',
    state: 'Madhya Pradesh',
    city: 'Indore',
    status: 'active',
    minBudget: '₹3.69 Lakhs*',
    spaceRequired: '100 – 200 sq.ft',
    timelineDays: '25 – 30 Days',
    royalty: 'Zero Royalty (100% Profits to You)',
    margins: '55% – 65% Gross Margins',
    shortDescription: 'Build your TeaMax franchise in the vibrant city of Indore.',
    description: '<p>Join the TeaMax franchise family and bring quality tea, coffee and food to your city.</p>',
    primaryImage: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1000&auto=format&fit=crop&q=80',
  },
  {
    id: 'teamax-bhopal',
    franchiseName: 'TeaMax Cafe – Bhopal',
    slug: 'teamax-bhopal',
    country: 'India',
    state: 'Madhya Pradesh',
    city: 'Bhopal',
    status: 'active',
    minBudget: '₹3.69 Lakhs*',
    spaceRequired: '100 – 200 sq.ft',
    timelineDays: '25 – 30 Days',
    royalty: 'Zero Royalty (100% Profits to You)',
    margins: '55% – 65% Gross Margins',
    shortDescription: 'Discover the TeaMax franchise opportunity in Bhopal.',
    description: '<p>Create a warm café destination for tea and coffee lovers with TeaMax.</p>',
    primaryImage: 'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?w=1000&auto=format&fit=crop&q=80',
  },
];


export async function getFranchiseOpportunities(
  status = "active"
): Promise<DynamicFranchiseOpportunity[]> {
  const query = status
    ? `?status=${encodeURIComponent(status)}`
    : "";

  const data = await fetchFromApi<DynamicFranchiseOpportunity[]>(
    `/franchise-opportunities${query}`
  );

  // API returned a valid array, including an empty array
  if (Array.isArray(data)) {
    return data;
  }

  // API failed: use fallback data
  console.warn(
    "Franchise API unavailable. Using default franchise data."
  );

  return DEFAULT_FRANCHISE_OPPORTUNITIES;
}


export async function getFranchiseOpportunityBySlug(slug: string): Promise<DynamicFranchiseOpportunity | null> {
  const data = await fetchFromApi<DynamicFranchiseOpportunity>(`/franchise-opportunities/${encodeURIComponent(slug)}`);
  if (data && data.slug) {
    return data;
  }
  return DEFAULT_FRANCHISE_OPPORTUNITIES.find((item) => item.slug === slug) || null;
}

export async function submitFranchiseOpportunityInquiry(slug: string, inquiryData: any) {
  const url = `${API_BASE_URL}/franchise-opportunities/${encodeURIComponent(slug)}/inquiries`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(inquiryData),
  });
  return res.json().catch(() => ({}));
}

export interface CentrePosMenuCategory {
  id: string;
  name: string;
  parentName?: string | null;
  itemCount: number;
}

export interface CentrePosMenuItem {
  id: string;
  name: string;
  price: number;
  originalPrice: number;
  taxRate: number;
  prepTimeMin: number;
  categoryId: string;
  categoryName: string;
  parentCategoryId?: string | null;
  parentCategoryName?: string | null;
  description?: string;
  imageUrl?: string | null;
  isFeatured?: boolean;
  isPopular?: boolean;
}

export interface CentrePosMenuResponse {
  linkedToPos: boolean;
  source: 'POS' | 'CMS_FALLBACK';
  canPlacePosOrder: boolean;
  cafe: { id: string; name: string; slug: string; currency: string } | null;
  categories: CentrePosMenuCategory[];
  items: CentrePosMenuItem[];
}

export async function getCentrePosMenu(idOrSlug: string): Promise<CentrePosMenuResponse | null> {
  const cleaned = String(idOrSlug || '').trim();
  if (!cleaned) return null;
  return fetchFromApi<CentrePosMenuResponse>(`/centres/${encodeURIComponent(cleaned)}/pos-menu`);
}

export async function placeCentreOnlineOrder(
  idOrSlug: string,
  payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    orderType?: 'TAKEAWAY' | 'DINE_IN';
    notes?: string;
    items: { serviceId: string; qty: number }[];
  }
) {
  const cleaned = String(idOrSlug || '').trim();
  const url = `${API_BASE_URL}/centres/${encodeURIComponent(cleaned)}/online-order`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || 'Could not place your order. Please try again.');
  }
  return json?.data ?? json;
}

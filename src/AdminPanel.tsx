import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { db } from './firebase';
import { loginWithGoogle, logout } from './firebaseAuth';
import { 
  collection, 
  addDoc, 
  setDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  deleteDoc, 
  doc, 
  updateDoc, 
  serverTimestamp, 
  writeBatch,
  getDocs,
  getCountFromServer,
  limit,
  startAfter,
  where,
  QueryDocumentSnapshot
} from 'firebase/firestore';
import { Product, Category, Designer, SiteConfig, InstallmentPlan } from './types';
import { products as initialProducts } from './data';
import { Plus, ChevronUp, ChevronDown, Trash2, Edit2, LogOut, ImagePlus, UserCircle, Settings, Hash, Sparkles, Eye, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Heart, CornerDownRight, FolderTree, Dices, TrendingUp, Search, Send, Calculator, Percent, DollarSign, RefreshCw, Instagram, Truck } from 'lucide-react';
import { ProductModal } from './components/ProductModal';
import { 
  getCategoryAncestors, 
  getCategoryBreadcrumb, 
  getCategoryHierarchyLabel, 
  getCategoryDepth, 
  getAllDescendantCategoryIds, 
  getHierarchicalCategories 
} from './categoryUtils';

// Removed inline Category interface

import { ImageMigrationTool } from './components/ImageMigrationTool';
import { RandomPickerTool } from './components/RandomPickerTool';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { TelegramGroupsManager } from './components/TelegramGroupsManager';
import { formatScale } from './scaleUtils';
import { matchesProductSearch } from './searchUtils';
import {
  processWhatsAppTemplate,
  DEFAULT_INSTALLMENT_PLANS,
  DEFAULT_PAYMENT_FEE_RATE,
  calculateInstallmentQuote,
  calculateWaitTimePaymentPlan,
  WAIT_TIME_OPTIONS,
  WaitDaysOption,
  SelectedPaymentModes,
  DEFAULT_PAYMENT_DEFAULT_MESSAGE,
  DEFAULT_PAYMENT_MONTHLY_MESSAGE,
  DEFAULT_SHIPPING_PAID_MESSAGE,
  DEFAULT_SHIPPING_FREE_MESSAGE,
  DEFAULT_GRATIS_MESSAGE,
  DEFAULT_EXTRA_IMAGE_MESSAGE,
  formatCurrencyValue,
  DEFAULT_ADMIN_QUOTE_TEMPLATE,
  DEFAULT_USER_INQUIRY_TEMPLATE,
} from './templateUtils';

// ... other imports ...

function AdminPanelContent() {
  const { user, isAdmin, loading } = useAuth();

  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-on-surface">
        <img src="/logo-ippolav.png" alt="Loading..." className="w-16 h-16 animate-scale-pulse object-contain" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-on-surface">
        <div className="max-w-md w-full p-8 bg-surface-container-low border border-outline-variant/30 rounded-xl text-center space-y-6">
          <h1 className="font-serif text-3xl font-bold text-on-surface">Admin Portal</h1>
          <p className="text-on-surface-variant text-sm">Inicia sesión de forma segura para gestionar el catálogo.</p>
          <button 
            onClick={loginWithGoogle}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-white text-black font-semibold rounded-lg hover:bg-gray-100 transition-colors"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Ingresar con Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-on-surface">
        <div className="max-w-md w-full p-8 bg-surface-container-low border border-error/30 rounded-xl text-center space-y-6">
          <h1 className="font-serif text-2xl font-bold text-error">Acceso Denegado</h1>
          <p className="text-on-surface-variant text-sm">Tu cuenta ({user.email}) no tiene permisos de administrador.</p>
          <button 
            onClick={logout}
            className="px-6 py-2 border border-outline-variant/50 text-on-surface hover:text-primary rounded-lg transition-colors"
          >
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }

  return <AdminDashboard onLogout={logout} />;
}

const globalAdminLoadedImages = new Set<string>();

// Función para extraer el prefijo, número y longitud de dígitos de un identificador como "#045" o "FIG-010"
export function parseNumericId(idString: string | undefined | null): { prefix: string; num: number; digits: number } | null {
  if (!idString || typeof idString !== 'string') return null;
  const trimmed = idString.trim();
  const match = trimmed.match(/^([^0-9]*)(\d+)$/);
  if (!match) return null;
  const prefix = match[1];
  const digits = match[2].length;
  const num = parseInt(match[2], 10);
  return isNaN(num) ? null : { prefix, num, digits };
}

function AdminFigureThumbnail({ src, alt }: { src?: string; alt: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(() => (src ? globalAdminLoadedImages.has(src) : false));
  const [isLoaded, setIsLoaded] = useState(() => (src ? globalAdminLoadedImages.has(src) : false));
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (!src || globalAdminLoadedImages.has(src)) {
      setShouldLoad(true);
      if (src && globalAdminLoadedImages.has(src)) setIsLoaded(true);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    if (!('IntersectionObserver' in window)) {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setShouldLoad(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: '300px 0px 300px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  if (!src || hasError) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center text-outline bg-surface-container-lowest">
        <ImagePlus className="w-6 h-6 opacity-30" />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-surface-container-lowest">
      {!isLoaded && (
        <div className="absolute inset-0 bg-surface-container-high/40 animate-pulse flex items-center justify-center">
          <ImagePlus className="w-5 h-5 text-outline/30" />
        </div>
      )}
      {shouldLoad && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
          onLoad={() => {
            globalAdminLoadedImages.add(src);
            setIsLoaded(true);
          }}
          className={`w-full h-full object-cover group-hover:scale-105 transition-all duration-300 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [figures, setFigures] = useState<Product[]>([]);
  const [figuresLoading, setFiguresLoading] = useState(true);
  const [totalAdminFigures, setTotalAdminFigures] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [designers, setDesigners] = useState<Designer[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>({
    whatsapp: '',
    instagram: '',
    facebook: '',
    youtube: '',
    whatsappMessageTemplate: 'Hola IPPOLAV STUDIO, me interesa encargar la figura {figura}. ¿Tienen disponibilidad?'
  });
  const [initialLoading, setInitialLoading] = useState(true);
  
  // views: figures-list, figure-form, categories-list, category-form, designers-list, designer-form, config, migration, random-picker, analytics, telegram
  const [view, setView] = useState<'figures-list' | 'figure-form' | 'categories-list' | 'category-form' | 'designers-list' | 'designer-form' | 'config' | 'migration' | 'random-picker' | 'analytics' | 'telegram'>('figures-list');
  const [editingFigure, setEditingFigure] = useState<Product | null>(null);
  const [previewingFigure, setPreviewingFigure] = useState<Product | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [initialCategoryParentId, setInitialCategoryParentId] = useState<string>('');
  const [categoryViewMode, setCategoryViewMode] = useState<'hierarchy' | 'flat'>('hierarchy');
  const [editingDesigner, setEditingDesigner] = useState<Designer | null>(null);

  const [figureSearch, setFigureSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [figureFilterCategory, setFigureFilterCategory] = useState('all');
  const [figureSortBy, setFigureSortBy] = useState<'default' | 'name-asc' | 'name-desc' | 'id-asc' | 'id-desc' | 'recent' | 'oldest'>('default');
  const [figuresPerPage, setFiguresPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Categorías ordenadas alfabéticamente A-Z para filtros rápidos y visualización
  const sortedCategories = useMemo(() => {
    return categories
      .map(cat => ({
        id: cat.id,
        name: cat.name,
        depth: getCategoryDepth(cat.id, categories),
        isSubcategory: !!cat.parentId,
        label: getCategoryHierarchyLabel(cat, categories),
      }))
      .sort((a, b) => {
        const cmp = a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
      });
  }, [categories]);

  const handleFilterCategoryKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const char = e.key.toLowerCase();
      const normalize = (str: string) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const normChar = normalize(char);

      const matching = sortedCategories.filter(item => 
        normalize(item.name).startsWith(normChar) ||
        normalize(item.label).startsWith(normChar)
      );

      if (matching.length > 0) {
        const currIndex = matching.findIndex(item => item.id === figureFilterCategory);
        const nextMatch = currIndex !== -1 ? matching[(currIndex + 1) % matching.length] : matching[0];
        setFigureFilterCategory(nextMatch.id);
        invalidateCache();
        setCurrentPage(1);
      }
    }
  };

  // Firestore pagination cursors and in-memory cache
  const pageCursorsRef = useRef<Map<number, QueryDocumentSnapshot>>(new Map());
  const pageCacheRef = useRef<Map<number, Product[]>>(new Map());
  const allAdminFiguresCacheRef = useRef<Product[] | null>(null);
  const searchCacheRef = useRef<{
    key: string;
    items: Product[];
  } | null>(null);

  // Prefetch de todas las figuras para búsquedas instantáneas en el panel de administración
  useEffect(() => {
    let isMounted = true;
    async function prefetchAdminFigures() {
      try {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (!isMounted) return;
        const snap = await getDocs(collection(db, 'figures'));
        const list: Product[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as Product));
        if (isMounted && list.length > 0) {
          allAdminFiguresCacheRef.current = list;
        }
      } catch (err) {
        console.warn("Error pre-cargando figuras en administración:", err);
      }
    }
    prefetchAdminFigures();
    return () => { isMounted = false; };
  }, []);

  // Auto assign identifiers modal
  const [showAutoIdModal, setShowAutoIdModal] = useState(false);
  const [autoIdPrefix, setAutoIdPrefix] = useState('#');
  const [autoIdDigits, setAutoIdDigits] = useState(3);
  const [autoIdMode, setAutoIdMode] = useState<'onlyMissing' | 'all'>('onlyMissing');
  const [assigningIds, setAssigningIds] = useState(false);
  const [autoIdFigures, setAutoIdFigures] = useState<Product[]>([]);
  const [loadingAutoIdFigures, setLoadingAutoIdFigures] = useState(false);

  // Debounce search input
  useEffect(() => {
    if (!figureSearch.trim()) {
      setDebouncedSearch('');
      setCurrentPage(1);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(figureSearch);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [figureSearch]);

  const isSearchingFigures = figureSearch.trim() !== '' && (figureSearch !== debouncedSearch || figuresLoading);
  const showFiguresLoader = figuresLoading || isSearchingFigures;

  const invalidateCache = useCallback(() => {
    pageCacheRef.current.clear();
    pageCursorsRef.current.clear();
    searchCacheRef.current = null;
    allAdminFiguresCacheRef.current = null;
  }, []);

  // Determinar parámetros de ordenamiento para Firestore según la selección del usuario
  const getFirestoreSortParams = (sortBy: 'default' | 'name-asc' | 'name-desc' | 'id-asc' | 'id-desc' | 'recent' | 'oldest') => {
    switch (sortBy) {
      case 'recent':
        return { field: 'order', direction: 'desc' as const };
      case 'oldest':
        return { field: 'order', direction: 'asc' as const };
      case 'name-asc':
        return { field: 'title', direction: 'asc' as const };
      case 'name-desc':
        return { field: 'title', direction: 'desc' as const };
      case 'id-asc':
        return { field: 'numericId', direction: 'asc' as const };
      case 'id-desc':
        return { field: 'numericId', direction: 'desc' as const };
      case 'default':
      default:
        return { field: 'order', direction: 'asc' as const };
    }
  };

  // Carga confiable y optimizada de figuras para el panel de administración
  const loadFigures = useCallback(async (
    page: number, 
    pageSize: number, 
    catFilter: string, 
    search: string, 
    sortBy: 'default' | 'name-asc' | 'name-desc' | 'id-asc' | 'id-desc' | 'recent' | 'oldest' = 'default'
  ) => {
    setFiguresLoading(true);
    try {
      const trimmedSearch = search.trim().toLowerCase();
      const matchingCatIds = catFilter === 'all'
        ? []
        : [catFilter, ...getAllDescendantCategoryIds(catFilter, categories)];

      // 1. Obtener todas las figuras (desde caché en memoria si existe o directo de Firestore)
      let allFetched: Product[] = [];
      if (allAdminFiguresCacheRef.current && allAdminFiguresCacheRef.current.length > 0) {
        allFetched = allAdminFiguresCacheRef.current;
      } else {
        const snap = await getDocs(collection(db, 'figures'));
        allFetched = [];
        snap.forEach(d => allFetched.push({ id: d.id, ...d.data() } as Product));
        allAdminFiguresCacheRef.current = allFetched;
      }

      // 2. Filtrado por categoría y subcategorías
      let matched = allFetched;
      if (catFilter !== 'all' && matchingCatIds.length > 0) {
        matched = matched.filter(fig => matchingCatIds.includes(fig.franchiseId));
      }

      // 3. Filtrado por búsqueda en tiempo real (soporta multi-término + categoría + diseñador)
      if (trimmedSearch) {
        const categoryNameMap = new Map<string, string>();
        categories.forEach(cat => {
          const ancestors = getCategoryAncestors(cat.id, categories);
          categoryNameMap.set(cat.id, [cat.name, ...ancestors.map(a => a.name)].join(' '));
        });
        const designerNameMap = new Map<string, string>(designers.map(d => [d.id, d.name]));

        matched = matched.filter(fig => {
          const catNames = categoryNameMap.get(fig.franchiseId) || '';
          const designerName = fig.designerId ? (designerNameMap.get(fig.designerId) || '') : '';
          return matchesProductSearch(fig, search, catNames, designerName);
        });
      }

      // 4. Ordenamiento consistente
      matched = [...matched].sort((a, b) => {
        if (sortBy === 'name-asc') return (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' });
        if (sortBy === 'name-desc') return (b.title || '').localeCompare(a.title || '', 'es', { sensitivity: 'base' });
        if (sortBy === 'id-asc') {
          const parsedA = parseNumericId(a.numericId);
          const parsedB = parseNumericId(b.numericId);
          if (parsedA && parsedB) return parsedA.num - parsedB.num;
          if (parsedA) return -1;
          if (parsedB) return 1;
          return (a.numericId || '').localeCompare(b.numericId || '');
        }
        if (sortBy === 'id-desc') {
          const parsedA = parseNumericId(a.numericId);
          const parsedB = parseNumericId(b.numericId);
          if (parsedA && parsedB) return parsedB.num - parsedA.num;
          if (parsedA) return 1;
          if (parsedB) return -1;
          return (b.numericId || '').localeCompare(a.numericId || '');
        }
        if (sortBy === 'recent') {
          if (typeof b.order === 'number' && typeof a.order === 'number') return b.order - a.order;
          return (b.title || '').localeCompare(a.title || '');
        }
        if (sortBy === 'oldest') {
          if (typeof a.order === 'number' && typeof b.order === 'number') return a.order - b.order;
          return (a.title || '').localeCompare(b.title || '');
        }
        // Default: por orden ascendente si existe, o por numericId, o por título
        if (typeof a.order === 'number' && typeof b.order === 'number') return a.order - b.order;
        if (typeof a.order === 'number') return -1;
        if (typeof b.order === 'number') return 1;
        const parsedA = parseNumericId(a.numericId);
        const parsedB = parseNumericId(b.numericId);
        if (parsedA && parsedB) return parsedA.num - parsedB.num;
        return (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' });
      });

      // 5. Total de figuras coincidentes y paginación
      setTotalAdminFigures(matched.length);
      const startIndex = (page - 1) * pageSize;
      const pageSlice = matched.slice(startIndex, startIndex + pageSize);
      setFigures(pageSlice);
    } catch (error) {
      console.error("Error al cargar figuras en el panel de administración:", error);
    } finally {
      setFiguresLoading(false);
    }
  }, [categories, designers]);

  // Efecto para recargar cuando cambian los parámetros de paginación, filtro o selector de orden
  useEffect(() => {
    loadFigures(currentPage, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy);
  }, [currentPage, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy, loadFigures]);

  // Carga inicial no bloqueante de colecciones ligeras (categorías, diseñadores, configuración)
  useEffect(() => {
    const qCat = query(collection(db, 'categories'), orderBy('order', 'asc'));
    const unsubCat = onSnapshot(qCat, (snapshot) => {
      const data: Category[] = [];
      snapshot.forEach((doc) => data.push({ id: doc.id, ...doc.data() } as Category));
      setCategories(data);
      setInitialLoading(false);
    });

    const qDes = query(collection(db, 'designers'), orderBy('order', 'asc'));
    const unsubDes = onSnapshot(qDes, (snapshot) => {
      const data: Designer[] = [];
      snapshot.forEach((doc) => data.push({ id: doc.id, ...doc.data() } as Designer));
      setDesigners(data);
    });

    const unsubConfig = onSnapshot(doc(db, 'config', 'site'), (docSnapshot) => {
      if (docSnapshot.exists()) {
        setSiteConfig(docSnapshot.data() as SiteConfig);
      }
    });

    return () => { unsubCat(); unsubDes(); unsubConfig(); };
  }, []);

  // Apertura bajo demanda del modal de identificadores automáticos
  const openAutoIdModal = async () => {
    setShowAutoIdModal(true);
    setLoadingAutoIdFigures(true);
    try {
      const snap = await getDocs(collection(db, 'figures'));
      const data: Product[] = [];
      snap.forEach(d => data.push({ id: d.id, ...d.data() } as Product));
      data.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setAutoIdFigures(data);
    } catch (err) {
      console.error("Error cargando figuras para asignación automática:", err);
    } finally {
      setLoadingAutoIdFigures(false);
    }
  };

  const handleAutoAssignIds = async () => {
    const unassigned = autoIdFigures.filter(f => !f.numericId || f.numericId.trim() === '');
    const targets = autoIdMode === 'onlyMissing' ? unassigned : autoIdFigures;

    if (targets.length === 0) {
      alert('Todas las figuras ya cuentan con un identificador.');
      setShowAutoIdModal(false);
      return;
    }

    setAssigningIds(true);
    try {
      const batchSize = 100;
      for (let i = 0; i < targets.length; i += batchSize) {
        const batch = writeBatch(db);
        const chunk = targets.slice(i, i + batchSize);

        chunk.forEach((fig, chunkIdx) => {
          let numberVal: number;
          if (autoIdMode === 'onlyMissing') {
            const pos = autoIdFigures.findIndex(f => f.id === fig.id);
            numberVal = pos !== -1 ? pos + 1 : (i + chunkIdx + 1);
          } else {
            numberVal = i + chunkIdx + 1;
          }

          const padded = String(numberVal).padStart(autoIdDigits, '0');
          const finalId = `${autoIdPrefix}${padded}`;

          const docRef = doc(db, 'figures', fig.id);
          batch.set(docRef, {
            numericId: finalId,
            updatedAt: serverTimestamp()
          }, { merge: true });
        });

        await batch.commit();
      }

      alert(`¡Éxito! Se actualizaron ${targets.length} figuras directamente en la base de datos.`);
      setShowAutoIdModal(false);
      invalidateCache();
      loadFigures(currentPage, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy);
    } catch (batchError: any) {
      console.warn('Error en lote, intentando actualización secuencial individual...', batchError);
      try {
        let successCount = 0;
        for (let idx = 0; idx < targets.length; idx++) {
          const fig = targets[idx];
          let numberVal: number;
          if (autoIdMode === 'onlyMissing') {
            const pos = autoIdFigures.findIndex(f => f.id === fig.id);
            numberVal = pos !== -1 ? pos + 1 : (idx + 1);
          } else {
            numberVal = idx + 1;
          }

          const padded = String(numberVal).padStart(autoIdDigits, '0');
          const finalId = `${autoIdPrefix}${padded}`;

          const docRef = doc(db, 'figures', fig.id);
          await setDoc(docRef, {
            numericId: finalId,
            updatedAt: serverTimestamp()
          }, { merge: true });
          successCount++;
        }

        alert(`¡Éxito! Se actualizaron ${successCount} figuras en la base de datos.`);
        setShowAutoIdModal(false);
        invalidateCache();
        loadFigures(currentPage, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy);
      } catch (singleError: any) {
        console.error('Error al actualizar identificadores en Firestore:', singleError);
        const msg = singleError?.message || batchError?.message || 'Error desconocido';
        alert(`Ocurrió un error al guardar los identificadores: ${msg}`);
      }
    } finally {
      setAssigningIds(false);
    }
  };

  const handleDeleteFigure = async (figId: string) => {
    if (!confirm('¿Eliminar figura?')) return;
    try {
      await deleteDoc(doc(db, 'figures', figId));
      setFigures(prev => prev.filter(f => f.id !== figId));
      setTotalAdminFigures(prev => Math.max(0, prev - 1));
      invalidateCache();
    } catch (err) {
      console.error("Error al eliminar figura:", err);
      alert("Error al eliminar la figura");
    }
  };

  const moveFigure = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= figures.length) return;

    const figA = figures[index];
    const figB = figures[targetIndex];
    if (!figA || !figB) return;

    const newFigures = [...figures];
    newFigures[index] = figB;
    newFigures[targetIndex] = figA;
    setFigures(newFigures);

    try {
      const orderA = figA.order ?? index;
      const orderB = figB.order ?? targetIndex;
      const finalOrderA = orderA === orderB ? orderA + direction : orderB;
      const finalOrderB = orderA;

      const batch = writeBatch(db);
      batch.update(doc(db, 'figures', figA.id), { order: finalOrderA, updatedAt: serverTimestamp() });
      batch.update(doc(db, 'figures', figB.id), { order: finalOrderB, updatedAt: serverTimestamp() });
      await batch.commit();

      invalidateCache();
    } catch (e) {
      console.error("Error al reordenar figuras:", e);
      setFigures(figures);
    }
  };

  const handleFigureFormBack = () => {
    setView('figures-list');
    setEditingFigure(null);
    invalidateCache();
    loadFigures(currentPage, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy);
  };

  const totalFigurePages = Math.max(1, Math.ceil(totalAdminFigures / figuresPerPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalFigurePages);
  const startFigureIndex = (safeCurrentPage - 1) * figuresPerPage;
  const endFigureIndex = Math.min(startFigureIndex + figures.length, totalAdminFigures);

  const seedData = async () => {
    if (confirm('¿Estás seguro de que quieres cargar los datos iniciales? Esto añadirá las figuras y categorías de prueba a la base de datos.')) {
      setFiguresLoading(true);
      try {
        const batch = writeBatch(db);
        
        // Seed categories
        const initCats = [
          { id: 'marvel', name: 'Marvel', icon: 'shield' },
          { id: 'dc', name: 'DC Comics', icon: 'moon' },
          { id: 'anime', name: 'Anime & Manga', icon: 'zap' },
          { id: 'dragon-ball', name: 'Dragon Ball', icon: 'star', parentId: 'anime' },
          { id: 'videojuegos', name: 'Videojuegos', icon: 'gamepad2' },
          { id: 'cinema', name: 'Cine y Series', icon: 'film' },
        ];
        initCats.forEach((c, index) => {
          const docRef = doc(db, 'categories', c.id);
          batch.set(docRef, { ...c, order: index });
        });

        // Seed figures
        initialProducts.forEach((p, index) => {
          const docRef = doc(collection(db, 'figures'));
          const payload = {
            numericId: p.numericId || `#${String(index + 1).padStart(3, '0')}`,
            title: p.title,
            franchiseId: p.franchiseId,
            status: p.status,
            imageUrls: p.imageUrls,
            finish: p.finish,
            scale: p.scale,
            material: p.material,
            description: p.description || '',
            badge: p.badge || '',
            whatsappMessage: `Hola IPPOLAV STUDIO, me interesa encargar la figura ${p.title}. ¿Tienen disponibilidad?`,
            order: index,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          batch.set(docRef, payload);
        });
        
        await batch.commit();
        alert('Datos iniciales cargados correctamente.');
        invalidateCache();
        loadFigures(1, figuresPerPage, figureFilterCategory, debouncedSearch, figureSortBy);
      } catch (e) {
        console.error(e);
        alert('Error al cargar datos iniciales.');
      } finally {
        setFiguresLoading(false);
      }
    }
  };

  const moveCategory = async (index: number, direction: -1 | 1) => {
    if (index + direction < 0 || index + direction >= categories.length) return;
    const newItems = [...categories];
    const temp = newItems[index];
    newItems[index] = newItems[index + direction];
    newItems[index + direction] = temp;
    setCategories(newItems);

    const batch = writeBatch(db);
    newItems.forEach((item, i) => batch.update(doc(db, 'categories', item.id), { order: i }));
    await batch.commit();
  };

  const handleDeleteCategory = async (cat: Category) => {
    const descendants = getAllDescendantCategoryIds(cat.id, categories);
    let confirmMsg = `¿Eliminar la categoría "${cat.name}"?`;
    if (descendants.length > 0) {
      confirmMsg = `La categoría "${cat.name}" tiene ${descendants.length} subcategoría(s) hija(s) subordinadas.\n\nAl eliminarla, sus subcategorías directas pasarán a pertenecer a "${cat.parentId ? (categories.find(c => c.id === cat.parentId)?.name || 'su categoría superior') : 'la raíz principal (Nivel 1)'}".\n\n¿Deseas continuar?`;
    }
    if (!confirm(confirmMsg)) return;

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'categories', cat.id));
      const directChildren = categories.filter(c => c.parentId === cat.id);
      directChildren.forEach(child => {
        batch.update(doc(db, 'categories', child.id), {
          parentId: cat.parentId || ''
        });
      });
      await batch.commit();
    } catch (err) {
      console.error("Error al eliminar categoría:", err);
      alert("Error al eliminar la categoría");
    }
  };

  const moveDesigner = async (index: number, direction: -1 | 1) => {
    if (index + direction < 0 || index + direction >= designers.length) return;
    const newItems = [...designers];
    const temp = newItems[index];
    newItems[index] = newItems[index + direction];
    newItems[index + direction] = temp;
    setDesigners(newItems);

    const batch = writeBatch(db);
    newItems.forEach((item, i) => batch.update(doc(db, 'designers', item.id), { order: i }));
    await batch.commit();
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col">
      <header className="bg-surface-container border-b border-outline-variant/30 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 md:px-6 min-h-[64px] flex flex-col md:flex-row items-center justify-between py-3 md:py-0 gap-3 md:gap-0">
          <div className="flex flex-col md:flex-row items-center gap-3 md:gap-6 w-full md:w-auto">
            <div className="flex items-center justify-between w-full md:w-auto">
              <span className="font-serif text-xl text-primary font-bold">IPPOLAV ADMIN</span>
              <button onClick={onLogout} className="flex md:hidden items-center gap-2 text-sm text-on-surface-variant hover:text-error transition-colors">
                <LogOut className="w-4 h-4" /> Salir
              </button>
            </div>
            <div className="hidden md:block h-6 w-px bg-outline-variant/50"></div>
            <nav className="flex items-center gap-4 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 no-scrollbar justify-start">
              <button 
                onClick={() => { setView('analytics'); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${view === 'analytics' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                <TrendingUp className="w-4 h-4 text-primary" /> Métricas
              </button>
              <button 
                onClick={() => { setView('random-picker'); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${view === 'random-picker' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                <Dices className="w-4 h-4 text-primary" /> Sorteo Aleatorio
              </button>
              <button 
                onClick={() => { setView('figures-list'); setEditingFigure(null); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors ${view.startsWith('figure') ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                Figuras
              </button>
              <button 
                onClick={() => { setView('categories-list'); setEditingCategory(null); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors ${view.startsWith('category') ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                Categorías
              </button>
              <button 
                onClick={() => { setView('designers-list'); setEditingDesigner(null); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors ${view.startsWith('designer') ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                Diseñadores
              </button>
              <button 
                onClick={() => { setView('telegram'); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${view === 'telegram' ? 'text-[#229ED9]' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                <Send className="w-4 h-4 text-[#229ED9] -rotate-45" /> Telegram
              </button>
              <button 
                onClick={() => { setView('config'); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${view === 'config' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                <Settings className="w-4 h-4" /> Configuración
              </button>
              <button 
                onClick={() => { setView('migration'); }} 
                className={`text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${view === 'migration' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                Herramientas
              </button>
            </nav>
          </div>
          <button onClick={onLogout} className="hidden md:flex items-center gap-2 text-sm text-on-surface-variant hover:text-error transition-colors">
            <LogOut className="w-4 h-4" /> Salir
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 flex-1 w-full">
        {initialLoading ? (
          <div className="flex justify-center items-center py-24">
            <img src="/logo-ippolav.png" alt="Loading..." className="w-16 h-16 animate-scale-pulse object-contain" />
          </div>
        ) : view === 'figures-list' ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-serif font-bold">Catálogo de Figuras</h2>
              <div className="flex gap-3">
                {totalAdminFigures === 0 && (
                  <button onClick={seedData} className="px-4 py-2 border border-outline-variant/50 hover:text-primary rounded-lg text-sm font-semibold transition-colors">
                    Cargar Datos Demo
                  </button>
                )}
                {totalAdminFigures > 0 && (
                  <button 
                    onClick={() => setView('random-picker')}
                    className="flex items-center gap-2 px-3 py-2 border border-primary/40 text-primary hover:bg-primary/10 font-semibold rounded-lg text-sm transition-all"
                    title="Obtener una figura aleatoria de la base de datos"
                  >
                    <Dices className="w-4 h-4" /> Sorteo Aleatorio
                  </button>
                )}
                {totalAdminFigures > 0 && (
                  <button 
                    onClick={openAutoIdModal} 
                    className="flex items-center gap-2 px-3 py-2 border border-primary/40 text-primary hover:bg-primary/10 font-semibold rounded-lg text-sm transition-all"
                    title="Asignar identificadores numéricos a las figuras"
                  >
                    <Hash className="w-4 h-4" /> Asignar Identificadores
                  </button>
                )}
                <button onClick={() => { setEditingFigure(null); setView('figure-form'); }} className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all">
                  <Plus className="w-4 h-4" /> Nueva Figura
                </button>
              </div>
            </div>

            {/* Modal de asignación automática de identificadores */}
            {showAutoIdModal && (
              <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-surface-container border border-outline-variant/30 rounded-2xl max-w-lg w-full p-6 space-y-6 shadow-2xl animate-fade-in">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-primary font-bold text-lg">
                        <Sparkles className="w-5 h-5" />
                        <h3>Asignar Identificadores a Figuras</h3>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1">
                        Genera y guarda identificadores correlativos para tus figuras directamente en la base de datos de Firebase.
                      </p>
                    </div>
                    <button 
                      onClick={() => !assigningIds && setShowAutoIdModal(false)}
                      className="text-on-surface-variant hover:text-on-surface p-1 text-lg font-bold"
                      disabled={assigningIds}
                    >
                      ✕
                    </button>
                  </div>

                  {/* Estadísticas */}
                  <div className="grid grid-cols-3 gap-3 bg-surface-container-low p-3 rounded-xl border border-outline-variant/20 text-center text-xs">
                    {loadingAutoIdFigures ? (
                      <div className="col-span-3 py-3 text-center text-xs text-on-surface-variant flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        Analizando figuras de la base de datos...
                      </div>
                    ) : (
                      <>
                        <div>
                          <span className="text-on-surface-variant block">Total Figuras</span>
                          <strong className="text-sm text-on-surface font-mono">{autoIdFigures.length}</strong>
                        </div>
                        <div>
                          <span className="text-on-surface-variant block">Con Identificador</span>
                          <strong className="text-sm text-green-400 font-mono">
                            {autoIdFigures.filter(f => f.numericId && f.numericId.trim() !== '').length}
                          </strong>
                        </div>
                        <div>
                          <span className="text-on-surface-variant block">Sin Identificador</span>
                          <strong className="text-sm text-amber-400 font-mono">
                            {autoIdFigures.filter(f => !f.numericId || f.numericId.trim() === '').length}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Opciones */}
                  <div className="space-y-4 text-sm">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-on-surface-variant uppercase">Prefijo</label>
                        <input 
                          type="text" 
                          value={autoIdPrefix} 
                          onChange={(e) => setAutoIdPrefix(e.target.value)}
                          placeholder="Ej: #" 
                          className="w-full bg-surface-container-lowest border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
                          disabled={assigningIds}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-on-surface-variant uppercase">Dígitos</label>
                        <select 
                          value={autoIdDigits} 
                          onChange={(e) => setAutoIdDigits(Number(e.target.value))}
                          className="w-full bg-surface-container-lowest border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
                          disabled={assigningIds}
                        >
                          <option value={2}>2 dígitos (01, 02...)</option>
                          <option value={3}>3 dígitos (001, 002...)</option>
                          <option value={4}>4 dígitos (0001, 0002...)</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <label className="text-xs font-semibold text-on-surface-variant uppercase block">Modo de aplicación</label>
                      <label className="flex items-start gap-2 p-3 bg-surface-container-low rounded-lg border border-outline-variant/20 cursor-pointer hover:border-primary/40 transition-colors">
                        <input 
                          type="radio" 
                          name="autoIdMode" 
                          value="onlyMissing" 
                          checked={autoIdMode === 'onlyMissing'}
                          onChange={() => setAutoIdMode('onlyMissing')}
                          disabled={assigningIds}
                          className="mt-0.5"
                        />
                        <div>
                          <span className="font-semibold block text-on-surface">Solo figuras sin identificador</span>
                          <span className="text-xs text-on-surface-variant">Conserva los identificadores que ya creaste y numera las restantes.</span>
                        </div>
                      </label>

                      <label className="flex items-start gap-2 p-3 bg-surface-container-low rounded-lg border border-outline-variant/20 cursor-pointer hover:border-primary/40 transition-colors">
                        <input 
                          type="radio" 
                          name="autoIdMode" 
                          value="all" 
                          checked={autoIdMode === 'all'}
                          onChange={() => setAutoIdMode('all')}
                          disabled={assigningIds}
                          className="mt-0.5"
                        />
                        <div>
                          <span className="font-semibold block text-on-surface">Renumerar todas las figuras</span>
                          <span className="text-xs text-on-surface-variant">Asigna una secuencia correlativa completa (#001, #002...) según el orden actual.</span>
                        </div>
                      </label>
                    </div>

                    <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg flex items-center justify-between text-xs">
                      <span className="text-on-surface-variant">Ejemplo de código:</span>
                      <strong className="font-mono text-primary text-sm font-bold">
                        {autoIdPrefix}{String(1).padStart(autoIdDigits, '0')}
                      </strong>
                    </div>

                    <p className="text-xs text-outline italic">
                      ✓ Estos datos se guardarán de forma permanente en la base de datos de Firebase Firestore y estarán disponibles de inmediato para tus mensajes de WhatsApp.
                    </p>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-outline-variant/20">
                    <button 
                      onClick={() => setShowAutoIdModal(false)}
                      disabled={assigningIds}
                      className="px-4 py-2 border border-outline-variant/40 rounded-lg text-sm font-semibold hover:bg-surface-container-highest transition-colors disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button 
                      onClick={handleAutoAssignIds}
                      disabled={assigningIds}
                      className="px-5 py-2 bg-primary text-on-primary font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all text-sm flex items-center gap-2 disabled:opacity-50"
                    >
                      {assigningIds ? (
                        <>
                          <img src="/logo-ippolav.png" alt="" className="w-4 h-4 animate-spin" />
                          Guardando en base de datos...
                        </>
                      ) : (
                        <>
                          <Hash className="w-4 h-4" />
                          Guardar en Base de Datos
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 mb-4">
              <div className="flex flex-1 flex-col sm:flex-row gap-3 flex-wrap">
                <input 
                  type="text" 
                  placeholder="Buscar por título o identificador..." 
                  value={figureSearch} 
                  onChange={(e) => {
                    setFigureSearch(e.target.value);
                    invalidateCache();
                    setCurrentPage(1);
                  }}
                  className="flex-1 min-w-[200px] bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
                />
                <select 
                  value={figureFilterCategory} 
                  onChange={(e) => {
                    setFigureFilterCategory(e.target.value);
                    invalidateCache();
                    setCurrentPage(1);
                  }}
                  onKeyDown={handleFilterCategoryKeyDown}
                  className="bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
                >
                  <option value="all">Todas las categorías (A-Z)</option>
                  {sortedCategories.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select 
                  value={figureSortBy} 
                  onChange={(e) => {
                    setFigureSortBy(e.target.value as any);
                    invalidateCache();
                    setCurrentPage(1);
                  }}
                  className="bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none font-medium text-on-surface"
                  title="Ordenar figuras"
                >
                  <option value="default">Orden de la página principal</option>
                  <option value="name-asc">Alfabético: A → Z</option>
                  <option value="name-desc">Alfabético: Z → A</option>
                  <option value="id-asc">Identificador: Ascendente (#001 → #999)</option>
                  <option value="id-desc">Identificador: Descendente (#999 → #001)</option>
                  <option value="recent">Más recientes primero</option>
                  <option value="oldest">Más antiguas primero</option>
                </select>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 bg-surface-container-low px-3 py-1.5 rounded-lg border border-outline-variant/30 text-xs text-on-surface-variant">
                <span className="font-medium whitespace-nowrap">Por página:</span>
                <div className="inline-flex rounded-md border border-outline-variant/40 bg-surface-container p-0.5">
                  {[10, 50, 100].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setFiguresPerPage(size);
                        invalidateCache();
                        setCurrentPage(1);
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded transition-all ${
                        figuresPerPage === size
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-surface-container-low border border-outline-variant/30 rounded-xl overflow-hidden min-h-[260px] flex flex-col justify-center">
              {showFiguresLoader ? (
                <div className="flex flex-col justify-center items-center py-20 text-primary">
                  <img src="/logo-ippolav.png" alt="Loading..." className="w-16 h-16 animate-scale-pulse object-contain" />
                  <span className="mt-4 text-xs font-semibold text-on-surface-variant tracking-wider uppercase">
                    {figureSearch.trim() ? 'Buscando figuras...' : 'Cargando figuras...'}
                  </span>
                </div>
              ) : figures.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant">No se encontraron figuras.</div>
              ) : (
                <>
                  <div className="divide-y divide-outline-variant/20">
                    {figures.map((fig, index) => (
                      <div 
                        key={fig.id} 
                        onClick={() => setPreviewingFigure(fig)}
                        className="flex items-center p-4 hover:bg-surface-container transition-colors group cursor-pointer"
                        title="Haz clic para ver la vista previa de los datos de esta figura"
                      >
                        <div className="flex flex-col gap-1 pr-4" onClick={(e) => e.stopPropagation()}>
                          <button 
                            onClick={() => moveFigure(index, -1)} 
                            disabled={figureSortBy !== 'default' || (index === 0 && safeCurrentPage === 1)} 
                            title={figureSortBy !== 'default' ? "Para reordenar posición manualmente, selecciona 'Orden de la página principal'" : "Mover posición arriba"}
                            className="text-outline hover:text-primary disabled:opacity-30 disabled:hover:text-outline"
                          >
                            <ChevronUp className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => moveFigure(index, 1)} 
                            disabled={figureSortBy !== 'default' || (index === figures.length - 1 && safeCurrentPage === totalFigurePages)} 
                            title={figureSortBy !== 'default' ? "Para reordenar posición manualmente, selecciona 'Orden de la página principal'" : "Mover posición abajo"}
                            className="text-outline hover:text-primary disabled:opacity-30 disabled:hover:text-outline"
                          >
                            <ChevronDown className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="w-16 h-16 rounded bg-surface-container-lowest border border-outline-variant/30 overflow-hidden flex-shrink-0">
                          <AdminFigureThumbnail src={fig.imageUrls?.[0]} alt={fig.title} />
                        </div>
                        <div className="ml-4 flex-1 min-w-0 pr-2">
                          <h3 className="font-semibold text-on-surface truncate group-hover:text-primary transition-colors flex items-center gap-2">
                            {fig.numericId && <span className="text-primary font-mono text-xs border border-primary/30 bg-primary/10 px-1.5 py-0.5 rounded flex-shrink-0">{fig.numericId}</span>}
                            <span className="truncate">{fig.title}</span>
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <p className="text-xs text-on-surface-variant truncate">
                              Categoría: {getCategoryBreadcrumb(fig.franchiseId, categories) || fig.franchiseId} • {fig.status}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs text-rose-400 bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-500/20 font-mono">
                              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                              {fig.likesCount || 0}
                            </span>
                            {fig.selectedInRandomDraw && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-500/30" title="Figura ya seleccionada en el sorteo aleatorio">
                                <Sparkles className="w-2.5 h-2.5 text-amber-400" />
                                Sorteada
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button 
                            onClick={() => setPreviewingFigure(fig)} 
                            title="Ver vista previa"
                            className="p-2 text-on-surface hover:text-primary rounded-lg bg-surface-container-highest transition-colors opacity-80 hover:opacity-100"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => { setEditingFigure(fig); setView('figure-form'); }} 
                            title="Editar figura"
                            className="p-2 text-on-surface hover:text-primary rounded-lg bg-surface-container-highest transition-colors opacity-80 hover:opacity-100"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteFigure(fig.id)} 
                            title="Eliminar figura"
                            className="p-2 text-on-surface hover:text-error rounded-lg bg-surface-container-highest transition-colors opacity-80 hover:opacity-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Barra de paginación */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 border-t border-outline-variant/20 bg-surface-container-low/60 text-xs text-on-surface-variant">
                    <div>
                      Mostrando <span className="font-semibold text-on-surface">{totalAdminFigures === 0 ? 0 : startFigureIndex + 1}</span> a{' '}
                      <span className="font-semibold text-on-surface">{endFigureIndex}</span> de{' '}
                      <span className="font-semibold text-on-surface">{totalAdminFigures}</span> figuras
                      {totalFigurePages > 1 && (
                        <span className="ml-2 text-outline">(Página {safeCurrentPage} de {totalFigurePages})</span>
                      )}
                    </div>

                    {totalFigurePages > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={safeCurrentPage === 1}
                          title="Primera página"
                          className="p-1.5 rounded-md border border-outline-variant/30 text-on-surface hover:text-primary hover:bg-surface-container-highest transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <ChevronsLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                          disabled={safeCurrentPage === 1}
                          title="Página anterior"
                          className="p-1.5 rounded-md border border-outline-variant/30 text-on-surface hover:text-primary hover:bg-surface-container-highest transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex items-center gap-1 px-1">
                          {(() => {
                            const pages: (number | 'ellipsis')[] = [];
                            if (totalFigurePages <= 7) {
                              for (let i = 1; i <= totalFigurePages; i++) pages.push(i);
                            } else {
                              pages.push(1);
                              if (safeCurrentPage > 3) pages.push('ellipsis');
                              const start = Math.max(2, safeCurrentPage - 1);
                              const end = Math.min(totalFigurePages - 1, safeCurrentPage + 1);
                              for (let i = start; i <= end; i++) pages.push(i);
                              if (safeCurrentPage < totalFigurePages - 2) pages.push('ellipsis');
                              pages.push(totalFigurePages);
                            }

                            return pages.map((p, idx) => {
                              if (p === 'ellipsis') {
                                return (
                                  <span key={`ellipsis-${idx}`} className="px-1 text-on-surface-variant select-none">
                                    …
                                  </span>
                                );
                              }
                              const isCurrent = p === safeCurrentPage;
                              return (
                                <button
                                  key={p}
                                  onClick={() => setCurrentPage(p)}
                                  className={`min-w-[28px] h-7 px-2 text-xs font-semibold rounded-md transition-all ${
                                    isCurrent
                                      ? 'bg-primary text-on-primary shadow-sm'
                                      : 'border border-outline-variant/30 text-on-surface hover:bg-surface-container-highest hover:text-primary'
                                  }`}
                                >
                                  {p}
                                </button>
                              );
                            });
                          })()}
                        </div>

                        <button
                          onClick={() => setCurrentPage(prev => Math.min(totalFigurePages, prev + 1))}
                          disabled={safeCurrentPage === totalFigurePages}
                          title="Página siguiente"
                          className="p-1.5 rounded-md border border-outline-variant/30 text-on-surface hover:text-primary hover:bg-surface-container-highest transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setCurrentPage(totalFigurePages)}
                          disabled={safeCurrentPage === totalFigurePages}
                          title="Última página"
                          className="p-1.5 rounded-md border border-outline-variant/30 text-on-surface hover:text-primary hover:bg-surface-container-highest transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <ChevronsRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : view === 'categories-list' ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
                  <FolderTree className="w-6 h-6 text-primary" />
                  Categorías y Subcategorías
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {categories.length} categorías registradas • Permite crear categorías hijas de categorías hijas a cualquier nivel de profundidad.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex bg-surface-container border border-outline-variant/30 rounded-lg p-0.5 text-xs">
                  <button
                    onClick={() => setCategoryViewMode('hierarchy')}
                    className={`px-3 py-1.5 rounded-md font-medium transition-all ${categoryViewMode === 'hierarchy' ? 'bg-primary text-on-primary shadow' : 'text-on-surface-variant hover:text-on-surface'}`}
                  >
                    Árbol Jerárquico
                  </button>
                  <button
                    onClick={() => setCategoryViewMode('flat')}
                    className={`px-3 py-1.5 rounded-md font-medium transition-all ${categoryViewMode === 'flat' ? 'bg-primary text-on-primary shadow' : 'text-on-surface-variant hover:text-on-surface'}`}
                  >
                    Reordenar
                  </button>
                </div>
                <button 
                  onClick={() => { setEditingCategory(null); setInitialCategoryParentId(''); setView('category-form'); }} 
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all text-sm"
                >
                  <Plus className="w-4 h-4" /> Nueva Categoría Principal
                </button>
              </div>
            </div>

            <div className="bg-surface-container-low border border-outline-variant/30 rounded-xl overflow-hidden">
              {categories.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant">No hay categorías.</div>
              ) : categoryViewMode === 'hierarchy' ? (
                <div className="divide-y divide-outline-variant/20">
                  {getHierarchicalCategories(categories).map(({ category: cat, depth }) => (
                    <div 
                      key={cat.id} 
                      className="flex items-center p-4 hover:bg-surface-container/70 transition-colors group gap-3"
                      style={{ paddingLeft: `${Math.max(16, 16 + depth * 28)}px` }}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        {depth > 0 && (
                          <CornerDownRight className="w-4 h-4 text-primary shrink-0 opacity-80" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-on-surface truncate">
                              {cat.name}
                            </h3>
                            {depth === 0 ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant border border-outline-variant/30">
                                Nivel 1 • Principal
                              </span>
                            ) : depth === 1 ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary/15 text-primary border border-primary/30">
                                Nivel 2 • Subcategoría
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                Nivel {depth + 1} • Hija de subcategoría
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-on-surface-variant mt-0.5 flex-wrap">
                            {cat.parentId && (
                              <span className="text-outline">
                                Pertenece a: <strong className="text-on-surface">{getCategoryBreadcrumb(cat.parentId, categories)}</strong>
                              </span>
                            )}
                            <span className="font-mono text-outline">ID: {cat.id}</span>
                            <span>• Ícono: {cat.icon}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button 
                          onClick={() => { setEditingCategory(null); setInitialCategoryParentId(cat.id); setView('category-form'); }} 
                          title={`Crear subcategoría hija dentro de ${cat.name}`}
                          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 transition-all hover:scale-105 active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">+ Subcategoría</span>
                        </button>
                        <button 
                          onClick={() => { setEditingCategory(cat); setInitialCategoryParentId(cat.parentId || ''); setView('category-form'); }} 
                          title="Editar categoría"
                          className="p-2 text-on-surface hover:text-primary rounded-lg bg-surface-container-highest transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteCategory(cat)} 
                          title="Eliminar categoría"
                          className="p-2 text-on-surface hover:text-error rounded-lg bg-surface-container-highest transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/20">
                  {categories.map((cat, index) => (
                    <div key={cat.id} className="flex items-center p-4 hover:bg-surface-container transition-colors group">
                      <div className="flex flex-col gap-1 pr-4">
                        <button onClick={() => moveCategory(index, -1)} disabled={index === 0} className="text-outline hover:text-primary disabled:opacity-30"><ChevronUp className="w-5 h-5" /></button>
                        <button onClick={() => moveCategory(index, 1)} disabled={index === categories.length - 1} className="text-outline hover:text-primary disabled:opacity-30"><ChevronDown className="w-5 h-5" /></button>
                      </div>
                      <div className="ml-4 flex-1">
                        <h3 className="font-semibold text-on-surface">
                          {cat.parentId ? <span className="text-outline mr-2">↳ {categories.find(c => c.id === cat.parentId)?.name || cat.parentId} -</span> : null}
                          {cat.name} 
                        </h3>
                        <p className="text-xs text-on-surface-variant">Ícono: {cat.icon} <span className="font-mono text-outline ml-2">ID: {cat.id}</span></p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => { setEditingCategory(null); setInitialCategoryParentId(cat.id); setView('category-form'); }} 
                          title={`Crear subcategoría hija dentro de ${cat.name}`}
                          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">+ Subcategoría</span>
                        </button>
                        <button onClick={() => { setEditingCategory(cat); setInitialCategoryParentId(cat.parentId || ''); setView('category-form'); }} className="p-2 text-on-surface hover:text-primary rounded-lg bg-surface-container-highest"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => handleDeleteCategory(cat)} className="p-2 text-on-surface hover:text-error rounded-lg bg-surface-container-highest"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : view === 'category-form' ? (
          <CategoryForm 
            category={editingCategory} 
            categories={categories}
            initialParentId={initialCategoryParentId}
            onBack={() => { setView('categories-list'); setEditingCategory(null); setInitialCategoryParentId(''); }} 
            orderCount={categories.length} 
          />
        ) : view === 'designers-list' ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-serif font-bold">Diseñadores</h2>
              <button onClick={() => { setEditingDesigner(null); setView('designer-form'); }} className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all">
                <Plus className="w-4 h-4" /> Nuevo Diseñador
              </button>
            </div>

            <div className="bg-surface-container-low border border-outline-variant/30 rounded-xl overflow-hidden">
              {designers.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant">No hay diseñadores registrados.</div>
              ) : (
                <div className="divide-y divide-outline-variant/20">
                  {designers.map((designer, index) => (
                    <div key={designer.id} className="flex items-center p-4 hover:bg-surface-container transition-colors group">
                      <div className="flex flex-col gap-1 pr-4">
                        <button onClick={() => moveDesigner(index, -1)} disabled={index === 0} className="text-outline hover:text-primary disabled:opacity-30"><ChevronUp className="w-5 h-5" /></button>
                        <button onClick={() => moveDesigner(index, 1)} disabled={index === designers.length - 1} className="text-outline hover:text-primary disabled:opacity-30"><ChevronDown className="w-5 h-5" /></button>
                      </div>
                      <div className="w-12 h-12 rounded bg-surface-container-lowest border border-outline-variant/30 overflow-hidden flex flex-shrink-0 items-center justify-center text-outline">
                        <UserCircle className="w-6 h-6" />
                      </div>
                      <div className="ml-4 flex-1">
                        <h3 className="font-semibold text-on-surface">{designer.name}</h3>
                        <p className="text-xs font-mono text-outline">ID: {designer.id}</p>
                      </div>
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingDesigner(designer); setView('designer-form'); }} className="p-2 text-on-surface hover:text-primary rounded-lg bg-surface-container-highest"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => confirm('¿Eliminar diseñador?') && deleteDoc(doc(db, 'designers', designer.id))} className="p-2 text-on-surface hover:text-error rounded-lg bg-surface-container-highest"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : view === 'designer-form' ? (
          <DesignerForm
            designer={editingDesigner}
            onBack={() => { setView('designers-list'); setEditingDesigner(null); }}
            orderCount={designers.length}
          />
        ) : view === 'analytics' ? (
          <AnalyticsDashboard 
            allFigures={allAdminFiguresCacheRef.current || figures} 
            onSelectFigure={(fig) => setPreviewingFigure(fig)}
            config={siteConfig}
            categories={categories}
            designers={designers}
          />
        ) : view === 'random-picker' ? (
          <RandomPickerTool 
            categories={categories}
            designers={designers}
          />
        ) : view === 'telegram' ? (
          <TelegramGroupsManager />
        ) : view === 'config' ? (
          <ConfigForm config={siteConfig} />
        ) : view === 'migration' ? (
          <ImageMigrationTool config={siteConfig} />
        ) : (
          <FigureForm 
            figure={editingFigure} 
            categories={categories}
            designers={designers}
            onBack={handleFigureFormBack} 
            orderCount={totalAdminFigures} 
            config={siteConfig}
          />
        )}
      </main>

      {/* Modal de Vista Previa de la Figura */}
      {previewingFigure && (
        <ProductModal 
          product={previewingFigure} 
          categoryName={previewingFigure ? getCategoryBreadcrumb(previewingFigure.franchiseId, categories) : undefined}
          designerName={designers.find(d => d.id === previewingFigure.designerId)?.name}
          onClose={() => setPreviewingFigure(null)}
          config={siteConfig}
          onUpdateConfig={setSiteConfig}
          onUpdateProduct={(updated) => {
            setFigures(prev => prev.map(f => f.id === updated.id ? updated : f));
            setPreviewingFigure(updated);
          }}
        />
      )}
    </div>
  );
}

function DesignerForm({ designer, onBack, orderCount }: { designer: Designer | null, onBack: () => void, orderCount: number }) {
  const [formData, setFormData] = useState<Partial<Designer>>(designer || {
    id: '', name: ''
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return alert("Nombre es requerido");
    setLoading(true);
    try {
      const payload = {
        name: formData.name,
      };
      
      if (designer) {
        await updateDoc(doc(db, 'designers', designer.id), payload);
      } else {
        const newId = formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        await setDoc(doc(db, 'designers', newId), {
          ...payload,
          id: newId,
          order: orderCount
        });
      }
      onBack();
    } catch(err) {
      console.error(err);
      alert("Error guardando diseñador");
    }
    setLoading(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif font-bold">{designer ? 'Editar Diseñador' : 'Nuevo Diseñador'}</h2>
        <button onClick={onBack} className="text-sm font-semibold text-on-surface-variant hover:text-on-surface">Volver</button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 bg-surface-container-low p-6 rounded-xl border border-outline-variant/30 gold-border-glow">
        <div className="space-y-1">
          <label className="text-xs font-bold text-on-surface-variant uppercase">Nombre</label>
          <input required name="name" value={formData.name} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none" />
        </div>
        <div className="flex justify-end pt-4">
          <button type="submit" disabled={loading} className="px-6 py-2 gold-shimmer text-on-primary-fixed font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all">Guardar</button>
        </div>
      </form>
    </div>
  );
}

function CategoryForm({ 
  category, 
  categories, 
  onBack, 
  orderCount,
  initialParentId = ''
}: { 
  category: Category | null, 
  categories: Category[], 
  onBack: () => void, 
  orderCount: number,
  initialParentId?: string
}) {
  const [formData, setFormData] = useState<Partial<Category>>(category || {
    id: '', 
    name: '', 
    icon: 'star', 
    parentId: initialParentId || ''
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // Excluir la propia categoría y cualquiera de sus descendientes para prevenir ciclos
  const forbiddenIds = useMemo(() => {
    if (!category) return new Set<string>();
    const descendants = getAllDescendantCategoryIds(category.id, categories);
    return new Set<string>([category.id, ...descendants]);
  }, [category, categories]);

  // Lista de todas las categorías disponibles como padre con jerarquía visual y nivel
  const parentOptions = useMemo(() => {
    return categories
      .filter(c => !forbiddenIds.has(c.id))
      .map(c => {
        const depth = getCategoryDepth(c.id, categories);
        const breadcrumb = getCategoryBreadcrumb(c.id, categories);
        return {
          id: c.id,
          name: c.name,
          depth,
          breadcrumb
        };
      })
      .sort((a, b) => a.breadcrumb.localeCompare(b.breadcrumb, 'es', { sensitivity: 'base' }));
  }, [categories, forbiddenIds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) return alert("Nombre es requerido");
    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        icon: formData.icon || 'star',
        parentId: formData.parentId || '',
      };
      
      if (category) {
        await updateDoc(doc(db, 'categories', category.id), payload);
      } else {
        const baseSlug = formData.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'cat';
        let newId = baseSlug;
        if (categories.some(c => c.id === newId)) {
          newId = `${formData.parentId ? formData.parentId + '-' : ''}${baseSlug}`;
          if (categories.some(c => c.id === newId)) {
            newId = `${newId}-${Date.now().toString().slice(-4)}`;
          }
        }
        await setDoc(doc(db, 'categories', newId), {
          ...payload,
          id: newId,
          order: orderCount
        });
      }
      onBack();
    } catch(err) {
      console.error(err);
      alert("Error guardando categoría");
    }
    setLoading(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif font-bold">{category ? 'Editar Categoría' : 'Nueva Categoría'}</h2>
        <button onClick={onBack} className="text-sm font-semibold text-on-surface-variant hover:text-on-surface">Volver</button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 bg-surface-container-low p-6 rounded-xl border border-outline-variant/30 gold-border-glow">
        <div className="space-y-1">
          <label className="text-xs font-bold text-on-surface-variant uppercase">Nombre</label>
          <input 
            required 
            name="name" 
            value={formData.name} 
            onChange={handleChange} 
            placeholder="Ej: Super Saiyan, Armaduras, Spider-Man..." 
            className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none" 
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Subcategoría de (Opcional)</label>
            <span className="text-[10px] text-primary/80 font-medium">Permite crear subcategorías hijas de cualquier nivel</span>
          </div>
          <select 
            name="parentId" 
            value={formData.parentId || ''} 
            onChange={handleChange} 
            className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
          >
            <option value="">Ninguna (Categoría Principal - Nivel 1)</option>
            {parentOptions.map(p => (
              <option key={p.id} value={p.id}>
                {'↳ '.repeat(p.depth)}{p.breadcrumb} (Nivel {p.depth + 1})
              </option>
            ))}
          </select>
          {formData.parentId ? (
            <div className="flex items-center gap-1.5 text-xs text-primary/90 mt-1 bg-primary/10 px-2.5 py-1.5 rounded-lg border border-primary/20">
              <CornerDownRight className="w-3.5 h-3.5 shrink-0" />
              <span>Se creará como categoría hija de: <strong className="text-primary">{getCategoryBreadcrumb(formData.parentId, categories)}</strong></span>
            </div>
          ) : (
            <p className="text-[11px] text-on-surface-variant/80 mt-1">
              Se creará como categoría raíz principal (Nivel 1).
            </p>
          )}
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-on-surface-variant uppercase">Ícono (Lucide)</label>
          <select name="icon" value={formData.icon} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none">
            <option value="shield">Shield (Marvel/Action)</option>
            <option value="moon">Moon (DC/Dark)</option>
            <option value="zap">Zap (Anime/Energy)</option>
            <option value="gamepad2">Gamepad (Juegos)</option>
            <option value="film">Film (Cine/Series)</option>
            <option value="star">Star (General)</option>
            <option value="sword">Sword (Fantasía)</option>
          </select>
        </div>
        <div className="flex justify-end pt-4">
          <button type="submit" disabled={loading} className="px-6 py-2 gold-shimmer text-on-primary-fixed font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all">Guardar</button>
        </div>
      </form>
    </div>
  );
}

// Función confiable y precisa para calcular el siguiente identificador numérico correlativo (ej: #046 -> #047)
export async function getNextFigureNumericId(): Promise<string> {
  try {
    const snap = await getDocs(collection(db, 'figures'));
    if (snap.empty) {
      return '#001';
    }

    let detectedPrefix = '#';
    let detectedDigits = 3;
    let maxNumber = 0;

    snap.forEach((d) => {
      const data = d.data();
      const numId = data?.numericId;
      if (numId && typeof numId === 'string') {
        const parsed = parseNumericId(numId);
        if (parsed) {
          if (parsed.num > maxNumber) {
            maxNumber = parsed.num;
          }
          if (parsed.prefix) {
            detectedPrefix = parsed.prefix;
          }
          if (parsed.digits > detectedDigits) {
            detectedDigits = parsed.digits;
          }
        }
      }
    });

    const nextNum = maxNumber + 1;
    const padded = String(nextNum).padStart(Math.max(3, detectedDigits), '0');
    return `${detectedPrefix}${padded}`;
  } catch (err) {
    console.error("Error calculando el identificador sugerido:", err);
    return '#001';
  }
}

function FigureForm({ figure, categories, designers, onBack, orderCount, config }: { figure: Product | null, categories: Category[], designers: Designer[], onBack: () => void, orderCount: number, config?: SiteConfig }) {
  // Categorías y subcategorías ordenadas alfabéticamente A-Z
  // Las subcategorías indican su jerarquía completa, ej: "Saiyajin (Anime & Manga > Dragon Ball)"
  const sortedFigureCategories = useMemo(() => {
    return categories
      .map(cat => ({
        id: cat.id,
        name: cat.name,
        depth: getCategoryDepth(cat.id, categories),
        isSubcategory: !!cat.parentId,
        label: getCategoryHierarchyLabel(cat, categories),
      }))
      .sort((a, b) => {
        const cmp = a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
      });
  }, [categories]);

  const [formData, setFormData] = useState<Partial<Product>>(figure || {
    numericId: '',
    title: '',
    franchiseId: figure?.franchiseId || sortedFigureCategories[0]?.id || categories[0]?.id || 'marvel',
    designerId: '',
    status: 'consultar',
    imageUrls: [],
    realImagesInstagramUrl: '',
    finish: 'Hiperrealista',
    scale: [],
    material: 'Resina',
    description: '',
    badge: '',
    whatsappMessage: ''
  });
  const [keywordsInput, setKeywordsInput] = useState<string>(() => {
    if (!figure) return '';
    const kws = figure.searchKeywords || figure.keywords;
    if (Array.isArray(kws)) return kws.join(', ');
    if (typeof kws === 'string') return kws;
    return '';
  });
  const [loading, setLoading] = useState(false);

  // Pre-calcular de forma asíncrona el identificador correlativo en segundo plano mientras el usuario llena el formulario
  useEffect(() => {
    let isMounted = true;
    if (!figure) {
      getNextFigureNumericId().then((suggested) => {
        if (isMounted) {
          setFormData(prev => {
            if (!prev.numericId) {
              return { ...prev, numericId: suggested };
            }
            return prev;
          });
        }
      }).catch(err => {
        console.error("Error obteniendo correlativo sugerido:", err);
      });
    }
    return () => { isMounted = false; };
  }, [figure]);

  // Buffer y temporizador para búsqueda y selección instantánea por teclado
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleCategoryKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
    // Teclas alfanuméricas individuales (sin combinación con teclas de control)
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (typeaheadTimerRef.current) {
        clearTimeout(typeaheadTimerRef.current);
      }

      const char = e.key.toLowerCase();
      const normalize = (str: string) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const normChar = normalize(char);
      const prevBuffer = typeaheadBufferRef.current;

      // Si se presiona la misma tecla repetidamente, ciclar entre las categorías que empiezan con esa letra
      const isRepeatedChar = prevBuffer.length > 0 && prevBuffer.split('').every(c => c === char);
      if (isRepeatedChar) {
        typeaheadBufferRef.current = char;
        const matchingItems = sortedFigureCategories.filter(item => 
          normalize(item.name).startsWith(normChar) ||
          normalize(item.label).startsWith(normChar)
        );
        if (matchingItems.length > 0) {
          const currentIndex = matchingItems.findIndex(item => item.id === formData.franchiseId);
          const nextIndex = currentIndex !== -1 ? (currentIndex + 1) % matchingItems.length : 0;
          setFormData(prev => ({ ...prev, franchiseId: matchingItems[nextIndex].id }));
        }
        typeaheadTimerRef.current = setTimeout(() => {
          typeaheadBufferRef.current = '';
        }, 700);
        return;
      }

      const newBuffer = prevBuffer + char;
      typeaheadBufferRef.current = newBuffer;
      typeaheadTimerRef.current = setTimeout(() => {
        typeaheadBufferRef.current = '';
      }, 700);

      const normBuffer = normalize(newBuffer);

      // 1. Búsqueda por buffer acumulado (ej: si escribe "iro" rápidamente)
      if (newBuffer.length > 1) {
        const fullMatch = sortedFigureCategories.find(item => 
          normalize(item.name).startsWith(normBuffer) ||
          normalize(item.label).startsWith(normBuffer)
        );
        if (fullMatch) {
          setFormData(prev => ({ ...prev, franchiseId: fullMatch.id }));
          return;
        }
      }

      // 2. Búsqueda por primera letra (ej: si presiona "I", busca "Ironan (Marvel)" o cualquier categoría que empiece con I)
      const matchingItems = sortedFigureCategories.filter(item => 
        normalize(item.name).startsWith(normChar) ||
        normalize(item.label).startsWith(normChar)
      );

      if (matchingItems.length > 0) {
        const currentIndex = matchingItems.findIndex(item => item.id === formData.franchiseId);
        if (currentIndex !== -1 && prevBuffer === '') {
          const nextIndex = (currentIndex + 1) % matchingItems.length;
          setFormData(prev => ({ ...prev, franchiseId: matchingItems[nextIndex].id }));
        } else {
          setFormData(prev => ({ ...prev, franchiseId: matchingItems[0].id }));
        }
      }
    }
  };

  useEffect(() => {
    if (!formData.franchiseId && sortedFigureCategories.length > 0) {
      setFormData(prev => ({ ...prev, franchiseId: sortedFigureCategories[0].id }));
    }
  }, [sortedFigureCategories, formData.franchiseId]);

  const processImage = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
      };
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleScaleToggle = (optionId: string) => {
    setFormData(prev => {
      const currentScales = prev.scale || [];
      const isSelected = currentScales.some(s => s === optionId || formatScale(s) === formatScale(optionId));
      if (isSelected) {
        return { 
          ...prev, 
          scale: currentScales.filter(s => s !== optionId && formatScale(s) !== formatScale(optionId)) 
        };
      } else {
        return { ...prev, scale: [...currentScales, optionId] };
      }
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setLoading(true);
    const files = Array.from(e.target.files);
    
    try {
      const compressedImages = await Promise.all(files.map(processImage));
      
      let finalUrls = compressedImages;

      // Si Cloudinary está configurado, subir las imágenes comprimidas ahí
      if (config?.cloudinaryCloudName && config?.cloudinaryUploadPreset) {
        const cloudName = config.cloudinaryCloudName.trim();
        const uploadPreset = config.cloudinaryUploadPreset.trim();

        finalUrls = await Promise.all(compressedImages.map(async (base64) => {
          const formData = new FormData();
          formData.append('file', base64);
          formData.append('upload_preset', uploadPreset);
          
          const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
            method: 'POST',
            body: formData
          });

          if (!response.ok) {
            let errorMsg = response.statusText;
            try {
              const errData = await response.json();
              if (errData.error?.message) {
                errorMsg = errData.error.message;
              }
            } catch (e) {}
            throw new Error(`Cloudinary API error: ${errorMsg}`);
          }

          const data = await response.json();
          // Insertamos f_auto (formato automático como WebP/AVIF) y q_auto (compresión inteligente sin pérdida visual)
          // Esto inyecta los parámetros en la URL justo después del "/upload/"
          const optimizedUrl = data.secure_url.replace('/upload/', '/upload/f_auto,q_auto/');
          return optimizedUrl; 
        }));
      }

      setFormData(prev => ({ ...prev, imageUrls: [...(prev.imageUrls || []), ...finalUrls] }));
    } catch (err) {
      console.error(err);
      alert('Error procesando o subiendo imágenes. Revisa tu configuración de Cloudinary si la activaste.');
    }
    setLoading(false);
    // Reset file input
    e.target.value = '';
  };

  const removeImage = (index: number) => {
    const newImages = [...(formData.imageUrls || [])];
    newImages.splice(index, 1);
    setFormData(prev => ({ ...prev, imageUrls: newImages }));
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const newImages = [...(formData.imageUrls || [])];
    if (index + direction < 0 || index + direction >= newImages.length) return;
    const temp = newImages[index];
    newImages[index] = newImages[index + direction];
    newImages[index + direction] = temp;
    setFormData(prev => ({ ...prev, imageUrls: newImages }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Usar el identificador ya pre-calculado o calcularlo de forma instantánea y ligera
      let finalNumericId = formData.numericId?.trim() || '';
      if (!finalNumericId && !figure?.id) {
        finalNumericId = await getNextFigureNumericId();
      }

      const parsedKeywords = keywordsInput
        .split(',')
        .map(k => k.trim())
        .filter(k => k.length > 0);

      const payload = {
        numericId: finalNumericId,
        title: formData.title || '',
        franchiseId: formData.franchiseId || categories[0]?.id || 'marvel',
        designerId: formData.designerId || '',
        status: formData.status || 'disponible',
        imageUrls: (formData.imageUrls || []).filter(u => u.trim() !== ''),
        realImagesInstagramUrl: (formData.realImagesInstagramUrl || '').trim(),
        finish: formData.finish || 'Hiperrealista',
        scale: formData.scale || [],
        material: formData.material || 'Resina',
        description: formData.description || '',
        badge: formData.badge || '',
        whatsappMessage: formData.whatsappMessage || '',
        searchKeywords: parsedKeywords,
        keywords: parsedKeywords,
      };

      if (figure?.id) {
        await updateDoc(doc(db, 'figures', figure.id), {
          ...payload,
          likesCount: figure.likesCount ?? 0,
          viewsCount: figure.viewsCount ?? 0,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'figures'), {
          ...payload,
          likesCount: 0,
          viewsCount: 0,
          order: orderCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      onBack();
    } catch (error) {
      console.error(error);
      alert('Error guardando la figura.');
    } finally {
      setLoading(false);
    }
  };

  const scaleOptions = [
    { id: '1:8', label: '1:8 (20cm)' },
    { id: '1:6', label: '1:6 (30cm)' },
    { id: '1:4', label: '1:4 (45cm)' },
    { id: '1:2', label: '1:2 (90cm)' },
    { id: '1:1', label: '1:1' },
    { id: 'Chibi', label: 'Chibi' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif font-bold">{figure ? 'Editar Figura' : 'Nueva Figura'}</h2>
        <button onClick={onBack} className="text-sm font-semibold text-on-surface-variant hover:text-on-surface">Volver al listado</button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 bg-surface-container-low p-6 rounded-xl border border-outline-variant/30 gold-border-glow">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {figure && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-on-surface-variant uppercase">Identificador</label>
              <input 
                name="numericId" 
                value={formData.numericId || ''} 
                onChange={handleChange} 
                placeholder="Ej: #001" 
                className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none font-mono" 
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Título</label>
            <input required name="title" value={formData.title} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-on-surface-variant uppercase">Categoría</label>
              <span className="text-[10px] text-primary/80 font-medium">Orden alfabético A-Z • Búsqueda por tecla activa</span>
            </div>
            <select 
              name="franchiseId" 
              value={formData.franchiseId} 
              onChange={handleChange}
              onKeyDown={handleCategoryKeyDown}
              className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none"
            >
              {sortedFigureCategories.map(item => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Estado</label>
            <select name="status" value={formData.status} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none">
              <option value="disponible">Disponible</option>
              <option value="consultar">Consultar</option>
              <option value="proximamente">Próximamente</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant uppercase flex gap-1">
              Diseñador
              <span className="text-[10px] text-outline normal-case">(Opcional)</span>
            </label>
            <select name="designerId" value={formData.designerId || ''} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none">
              <option value="">Seleccionar diseñador...</option>
              {designers.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          
          <div className="space-y-1 md:col-span-2 pt-4 border-t border-outline-variant/20">
            <label className="text-xs font-bold text-primary uppercase block mb-2">Galería de Imágenes (La primera es la portada)</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              {(formData.imageUrls || []).map((url, i) => (
                <div key={i} className="relative aspect-square bg-surface-container-lowest border border-outline-variant/40 rounded-lg overflow-hidden group">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="p-1.5 bg-surface-container rounded-full text-on-surface hover:text-primary disabled:opacity-30"><ChevronUp className="w-4 h-4 -rotate-90" /></button>
                    <button type="button" onClick={() => removeImage(i)} className="p-1.5 bg-surface-container rounded-full text-on-surface hover:text-error"><Trash2 className="w-4 h-4" /></button>
                    <button type="button" onClick={() => moveImage(i, 1)} disabled={i === (formData.imageUrls?.length || 1) - 1} className="p-1.5 bg-surface-container rounded-full text-on-surface hover:text-primary disabled:opacity-30"><ChevronDown className="w-4 h-4 -rotate-90" /></button>
                  </div>
                  {i === 0 && (
                    <div className="absolute top-2 left-2 bg-primary/90 text-on-primary text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                      Portada
                    </div>
                  )}
                </div>
              ))}
              <label className="aspect-square bg-surface-container hover:bg-surface-container-high border border-dashed border-outline-variant/50 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-colors text-on-surface-variant hover:text-primary">
                <ImagePlus className="w-6 h-6 mb-2" />
                <span className="text-xs font-semibold">Seleccionar</span>
                <input type="file" multiple accept="image/*" onChange={handleFileSelect} className="hidden" />
              </label>
            </div>

            <div className="mt-3 p-3 rounded-lg bg-surface-container/40 border border-outline-variant/30 space-y-1.5">
              <label className="text-xs font-bold text-on-surface-variant uppercase flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5 text-primary" />
                <span>Link de Instagram — Imágenes reales</span>
                <span className="text-[10px] text-outline normal-case font-normal">(Opcional)</span>
              </label>
              <input
                type="text"
                name="realImagesInstagramUrl"
                maxLength={1000}
                value={formData.realImagesInstagramUrl || ''}
                onChange={handleChange}
                placeholder="https://www.instagram.com/p/..."
                className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none placeholder:text-outline/40"
              />
              <p className="text-[11px] text-on-surface-variant/80">
                Si completás este campo, en &quot;Ver figura&quot; aparecerá el botón &quot;Ver imágenes reales&quot; entre las fotos y los detalles. Si queda vacío, el botón permanecerá oculto.
              </p>
            </div>
          </div>

          <div className="space-y-1 pt-4 border-t border-outline-variant/20">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Acabado</label>
            <select required name="finish" value={formData.finish} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none">
              <option value="Hiperrealista">Hiperrealista</option>
              <option value="Anime">Anime</option>
              <option value="Comic">Comic</option>
              <option value="Cell Shading">Cell Shading</option>
            </select>
          </div>
          <div className="space-y-1 pt-4 border-t border-outline-variant/20">
            <label className="text-xs font-bold text-on-surface-variant uppercase mb-2 block">Escala</label>
            <div className="flex flex-wrap gap-2">
              {scaleOptions.map(opt => {
                const isChecked = formData.scale?.some(s => s === opt.id || formatScale(s) === opt.label) || false;
                return (
                  <label key={opt.id} className={`cursor-pointer px-3 py-1.5 rounded text-sm font-semibold border transition-all ${isChecked ? 'bg-primary/10 border-primary text-primary' : 'bg-surface-container border-outline-variant/40 text-on-surface-variant hover:border-outline'}`}>
                     <input type="checkbox" className="hidden" checked={isChecked} onChange={() => handleScaleToggle(opt.id)} />
                     {opt.label}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Material</label>
            <select required name="material" value={formData.material} onChange={handleChange} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none">
              <option value="Resina">Resina</option>
              <option value="Resina + Pla">Resina + Pla</option>
              <option value="Pla">Pla</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant uppercase flex gap-1">
              Descripción 
              <span className="text-[10px] text-outline normal-case">(Opcional)</span>
            </label>
            <textarea name="description" value={formData.description} onChange={handleChange} rows={2} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none" />
          </div>
          <div className="space-y-2 md:col-span-2 pt-4 border-t border-outline-variant/20 bg-surface-container/30 p-3 rounded-lg border border-primary/20">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-primary uppercase flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" />
                Palabras clave de búsqueda (Sinónimos / Tags alternativos)
              </label>
              <span className="text-[10px] text-primary/80 font-medium">Separar por comas</span>
            </div>
            <input
              type="text"
              name="searchKeywords"
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="Ej: peter parker, hombre araña, spidey, marvel, vengadores"
              className="w-full bg-surface-container border border-outline-variant/40 rounded p-2.5 text-sm focus:border-primary outline-none font-medium placeholder:text-outline/40"
            />
            {keywordsInput.split(',').map(k => k.trim()).filter(Boolean).length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {keywordsInput.split(',').map(k => k.trim()).filter(Boolean).map((kw, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/30">
                    #{kw}
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Escribe nombres alternativos, sinónimos o apodos separados por coma. Los usuarios encontrarán esta figura cuando busquen cualquiera de estos términos en la tienda.
            </p>
          </div>

          <div className="space-y-1 md:col-span-2 pt-4 border-t border-outline-variant/20">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Mensaje WhatsApp Pre-Cargado (Opcional)</label>
            <textarea name="whatsappMessage" value={formData.whatsappMessage} onChange={handleChange} rows={3} className="w-full bg-surface-container border border-outline-variant/40 rounded p-2 text-sm focus:border-primary outline-none" />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-outline-variant/20">
          <button type="button" onClick={onBack} className="px-4 py-2 border border-outline-variant/50 rounded-lg text-sm font-semibold hover:bg-surface-container transition-colors">
            Cancelar
          </button>
          <button type="submit" disabled={loading} className="px-6 py-2 gold-shimmer text-on-primary-fixed font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2">
            {loading ? <img src="/logo-ippolav.png" alt="" className="w-4 h-4 animate-spin object-contain" /> : null}
            Guardar Figura
          </button>
        </div>
      </form>
    </div>
  );
}

function ConfigForm({ config }: { config: SiteConfig }) {
  const [formData, setFormData] = useState<SiteConfig>(() => ({
    ...config,
    whatsappMessageTemplate: config?.whatsappMessageTemplate || DEFAULT_USER_INQUIRY_TEMPLATE,
    adminQuoteMessageTemplate: config?.adminQuoteMessageTemplate || DEFAULT_ADMIN_QUOTE_TEMPLATE,
    scaleQuoteTemplates: config?.scaleQuoteTemplates || {},
    paymentDefaultMessage: config?.paymentDefaultMessage ?? DEFAULT_PAYMENT_DEFAULT_MESSAGE,
    paymentMonthlyMessage: config?.paymentMonthlyMessage ?? DEFAULT_PAYMENT_MONTHLY_MESSAGE,
    shippingPaidMessage: config?.shippingPaidMessage ?? DEFAULT_SHIPPING_PAID_MESSAGE,
    shippingFreeMessage: config?.shippingFreeMessage ?? DEFAULT_SHIPPING_FREE_MESSAGE,
    gratisMessage: config?.gratisMessage ?? DEFAULT_GRATIS_MESSAGE,
    extraImageMessage: config?.extraImageMessage ?? DEFAULT_EXTRA_IMAGE_MESSAGE,
    installmentPlans: (config?.installmentPlans && config.installmentPlans.length > 0)
      ? config.installmentPlans
      : DEFAULT_INSTALLMENT_PLANS,
    defaultPaymentFeeRate: typeof config?.defaultPaymentFeeRate === 'number'
      ? config.defaultPaymentFeeRate
      : DEFAULT_PAYMENT_FEE_RATE,
  }));
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [simulatedPrice, setSimulatedPrice] = useState<string>('100000');
  const [scaleConfigTab, setScaleConfigTab] = useState<string>('general');
  const [previewWaitDays, setPreviewWaitDays] = useState<WaitDaysOption>(60);
  const [previewPaymentModes, setPreviewPaymentModes] = useState<SelectedPaymentModes>({
    default: true,
    monthly: false,
  });
  const [previewHasFreeShipping, setPreviewHasFreeShipping] = useState<boolean>(false);
  const [previewHasRealImages, setPreviewHasRealImages] = useState<boolean>(false);

  useEffect(() => {
    setFormData({
      ...config,
      whatsappMessageTemplate: config?.whatsappMessageTemplate || DEFAULT_USER_INQUIRY_TEMPLATE,
      adminQuoteMessageTemplate: config?.adminQuoteMessageTemplate || DEFAULT_ADMIN_QUOTE_TEMPLATE,
      scaleQuoteTemplates: config?.scaleQuoteTemplates || {},
      paymentDefaultMessage: config?.paymentDefaultMessage ?? DEFAULT_PAYMENT_DEFAULT_MESSAGE,
      paymentMonthlyMessage: config?.paymentMonthlyMessage ?? DEFAULT_PAYMENT_MONTHLY_MESSAGE,
      shippingPaidMessage: config?.shippingPaidMessage ?? DEFAULT_SHIPPING_PAID_MESSAGE,
      shippingFreeMessage: config?.shippingFreeMessage ?? DEFAULT_SHIPPING_FREE_MESSAGE,
      gratisMessage: config?.gratisMessage ?? DEFAULT_GRATIS_MESSAGE,
      extraImageMessage: config?.extraImageMessage ?? DEFAULT_EXTRA_IMAGE_MESSAGE,
      installmentPlans: (config?.installmentPlans && config.installmentPlans.length > 0)
        ? config.installmentPlans
        : DEFAULT_INSTALLMENT_PLANS,
      defaultPaymentFeeRate: typeof config?.defaultPaymentFeeRate === 'number'
        ? config.defaultPaymentFeeRate
        : DEFAULT_PAYMENT_FEE_RATE,
    });
  }, [config]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setSuccess(false);
  };

  const handlePlanChange = (index: number, field: keyof InstallmentPlan, value: any) => {
    setFormData(prev => {
      const currentPlans = [...(prev.installmentPlans || DEFAULT_INSTALLMENT_PLANS)];
      currentPlans[index] = {
        ...currentPlans[index],
        [field]: value,
      };
      return { ...prev, installmentPlans: currentPlans };
    });
    setSuccess(false);
  };

  const handleAddPlan = () => {
    setFormData(prev => {
      const currentPlans = [...(prev.installmentPlans || DEFAULT_INSTALLMENT_PLANS)];
      const nextCuotas = currentPlans.length > 0 ? (Math.max(...currentPlans.map(p => Number(p.installments) || 0)) + 3) : 3;
      const newPlan: InstallmentPlan = {
        id: `plan-${Date.now()}`,
        installments: nextCuotas,
        increaseRate: 0.15,
        paymentFeeRate: prev.defaultPaymentFeeRate ?? DEFAULT_PAYMENT_FEE_RATE,
        label: `${nextCuotas} Cuotas`,
      };
      return { ...prev, installmentPlans: [...currentPlans, newPlan] };
    });
    setSuccess(false);
  };

  const handleRemovePlan = (index: number) => {
    setFormData(prev => {
      const currentPlans = [...(prev.installmentPlans || DEFAULT_INSTALLMENT_PLANS)];
      currentPlans.splice(index, 1);
      return { ...prev, installmentPlans: currentPlans };
    });
    setSuccess(false);
  };

  const handleResetDefaultPlans = () => {
    setFormData(prev => ({
      ...prev,
      installmentPlans: DEFAULT_INSTALLMENT_PLANS,
      defaultPaymentFeeRate: DEFAULT_PAYMENT_FEE_RATE,
    }));
    setSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    try {
      await setDoc(doc(db, 'config', 'site'), formData);
      setSuccess(true);
    } catch (error) {
      console.error(error);
      alert('Error al guardar configuración');
    }
    setLoading(false);
  };

  const plans = formData.installmentPlans || DEFAULT_INSTALLMENT_PLANS;
  const parsedSimPrice = parseFloat(simulatedPrice.replace(/[^0-9.]/g, '')) || 100000;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif font-bold">Configuración del Sitio</h2>
      </div>
      
      <form onSubmit={handleSubmit} className="bg-surface-container-low border border-outline-variant/30 rounded-xl p-6 space-y-8">
        {/* 1. Redes Sociales y Contacto */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-primary">Redes Sociales y Contacto</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">WhatsApp (Número)</label>
              <input type="text" name="whatsapp" value={formData.whatsapp || ''} onChange={handleChange} placeholder="Ej: 5491112345678" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
              <p className="text-xs text-outline">Incluye el código de país sin el +</p>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">Instagram URL</label>
              <input type="url" name="instagram" value={formData.instagram || ''} onChange={handleChange} placeholder="https://instagram.com/tu-usuario" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">Facebook URL</label>
              <input type="url" name="facebook" value={formData.facebook || ''} onChange={handleChange} placeholder="https://facebook.com/tu-pagina" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">YouTube URL</label>
              <input type="url" name="youtube" value={formData.youtube || ''} onChange={handleChange} placeholder="https://youtube.com/c/tu-canal" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-outline-variant/30"></div>

        {/* 2. Sección de Cálculo y Reglas de Precios en Cuotas */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                <Calculator className="w-5 h-5 text-primary" /> Cálculo de Precio en Cuotas & Comisiones
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Configura los factores de aumento financiero y costos de cobro para calcular automáticamente <code className="text-primary">{'{precio final en cuotas}'}</code> y <code className="text-primary">{'{valorCuota}'}</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaultPlans}
              className="text-xs text-outline hover:text-primary flex items-center gap-1 self-start sm:self-auto font-medium transition-colors cursor-pointer"
              title="Restaurar valores de aumentos y costos de cobro por defecto"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Restaurar sugeridos
            </button>
          </div>

          {/* Explicación de la Fórmula */}
          <div className="p-4 rounded-xl bg-surface-container/70 border border-primary/20 space-y-2 text-xs text-on-surface-variant">
            <span className="font-bold text-on-surface uppercase tracking-wider text-[11px] block">
              📐 Fórmula de cálculo aplicada:
            </span>
            <div className="font-mono bg-surface-container-lowest p-2.5 rounded-lg border border-outline-variant/30 text-on-surface space-y-1">
              <div>• <strong>Aumento financiamiento</strong> = {'{precio final}'} × [Valor de aumento] (ej: 0.1588457)</div>
              <div>• <strong>Costo por cobro</strong> = {'{precio final}'} × [Costo por cobro] (ej: 0.0926075)</div>
              <div>• <strong className="text-primary">{'{precio final en cuotas}'}</strong> = {'{precio final}'} + Aumento + Costo por cobro</div>
              <div>• <strong className="text-emerald-400">{'{valorCuota}'}</strong> = {'{precio final en cuotas}'} ÷ Cantidad de cuotas</div>
            </div>
          </div>

          {/* Costo por Cobro General por defecto */}
          <div className="p-4 rounded-xl bg-surface-container/50 border border-outline-variant/30 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-amber-400" /> Costo por cobro por defecto (Pasarela / Comisiones)
              </label>
              <span className="text-xs text-primary font-mono font-bold">
                {((formData.defaultPaymentFeeRate ?? DEFAULT_PAYMENT_FEE_RATE) * 100).toFixed(4)}%
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.0000001"
                min="0"
                max="1"
                name="defaultPaymentFeeRate"
                value={formData.defaultPaymentFeeRate ?? DEFAULT_PAYMENT_FEE_RATE}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setFormData(prev => ({ ...prev, defaultPaymentFeeRate: val }));
                  setSuccess(false);
                }}
                className="w-full sm:w-64 p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-sm font-mono text-on-surface outline-none focus:border-primary"
                placeholder="0.0926075"
              />
              <span className="text-xs text-outline">
                Ej: 0.0926075 equivale al 9.26075% de comisión de cobro
              </span>
            </div>
          </div>

          {/* Lista Editable de Cuotas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-on-surface">
                Planes de Cuotas Disponibles ({plans.length})
              </label>
              <button
                type="button"
                onClick={handleAddPlan}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/40 text-primary text-xs font-bold transition-all cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar Cuota
              </button>
            </div>

            <div className="space-y-3">
              {plans.map((plan, idx) => {
                const increasePct = ((plan.increaseRate || 0) * 100).toFixed(4);
                const feeRate = typeof plan.paymentFeeRate === 'number' ? plan.paymentFeeRate : (formData.defaultPaymentFeeRate ?? DEFAULT_PAYMENT_FEE_RATE);
                const feePct = (feeRate * 100).toFixed(4);

                return (
                  <div 
                    key={plan.id || idx}
                    className="p-3.5 rounded-xl bg-surface-container/70 border border-outline-variant/30 space-y-3 transition-all hover:border-primary/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary font-mono">
                        Plan #{idx + 1}: {plan.label || `${plan.installments} Cuotas`}
                      </span>
                      {plans.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePlan(idx)}
                          className="text-outline hover:text-error p-1 rounded transition-colors cursor-pointer"
                          title="Eliminar este plan de cuotas"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-on-surface-variant">Cantidad Cuotas</label>
                        <input
                          type="number"
                          min="1"
                          max="72"
                          value={plan.installments}
                          onChange={(e) => handlePlanChange(idx, 'installments', parseInt(e.target.value, 10) || 1)}
                          className="w-full p-2 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono font-bold text-on-surface outline-none focus:border-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-on-surface-variant">Etiqueta visible</label>
                        <input
                          type="text"
                          value={plan.label || ''}
                          onChange={(e) => handlePlanChange(idx, 'label', e.target.value)}
                          placeholder="Ej: 3 Cuotas"
                          className="w-full p-2 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs text-on-surface outline-none focus:border-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-on-surface-variant flex items-center justify-between">
                          <span>Aumento (Factor)</span>
                          <span className="text-primary text-[10px] font-mono">+{increasePct}%</span>
                        </label>
                        <input
                          type="number"
                          step="0.0000001"
                          min="0"
                          value={plan.increaseRate}
                          onChange={(e) => handlePlanChange(idx, 'increaseRate', parseFloat(e.target.value) || 0)}
                          placeholder="Ej: 0.1588457"
                          className="w-full p-2 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface outline-none focus:border-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-on-surface-variant flex items-center justify-between">
                          <span>Costo Cobro</span>
                          <span className="text-amber-400 text-[10px] font-mono">+{feePct}%</span>
                        </label>
                        <input
                          type="number"
                          step="0.0000001"
                          min="0"
                          value={plan.paymentFeeRate ?? formData.defaultPaymentFeeRate ?? DEFAULT_PAYMENT_FEE_RATE}
                          onChange={(e) => handlePlanChange(idx, 'paymentFeeRate', parseFloat(e.target.value) || 0)}
                          placeholder="Ej: 0.0926075"
                          className="w-full p-2 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Simulador Interactivo en Vivo */}
          <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant/20 pb-2">
              <span className="text-xs font-bold text-on-surface uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" /> Simulador de Precios en Vivo
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-outline font-medium">Probar con Precio Final ($):</span>
                <input
                  type="text"
                  value={simulatedPrice}
                  onChange={(e) => setSimulatedPrice(e.target.value)}
                  className="w-28 p-1.5 bg-surface-container border border-outline-variant/50 rounded text-xs font-mono font-bold text-on-surface text-right focus:border-primary outline-none"
                  placeholder="100000"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {plans.map((plan) => {
                const quoteSim = calculateInstallmentQuote({
                  precioFinalRaw: parsedSimPrice,
                  installments: Number(plan.installments),
                  plans: plans,
                  defaultFeeRate: formData.defaultPaymentFeeRate,
                });

                return (
                  <div key={plan.id || plan.installments} className="p-3 rounded-lg bg-surface-container/60 border border-outline-variant/30 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-on-surface">
                      <span>{plan.label || `${plan.installments} Cuotas`}</span>
                      <span className="text-primary font-mono">{quoteSim.valorCuotaFormatted} / mes</span>
                    </div>
                    <div className="text-[11px] text-outline font-mono space-y-0.5 pt-1 border-t border-outline-variant/20">
                      <div>Base: {formatCurrencyValue(parsedSimPrice)}</div>
                      <div>Aumento: +{formatCurrencyValue(quoteSim.aumentoMontoNum)}</div>
                      <div>Costo cobro: +{formatCurrencyValue(quoteSim.costoCobroMontoNum)}</div>
                      <div className="text-on-surface font-bold pt-0.5">Total: {quoteSim.precioFinalCuotasFormatted}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-outline-variant/30"></div>

        {/* 3. Sección de Plantillas de WhatsApp */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-primary flex items-center gap-2">
              <span className="text-emerald-400 font-normal">💬</span> Mensajes Automáticos de WhatsApp
            </h3>
            <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-medium">
              Dinámico con Etiquetas
            </span>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">
            Personaliza el texto predeterminado con el que se abrirá WhatsApp al consultar una figura o al buscar un personaje que no está en el catálogo.
          </p>

          {/* 3.1 Mensaje para Búsqueda / Pedido Personalizado */}
          <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <span>🔍</span> Mensaje cuando el cliente busca un término no encontrado
              </label>
              <button
                type="button"
                onClick={() => {
                  setFormData(prev => ({
                    ...prev,
                    searchWhatsAppMessageTemplate: 'Hola IPPOLAV STUDIO, busqué "{busqueda}" en su catálogo pero no encontré lo que buscaba. ¿Tienen disponibilidad o la pueden realizar a pedido?'
                  }));
                }}
                className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
              >
                Restaurar sugerido
              </button>
            </div>

            <textarea 
              name="searchWhatsAppMessageTemplate" 
              value={formData.searchWhatsAppMessageTemplate || ''} 
              onChange={handleChange} 
              rows={3}
              className="w-full p-3 bg-surface-container-high border border-outline-variant/40 rounded-xl text-sm font-sans focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              placeholder='Hola IPPOLAV STUDIO, busqué "{busqueda}" en su catálogo pero no encontré lo que buscaba. ¿Tienen disponibilidad o la pueden realizar a pedido?'
            />

            {/* Inserción rápida de etiqueta */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-outline font-medium">Etiqueta dinámica:</span>
              <button
                type="button"
                onClick={() => {
                  setFormData(prev => {
                    const current = prev.searchWhatsAppMessageTemplate || '';
                    return {
                      ...prev,
                      searchWhatsAppMessageTemplate: current.includes('{busqueda}') ? current : `${current} {busqueda}`.trim()
                    };
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Haz clic para insertar {busqueda}"
              >
                + {'{busqueda}'}
              </button>
              <span className="text-[11px] text-outline italic">
                (Se reemplazará automáticamente por la palabra exacta que el usuario escribió)
              </span>
            </div>

            {/* Vista previa en tiempo real */}
            <div className="mt-3 p-3 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-1">
              <div className="text-[10px] uppercase font-bold tracking-wider text-outline">
                Vista previa del mensaje (ejemplo buscando "Magneto"):
              </div>
              <div className="text-xs text-on-surface bg-[#005c4b]/30 text-emerald-200 p-2.5 rounded-lg border border-emerald-500/20 font-sans">
                {((formData.searchWhatsAppMessageTemplate || 'Hola IPPOLAV STUDIO, busqué "{busqueda}" en su catálogo pero no encontré lo que buscaba. ¿Tienen disponibilidad o la pueden realizar a pedido?')
                  .replace(/\{busqueda\}/gi, 'Magneto')
                  .replace(/\{query\}/gi, 'Magneto')
                  .replace(/\{searchTerm\}/gi, 'Magneto')
                  .replace(/\{texto\}/gi, 'Magneto'))}
              </div>
            </div>
          </div>

          {/* 3.2 Mensaje de Consulta de Figuras (Público - Usuarios en WhatsApp e Instagram) */}
          <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                  <span>📱</span> Mensaje de Consulta de Figuras (Público - Usuarios)
                </label>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Texto que se le abre a cualquier visitante al hacer clic en <strong>«Consultar por WhatsApp»</strong> o <strong>«Consultar por Instagram»</strong> en la tienda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormData(prev => ({
                    ...prev,
                    whatsappMessageTemplate: DEFAULT_USER_INQUIRY_TEMPLATE
                  }));
                }}
                className="text-[11px] text-primary hover:underline font-semibold cursor-pointer self-start sm:self-auto flex-shrink-0"
              >
                Restaurar sugerido público
              </button>
            </div>

            <textarea 
              name="whatsappMessageTemplate" 
              value={formData.whatsappMessageTemplate || ''} 
              onChange={handleChange} 
              rows={3}
              className="w-full p-3 bg-surface-container-high border border-outline-variant/40 rounded-xl text-sm font-sans focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
              placeholder={DEFAULT_USER_INQUIRY_TEMPLATE}
            />

            {/* Inserción rápida de etiquetas básicas */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-outline font-medium">Etiquetas dinámicas de figura:</span>
              {[
                { tag: '{figura}', label: '+ {figura}', title: 'Título de la figura' },
                { tag: '{codigo}', label: '+ {codigo}', title: 'Código identificador numérico de la figura' },
                { tag: '{link}', label: '+ {link}', title: 'Enlace directo a la figura' },
              ].map(({ tag, label, title }) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setFormData(prev => {
                      const current = prev.whatsappMessageTemplate || '';
                      return {
                        ...prev,
                        whatsappMessageTemplate: current.includes(tag) ? current : `${current} ${tag}`.trim()
                      };
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                  title={title}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Vista previa en tiempo real */}
            <div className="mt-3 p-3 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-1">
              <div className="text-[10px] uppercase font-bold tracking-wider text-outline">
                Vista previa del mensaje que envía el cliente:
              </div>
              <div className="text-xs text-on-surface bg-[#005c4b]/30 text-emerald-200 p-2.5 rounded-lg border border-emerald-500/20 font-sans whitespace-pre-line">
                {processWhatsAppTemplate({
                  template: formData.whatsappMessageTemplate || DEFAULT_USER_INQUIRY_TEMPLATE,
                  productTitle: 'Goku Super Saiyan 4',
                  productCode: '#0142',
                  figureLink: 'https://tu-tienda.com/?figura=goku-ssj4',
                  isQuoting: false,
                })}
              </div>
            </div>
          </div>

          {/* 3.3 Cotizador & Mensaje para Clientes (Exclusivo Administrador) */}
          <div className="p-4 rounded-2xl bg-surface-container/80 border-2 border-primary/40 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                  <span className="text-primary">🛠️</span> Cotizador & Mensaje para Clientes (Exclusivo Administrador)
                </label>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Plantilla que ves exclusivamente tú en el box <strong>«Cotizador & Mensaje para Clientes»</strong> al abrir cualquier figura para copiar y enviar la cotización con precio final, cuotas y <code className="text-primary">{'{valorCuota}'}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (scaleConfigTab === 'general') {
                    setFormData(prev => ({
                      ...prev,
                      adminQuoteMessageTemplate: DEFAULT_ADMIN_QUOTE_TEMPLATE
                    }));
                  } else {
                    setFormData(prev => {
                      const updated = { ...(prev.scaleQuoteTemplates || {}) };
                      delete updated[scaleConfigTab];
                      return { ...prev, scaleQuoteTemplates: updated };
                    });
                  }
                  setSuccess(false);
                }}
                className="text-[11px] text-primary hover:underline font-semibold cursor-pointer self-start sm:self-auto flex-shrink-0"
              >
                {scaleConfigTab === 'general' ? 'Restaurar sugerido general' : `Usar plantilla general para ${scaleConfigTab}`}
              </button>
            </div>

            {/* Pestañas de Escalas para Personalizar Mensajes Específicos */}
            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-bold text-on-surface">Selecciona la plantilla a editar según la escala:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'general', label: '🌐 Plantilla General' },
                  { id: '1/6', label: '1/6 (30cm)' },
                  { id: '1/4', label: '1/4 (45cm)' },
                  { id: '1/8', label: '1/8 (20cm)' },
                  { id: '1/10', label: '1/10 (18cm)' },
                  { id: '1/12', label: '1/12 (15cm)' },
                  { id: '1/2', label: '1/2 (90cm)' },
                  { id: '1/1', label: '1/1' },
                ].map(tab => {
                  const isTabActive = scaleConfigTab === tab.id;
                  const hasCustom = tab.id !== 'general' && Boolean(formData.scaleQuoteTemplates?.[tab.id]?.trim());

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setScaleConfigTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isTabActive
                          ? 'bg-primary text-on-primary border-primary shadow-sm scale-105'
                          : 'bg-surface-container-high text-on-surface-variant border-outline-variant/40 hover:border-primary/50 hover:text-on-surface'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {hasCustom && (
                        <span className={`w-2 h-2 rounded-full ${isTabActive ? 'bg-white' : 'bg-emerald-400'}`} title="Tiene plantilla específica personalizada" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Textarea de la Plantilla Actual */}
            <div>
              {scaleConfigTab === 'general' ? (
                <textarea 
                  name="adminQuoteMessageTemplate" 
                  value={formData.adminQuoteMessageTemplate || ''} 
                  onChange={handleChange} 
                  rows={4}
                  className="w-full p-3 bg-surface-container-high border border-outline-variant/50 rounded-xl text-sm font-sans focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
                  placeholder={DEFAULT_ADMIN_QUOTE_TEMPLATE}
                />
              ) : (
                <textarea 
                  value={formData.scaleQuoteTemplates?.[scaleConfigTab] || ''} 
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => ({
                      ...prev,
                      scaleQuoteTemplates: {
                        ...(prev.scaleQuoteTemplates || {}),
                        [scaleConfigTab]: val,
                      }
                    }));
                    setSuccess(false);
                  }} 
                  rows={4}
                  className="w-full p-3 bg-surface-container-high border border-outline-variant/50 rounded-xl text-sm font-sans focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
                  placeholder={formData.adminQuoteMessageTemplate || DEFAULT_ADMIN_QUOTE_TEMPLATE}
                />
              )}
            </div>

            {/* Inserción rápida de etiquetas para cotizador */}
            <div className="space-y-1.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-outline font-medium">Etiquetas de figura:</span>
                {[
                  { tag: '{figura}', label: '+ {figura}', title: 'Título de la figura' },
                  { tag: '{codigo}', label: '+ {codigo}', title: 'Código identificador numérico de la figura' },
                  { tag: '{escala}', label: '+ {escala}', title: 'Escala de la figura (ej: Escala 1/6 (30cm))' },
                  { tag: '{link}', label: '+ {link}', title: 'Enlace directo a la figura' },
                ].map(({ tag, label, title }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      if (scaleConfigTab === 'general') {
                        setFormData(prev => {
                          const current = prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            adminQuoteMessageTemplate: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                      } else {
                        setFormData(prev => {
                          const current = prev.scaleQuoteTemplates?.[scaleConfigTab] || prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            scaleQuoteTemplates: {
                              ...(prev.scaleQuoteTemplates || {}),
                              [scaleConfigTab]: current.includes(tag) ? current : `${current} ${tag}`.trim()
                            }
                          };
                        });
                      }
                      setSuccess(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-outline font-medium">Etiquetas de cotización & cuotas (Admin):</span>
                {[
                  { tag: '{precio final}', label: '+ {precio final}', title: 'Precio final contado / transferencia' },
                  { tag: '({precio final}/2)', label: '+ ({precio final}/2)', title: 'Calcula el 50% de seña / reserva' },
                  { tag: '{precio final en cuotas}', label: '+ {precio final en cuotas}', title: 'Precio total financiado en cuotas con aumento y cobro' },
                  { tag: '{cuotas}', label: '+ {cuotas}', title: 'Cantidad de cuotas seleccionada' },
                  { tag: '{valorCuota}', label: '+ {valorCuota}', title: 'Calcula automáticamente el valor de cada cuota' },
                ].map(({ tag, label, title }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      if (scaleConfigTab === 'general') {
                        setFormData(prev => {
                          const current = prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            adminQuoteMessageTemplate: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                      } else {
                        setFormData(prev => {
                          const current = prev.scaleQuoteTemplates?.[scaleConfigTab] || prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            scaleQuoteTemplates: {
                              ...(prev.scaleQuoteTemplates || {}),
                              [scaleConfigTab]: current.includes(tag) ? current : `${current} ${tag}`.trim()
                            }
                          };
                        });
                      }
                      setSuccess(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-outline font-medium">Etiquetas de espera y pagos (según días de espera):</span>
                {[
                  { tag: '{forma de pago default}', label: '+ {forma de pago default}', title: 'Inserta el bloque configurable cuando está marcada la casilla Forma de pago default' },
                  { tag: '{forma de pago en meses}', label: '+ {forma de pago en meses}', title: 'Inserta el bloque configurable cuando está marcada la casilla Forma de pago en meses' },
                  { tag: '{meses de espera}', label: '+ {meses de espera}', title: 'Meses de espera según el plazo seleccionado (1, 1,5, 2, 3 o 4)' },
                  { tag: '{cantidad pagos}', label: '+ {cantidad pagos}', title: 'Cantidad de pagos restantes según los meses de espera (1 en 30/45 días; 2, 3 o 4 en 60/90/120 días)' },
                  { tag: '{seña}', label: '+ {seña}', title: 'Monto de seña automático (50% del valor total)' },
                  { tag: '{valor pago}', label: '+ {valor pago}', title: 'Monto de cada pago restante ((Total - seña) ÷ cantidad de pagos)' },
                  { tag: '{porcentaje seña}', label: '+ {porcentaje seña}', title: 'Porcentaje de seña aplicado (50%)' },
                  { tag: '{restante}', label: '+ {restante}', title: 'Saldo restante total luego de la seña (Total - seña)' },
                  { tag: '{dias de espera}', label: '+ {dias de espera}', title: 'Días de espera elegidos (30, 45, 60, 90 o 120)' },
                ].map(({ tag, label, title }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      if (scaleConfigTab === 'general') {
                        setFormData(prev => {
                          const current = prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            adminQuoteMessageTemplate: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                      } else {
                        setFormData(prev => {
                          const current = prev.scaleQuoteTemplates?.[scaleConfigTab] || prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            scaleQuoteTemplates: {
                              ...(prev.scaleQuoteTemplates || {}),
                              [scaleConfigTab]: current.includes(tag) ? current : `${current} ${tag}`.trim()
                            }
                          };
                        });
                      }
                      setSuccess(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-outline font-medium">Etiquetas de envío e imagen extra:</span>
                {[
                  { tag: '{envioPago}', label: '+ {envioPago}', title: 'Se muestra cuando la casilla Envío gratis NO está marcada' },
                  { tag: '{envioGratis}', label: '+ {envioGratis}', title: 'Se muestra cuando la casilla Envío gratis SÍ está marcada' },
                  { tag: '{gratis}', label: '+ {gratis}', title: 'Muestra su texto configurable solo cuando Envío gratis está activado' },
                  { tag: '{imagenextra}', label: '+ {imagenextra}', title: 'Inserta el texto editable para imágenes extra cuando la figura no tiene imágenes reales' },
                ].map(({ tag, label, title }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      if (scaleConfigTab === 'general') {
                        setFormData(prev => {
                          const current = prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            adminQuoteMessageTemplate: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                      } else {
                        setFormData(prev => {
                          const current = prev.scaleQuoteTemplates?.[scaleConfigTab] || prev.adminQuoteMessageTemplate || '';
                          return {
                            ...prev,
                            scaleQuoteTemplates: {
                              ...(prev.scaleQuoteTemplates || {}),
                              [scaleConfigTab]: current.includes(tag) ? current : `${current} ${tag}`.trim()
                            }
                          };
                        });
                      }
                      setSuccess(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mensajes configurables para las casillas de Forma de Pago */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-primary/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface block">
                      Mensaje «Forma de pago default»
                    </label>
                    <span className="text-[10px] font-mono text-primary">
                      Etiqueta: {'{forma de pago default}'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, paymentDefaultMessage: DEFAULT_PAYMENT_DEFAULT_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-primary hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="paymentDefaultMessage"
                  value={formData.paymentDefaultMessage ?? ''}
                  onChange={handleChange}
                  rows={3}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  placeholder={DEFAULT_PAYMENT_DEFAULT_MESSAGE}
                />
                <div className="flex flex-wrap gap-1">
                  {['{seña}', '{restante}', '{precio final}', '({precio final}/2)'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setFormData(prev => {
                          const current = prev.paymentDefaultMessage || '';
                          return {
                            ...prev,
                            paymentDefaultMessage: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                        setSuccess(false);
                      }}
                      className="px-2 py-0.5 rounded bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-[10px] font-mono font-bold cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-amber-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface block">
                      Mensaje «Forma de pago en meses»
                    </label>
                    <span className="text-[10px] font-mono text-amber-300">
                      Etiqueta: {'{forma de pago en meses}'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, paymentMonthlyMessage: DEFAULT_PAYMENT_MONTHLY_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-amber-300 hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="paymentMonthlyMessage"
                  value={formData.paymentMonthlyMessage ?? ''}
                  onChange={handleChange}
                  rows={3}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none"
                  placeholder={DEFAULT_PAYMENT_MONTHLY_MESSAGE}
                />
                <div className="flex flex-wrap gap-1">
                  {['{meses de espera}', '{cantidad pagos}', '{seña}', '{valor pago}', '{restante}', '{dias de espera}'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setFormData(prev => {
                          const current = prev.paymentMonthlyMessage || '';
                          return {
                            ...prev,
                            paymentMonthlyMessage: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                        setSuccess(false);
                      }}
                      className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Mensajes configurables para Envío Pago, Envío Gratis e Imagen Extra */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-sky-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-sky-400" />
                      <span>Mensaje «Envío Pago» (sin envío gratis)</span>
                    </label>
                    <span className="text-[10px] font-mono text-sky-300">
                      Etiqueta: {'{envioPago}'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, shippingPaidMessage: DEFAULT_SHIPPING_PAID_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-sky-300 hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="shippingPaidMessage"
                  value={formData.shippingPaidMessage ?? ''}
                  onChange={handleChange}
                  rows={2}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-sky-400 focus:ring-1 focus:ring-sky-400 outline-none"
                  placeholder={DEFAULT_SHIPPING_PAID_MESSAGE}
                />
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Mensaje «Envío Gratis»</span>
                    </label>
                    <span className="text-[10px] font-mono text-emerald-300">
                      Etiqueta: {'{envioGratis}'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, shippingFreeMessage: DEFAULT_SHIPPING_FREE_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-emerald-300 hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="shippingFreeMessage"
                  value={formData.shippingFreeMessage ?? ''}
                  onChange={handleChange}
                  rows={2}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 outline-none"
                  placeholder={DEFAULT_SHIPPING_FREE_MESSAGE}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Mensaje «Gratis» (solo con envío gratis)</span>
                    </label>
                    <span className="text-[10px] font-mono text-emerald-300">
                      Etiqueta: {'{gratis}'} • Solo visible si Envío gratis está activado
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, gratisMessage: DEFAULT_GRATIS_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-emerald-300 hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="gratisMessage"
                  value={formData.gratisMessage ?? ''}
                  onChange={handleChange}
                  rows={2}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 outline-none"
                  placeholder={DEFAULT_GRATIS_MESSAGE}
                />
                <div className="flex flex-wrap gap-1">
                  {['{figura}', '{codigo}', '{escala}', '{precio final}'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setFormData(prev => {
                          const current = prev.gratisMessage || '';
                          return {
                            ...prev,
                            gratisMessage: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                        setSuccess(false);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-[10px] font-mono font-bold cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container-lowest/75 border border-purple-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-purple-300" />
                      <span>Mensaje «Imagen Extra»</span>
                    </label>
                    <span className="text-[10px] font-mono text-purple-300">
                      Etiqueta: {'{imagenextra}'} • Solo si NO tiene imágenes reales
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, extraImageMessage: DEFAULT_EXTRA_IMAGE_MESSAGE }));
                      setSuccess(false);
                    }}
                    className="text-[10px] text-purple-300 hover:underline font-semibold cursor-pointer"
                  >
                    Restaurar
                  </button>
                </div>
                <textarea
                  name="extraImageMessage"
                  value={formData.extraImageMessage ?? ''}
                  onChange={handleChange}
                  rows={2}
                  className="w-full p-2.5 bg-surface-container-high border border-outline-variant/40 rounded-lg text-xs font-mono text-on-surface focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none"
                  placeholder={DEFAULT_EXTRA_IMAGE_MESSAGE}
                />
                <div className="flex flex-wrap gap-1">
                  {['{figura}', '{codigo}', '{escala}', '{link}'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setFormData(prev => {
                          const current = prev.extraImageMessage || '';
                          return {
                            ...prev,
                            extraImageMessage: current.includes(tag) ? current : `${current} ${tag}`.trim()
                          };
                        });
                        setSuccess(false);
                      }}
                      className="px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-200 text-[10px] font-mono font-bold cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Vista previa en tiempo real */}
            <div className="mt-3 p-3.5 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/30 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-outline">
                  Vista previa en vivo del mensaje de cotización ({scaleConfigTab === 'general' ? 'General' : `Escala ${scaleConfigTab}`}):
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-primary font-mono mr-1">
                    Simulación $250.000 • Espera:
                  </span>
                  {WAIT_TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      onClick={() => setPreviewWaitDays(opt.days)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                        previewWaitDays === opt.days
                          ? 'bg-amber-500 text-black border-amber-400'
                          : 'bg-surface-container text-on-surface-variant border-outline-variant/40 hover:border-amber-400/50'
                      }`}
                    >
                      {opt.days}d
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 flex-wrap text-[11px]">
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-on-surface font-medium">
                    <input
                      type="checkbox"
                      checked={previewPaymentModes.default}
                      onChange={(e) => setPreviewPaymentModes(prev => ({ ...prev, default: e.target.checked }))}
                      className="w-3.5 h-3.5 accent-amber-400 cursor-pointer"
                    />
                    <span>Forma de pago default</span>
                  </label>
                  <label
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      previewWaitDays < 60 ? 'opacity-55 text-outline cursor-not-allowed' : 'cursor-pointer text-on-surface'
                    }`}
                    title={previewWaitDays < 60 ? 'Solo se muestra cuando la espera es mayor o igual a 60 días' : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={previewWaitDays >= 60 && previewPaymentModes.monthly}
                      disabled={previewWaitDays < 60}
                      onChange={(e) => setPreviewPaymentModes(prev => ({ ...prev, monthly: e.target.checked }))}
                      className="w-3.5 h-3.5 accent-amber-400 cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span>
                      Forma de pago en meses
                      {previewWaitDays < 60 && <span className="ml-1 text-[10px] text-amber-400">(solo ≥ 60d)</span>}
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-on-surface font-medium">
                    <input
                      type="checkbox"
                      checked={previewHasFreeShipping}
                      onChange={(e) => setPreviewHasFreeShipping(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-400 cursor-pointer"
                    />
                    <span>Envío gratis</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-on-surface font-medium">
                    <input
                      type="checkbox"
                      checked={previewHasRealImages}
                      onChange={(e) => setPreviewHasRealImages(e.target.checked)}
                      className="w-3.5 h-3.5 accent-purple-400 cursor-pointer"
                    />
                    <span>Tiene imágenes reales</span>
                  </label>
                </div>
              </div>
              <div className="text-xs text-on-surface bg-[#005c4b]/30 text-emerald-200 p-3 rounded-lg border border-emerald-500/20 font-mono whitespace-pre-line leading-relaxed select-all">
                {(() => {
                  const demoQuote = calculateInstallmentQuote({
                    precioFinalRaw: 250000,
                    installments: 3,
                    plans: plans,
                    defaultFeeRate: formData.defaultPaymentFeeRate,
                  });
                  const demoWaitPlan = calculateWaitTimePaymentPlan(250000, previewWaitDays);

                  const activeTpl = (scaleConfigTab !== 'general' && formData.scaleQuoteTemplates?.[scaleConfigTab]?.trim())
                    ? formData.scaleQuoteTemplates[scaleConfigTab].trim()
                    : (formData.adminQuoteMessageTemplate || DEFAULT_ADMIN_QUOTE_TEMPLATE);

                  return processWhatsAppTemplate({
                    template: activeTpl,
                    productTitle: 'Goku Super Saiyan 4',
                    productCode: '#0142',
                    scale: scaleConfigTab === 'general' ? '1/6' : scaleConfigTab,
                    figureLink: 'https://tu-tienda.com/?figura=goku-ssj4',
                    pricing: {
                      precioFinal: demoQuote.precioFinalFormatted,
                      precioFinalCuotas: demoQuote.precioFinalCuotasFormatted,
                      cuotas: demoQuote.installments,
                      valorCuota: demoQuote.valorCuotaFormatted,
                      waitDays: demoWaitPlan.waitDays,
                      mesesEspera: demoWaitPlan.monthsLabel,
                      cantidadPagos: demoWaitPlan.paymentCount,
                      diasEspera: demoWaitPlan.waitDays,
                      sena: demoWaitPlan.depositAmountFormatted,
                      porcentajeSena: `${demoWaitPlan.depositPercent}%`,
                      restante: demoWaitPlan.remainingAmountFormatted,
                      valorPago: demoWaitPlan.monthlyPaymentFormatted,
                    },
                    isQuoting: true,
                    paymentModes: previewPaymentModes,
                    paymentDefaultTemplate: formData.paymentDefaultMessage,
                    paymentMonthlyTemplate: formData.paymentMonthlyMessage,
                    hasFreeShipping: previewHasFreeShipping,
                    shippingPaidTemplate: formData.shippingPaidMessage,
                    shippingFreeTemplate: formData.shippingFreeMessage,
                    gratisTemplate: formData.gratisMessage,
                    extraImageTemplate: formData.extraImageMessage,
                    hasRealImages: previewHasRealImages,
                  });
                })()}
              </div>
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-outline-variant/30"></div>

        {/* 4. Configuración de Imágenes (Cloudinary) */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-primary">Configuración de Imágenes (Cloudinary)</h3>
          <p className="text-xs text-on-surface-variant">Cloudinary es un servicio profesional y gratuito para alojar y optimizar imágenes. Permite que el catálogo cargue instantáneamente y ahorre datos a tus clientes.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">Cloud Name</label>
              <input type="text" name="cloudinaryCloudName" value={formData.cloudinaryCloudName || ''} onChange={handleChange} placeholder="Ej: dxxabc123" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface">Upload Preset</label>
              <input type="text" name="cloudinaryUploadPreset" value={formData.cloudinaryUploadPreset || ''} onChange={handleChange} placeholder="Ej: ippolav_preset" className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm" />
              <p className="text-xs text-outline mt-1">Debe estar configurado como "Unsigned".</p>
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-outline-variant/30"></div>

        {/* 5. Analítica & Píxel de Meta (Instagram / Facebook) */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-primary">Analítica & Píxel de Meta (Instagram / Facebook)</h3>
          <p className="text-xs text-on-surface-variant">
            Conecta tu <strong>Píxel de Meta</strong> y <strong>Google Analytics</strong> para registrar automáticamente a todos los visitantes que llegan desde tus Stories, biografía y anuncios de Instagram.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <span className="text-pink-400">📸</span> ID del Meta Pixel (Instagram & Facebook)
              </label>
              <input 
                type="text" 
                name="metaPixelId" 
                value={formData.metaPixelId || ''} 
                onChange={handleChange} 
                placeholder="Ej: 123456789012345" 
                className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm font-mono" 
              />
              <p className="text-xs text-outline mt-1">
                Registra automáticamente eventos de <code>PageView</code>, <code>ViewContent</code> (figuras vistas), <code>Search</code> y conversiones de <code>Contact / Lead</code> (WhatsApp).
              </p>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <span className="text-amber-400">📈</span> ID de Medición de Google Analytics (GA4)
              </label>
              <input 
                type="text" 
                name="googleAnalyticsId" 
                value={formData.googleAnalyticsId || ''} 
                onChange={handleChange} 
                placeholder="Ej: G-XXXXXXXXXX" 
                className="w-full p-3 bg-surface-container border border-outline-variant/30 rounded-lg text-sm font-mono" 
              />
              <p className="text-xs text-outline mt-1">
                Conecta tu propiedad de Google Analytics 4 para ver estadísticas globales y reportes en la app móvil.
              </p>
            </div>
          </div>
          
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-start gap-2.5 text-xs text-emerald-300">
            <span className="text-base leading-none mt-0.5">🛡️</span>
            <div>
              <strong>Filtro de Administrador Activo:</strong> Cuando estás navegando o probando el catálogo, tus propias visitas, clics y búsquedas son automáticamente excluidas de Meta Pixel, Google Analytics y de las estadísticas para no alterar los datos reales de clientes.
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-outline-variant/20">
          {success && <span className="text-green-500 font-bold self-center mr-4">¡Guardado!</span>}
          <button type="submit" disabled={loading} className="px-6 py-2.5 bg-primary text-on-primary font-bold rounded-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 shadow-md shadow-primary/20">
            {loading ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminPanel() {
  return (
    <AuthProvider>
      <AdminPanelContent />
    </AuthProvider>
  );
}

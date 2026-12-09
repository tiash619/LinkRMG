import { 
  Factory, 
  Supplier, 
  BuyerRequest, 
  Quotation, 
  Inquiry, 
  Job, 
  JobApplication, 
  NotificationItem, 
  UserProfile, 
  IndustryInsight,
  AuditLog
} from '../types';
import { 
  initialFactories, 
  initialSuppliers, 
  initialBuyerRequests, 
  initialQuotations, 
  initialInquiries, 
  initialJobs, 
  initialApplications, 
  initialNotifications, 
  initialProfiles, 
  initialInsights 
} from './mockData';

const STORAGE_KEYS = {
  FACTORIES: 'loomatrix_factories_v1',
  SUPPLIERS: 'loomatrix_suppliers_v1',
  RFQS: 'loomatrix_rfqs_v1',
  QUOTATIONS: 'loomatrix_quotations_v1',
  INQUIRIES: 'loomatrix_inquiries_v1',
  JOBS: 'loomatrix_jobs_v1',
  APPLICATIONS: 'loomatrix_applications_v1',
  NOTIFICATIONS: 'loomatrix_notifications_v1',
  SAVED_FACTORIES: 'loomatrix_saved_factories_v1',
  PROFILES: 'loomatrix_profiles_v1',
  INSIGHTS: 'loomatrix_insights_v1',
  AUDIT_LOGS: 'loomatrix_audit_logs_v1'
};

function getFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error(`Error loading ${key} from storage:`, e);
    return defaultValue;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Error saving ${key} to storage:`, e);
  }
}

export const StorageRepository = {
  getFactories: (): Factory[] => getFromStorage(STORAGE_KEYS.FACTORIES, initialFactories),
  saveFactories: (items: Factory[]) => saveToStorage(STORAGE_KEYS.FACTORIES, items),

  getSuppliers: (): Supplier[] => getFromStorage(STORAGE_KEYS.SUPPLIERS, initialSuppliers),
  saveSuppliers: (items: Supplier[]) => saveToStorage(STORAGE_KEYS.SUPPLIERS, items),

  getRFQs: (): BuyerRequest[] => getFromStorage(STORAGE_KEYS.RFQS, initialBuyerRequests),
  saveRFQs: (items: BuyerRequest[]) => saveToStorage(STORAGE_KEYS.RFQS, items),

  getQuotations: (): Quotation[] => getFromStorage(STORAGE_KEYS.QUOTATIONS, initialQuotations),
  saveQuotations: (items: Quotation[]) => saveToStorage(STORAGE_KEYS.QUOTATIONS, items),

  getInquiries: (): Inquiry[] => getFromStorage(STORAGE_KEYS.INQUIRIES, initialInquiries),
  saveInquiries: (items: Inquiry[]) => saveToStorage(STORAGE_KEYS.INQUIRIES, items),

  getJobs: (): Job[] => getFromStorage(STORAGE_KEYS.JOBS, initialJobs),
  saveJobs: (items: Job[]) => saveToStorage(STORAGE_KEYS.JOBS, items),

  getApplications: (): JobApplication[] => getFromStorage(STORAGE_KEYS.APPLICATIONS, initialApplications),
  saveApplications: (items: JobApplication[]) => saveToStorage(STORAGE_KEYS.APPLICATIONS, items),

  getNotifications: (): NotificationItem[] => getFromStorage(STORAGE_KEYS.NOTIFICATIONS, initialNotifications),
  saveNotifications: (items: NotificationItem[]) => saveToStorage(STORAGE_KEYS.NOTIFICATIONS, items),

  getSavedFactoryIds: (buyerId: string): string[] => {
    const all = getFromStorage<Record<string, string[]>>(STORAGE_KEYS.SAVED_FACTORIES, {
      'user-buyer-1': ['fac-1', 'fac-2']
    });
    return all[buyerId] || [];
  },
  toggleSavedFactory: (buyerId: string, factoryId: string): string[] => {
    const all = getFromStorage<Record<string, string[]>>(STORAGE_KEYS.SAVED_FACTORIES, {});
    const current = all[buyerId] || [];
    const updated = current.includes(factoryId)
      ? current.filter(id => id !== factoryId)
      : [...current, factoryId];
    all[buyerId] = updated;
    saveToStorage(STORAGE_KEYS.SAVED_FACTORIES, all);
    return updated;
  },

  getProfiles: (): UserProfile[] => {
    const stored = getFromStorage(STORAGE_KEYS.PROFILES, initialProfiles);
    const cleaned = stored.filter(
      (p) => p.id !== 'user-admin-1' && p.email.toLowerCase() !== 'admin@linkrmg.com'
    );
    for (const adminProfile of initialProfiles.filter((p) => p.role === 'admin')) {
      if (!cleaned.some((p) => p.email.toLowerCase() === adminProfile.email.toLowerCase())) {
        cleaned.unshift(adminProfile);
      }
    }
    return cleaned;
  },
  saveProfiles: (items: UserProfile[]) => saveToStorage(STORAGE_KEYS.PROFILES, items),

  getInsights: (): IndustryInsight[] => getFromStorage(STORAGE_KEYS.INSIGHTS, initialInsights),

  getAuditLogs: (): AuditLog[] => getFromStorage(STORAGE_KEYS.AUDIT_LOGS, [
    {
      id: 'log-1',
      actorId: 'user-admin-roky',
      actorName: 'Roky Islam (Admin)',
      action: 'Verified Factory Profile',
      entityType: 'factory',
      entityId: 'fac-1',
      details: 'Reviewed LEED Platinum and amfori BSCI Grade A audit certificates.',
      createdAt: '2026-02-12T14:20:00Z'
    },
    {
      id: 'log-2',
      actorId: 'user-admin-roky',
      actorName: 'Roky Islam (Admin)',
      action: 'Verified Denim Factory Profile',
      entityType: 'factory',
      entityId: 'fac-2',
      details: 'Reviewed SEDEX SMETA certificate and effluent treatment documentation.',
      createdAt: '2026-02-18T10:15:00Z'
    }
  ]),
  addAuditLog: (log: Omit<AuditLog, 'id' | 'createdAt'>) => {
    const logs = StorageRepository.getAuditLogs();
    const newLog: AuditLog = {
      ...log,
      id: `log-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    saveToStorage(STORAGE_KEYS.AUDIT_LOGS, [newLog, ...logs]);
    return newLog;
  },

  resetAllData: () => {
    localStorage.removeItem(STORAGE_KEYS.FACTORIES);
    localStorage.removeItem(STORAGE_KEYS.SUPPLIERS);
    localStorage.removeItem(STORAGE_KEYS.RFQS);
    localStorage.removeItem(STORAGE_KEYS.QUOTATIONS);
    localStorage.removeItem(STORAGE_KEYS.INQUIRIES);
    localStorage.removeItem(STORAGE_KEYS.JOBS);
    localStorage.removeItem(STORAGE_KEYS.APPLICATIONS);
    localStorage.removeItem(STORAGE_KEYS.NOTIFICATIONS);
    localStorage.removeItem(STORAGE_KEYS.SAVED_FACTORIES);
    localStorage.removeItem(STORAGE_KEYS.PROFILES);
    localStorage.removeItem(STORAGE_KEYS.INSIGHTS);
    localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
  }
};
